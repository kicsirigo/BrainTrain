import type { AlphabetSoupParams } from '../../config/gameConfigs/alphabetSoup.ts';
import type {
  ExerciseConfig,
  ExerciseLevelSpec,
  Locale,
} from '../../config/types.ts';
import { BaseExerciseController } from '../../engine/baseController.ts';
import type { TimerScheduler } from '../../engine/timers.ts';
import {
  ExerciseState,
  type CanvasInputEvent,
  type CanvasSize,
  type ExerciseLaunchOptions,
  type ExerciseStateId,
  type ISoundService,
} from '../../engine/types.ts';
import { normalizeDictionaryWord } from '../../i18n/dictionaryService.ts';
import { pointInRect } from '../shared/geometry.ts';
import { PhaseTimerGroup } from '../shared/phaseTimer.ts';
import {
  applyAlphabetSoupMotion,
  computeAlphabetSoupLayout,
  generateAlphabetSoupRound,
  getFormedWord,
  validateAlphabetSoupSubmission,
  type AlphabetSoupLayout,
  type AlphabetSoupRound,
} from './AlphabetSoupModel.ts';
import { renderAlphabetSoup } from './AlphabetSoupView.ts';

export interface AlphabetSoupSnapshot {
  round: AlphabetSoupRound;
  layout: AlphabetSoupLayout;
  state: ExerciseStateId;
  selectedTileIds: string[];
  formedWord: string;
  foundWords: string[];
  noticeType: 'none' | 'invalidWord' | 'alreadyFound' | 'tilesShifted';
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class AlphabetSoupController extends BaseExerciseController<AlphabetSoupParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;
  private readonly motionTimers: PhaseTimerGroup;
  private readonly noticeTimers: PhaseTimerGroup;

  private currentRound!: AlphabetSoupRound;
  private layout!: AlphabetSoupLayout;
  private selectedTileIds: string[] = [];
  private focusedCell: { row: number; col: number } | null = null;
  private foundWords = new Set<string>();
  private noticeType: 'none' | 'invalidWord' | 'alreadyFound' | 'tilesShifted' =
    'none';
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private effectiveMoveMs = 0;
  private motionElapsedMs = 0;
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<AlphabetSoupParams>,
    locale: Locale,
    sound: ISoundService,
    options: ExerciseLaunchOptions = {},
    scheduler?: TimerScheduler,
    rng: () => number = Math.random,
  ) {
    super(baseConfig, locale, sound, options, scheduler);
    this.rng = rng;
    this.phaseTimers = new PhaseTimerGroup(this.timers.scheduler);
    this.motionTimers = new PhaseTimerGroup(this.timers.scheduler);
    this.noticeTimers = new PhaseTimerGroup(this.timers.scheduler);
  }

  public getRoundSnapshot(): AlphabetSoupSnapshot {
    return {
      round: {
        ...this.currentRound,
        tiles: this.currentRound.tiles.map((t) => ({ ...t })),
        seededTargetWords: [...this.currentRound.seededTargetWords],
      },
      layout: this.layout,
      state: this.stateMachine.current,
      selectedTileIds: [...this.selectedTileIds],
      formedWord: getFormedWord(this.currentRound.tiles, this.selectedTileIds),
      foundWords: Array.from(this.foundWords),
      noticeType: this.noticeType,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    const p = this.currentLevelSpec.params;
    this.layout = computeAlphabetSoupLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      p.gridRows,
      p.gridCols,
    );
    this.onComplete(() => {
      this.phaseTimers.resetAll();
      this.motionTimers.resetAll();
      this.noticeTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<AlphabetSoupParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.motionTimers.resetAll();
    this.noticeTimers.resetAll();

    this.selectedTileIds = [];
    this.focusedCell = null;
    this.noticeType = 'none';
    this.lastOutcome = 'none';
    this.motionElapsedMs = 0;

    this.currentRound = generateAlphabetSoupRound(
      level.params,
      this.locale,
      this.rng,
    );
    this.layout = computeAlphabetSoupLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentRound.gridRows,
      this.currentRound.gridCols,
    );

    const hasMotion =
      (level.params.itemMovement || level.params.itemSwitching) &&
      level.params.moveIntervalMs > 0;
    this.effectiveMoveMs = hasMotion
      ? Math.max(
          450,
          Math.round(
            level.params.moveIntervalMs /
              Math.max(0.5, this.config.animationSpeedFactor),
          ),
        )
      : 0;

    if (this.transitionTo(ExerciseState.INPUT) && this.effectiveMoveMs > 0) {
      this.scheduleMotionStep();
    }
  }

  private scheduleMotionStep(): void {
    if (this.effectiveMoveMs <= 0 || !this.isRunActive()) {
      return;
    }
    this.motionTimers.scheduleOnce(this.effectiveMoveMs, () => {
      this.triggerMotionStep();
    });
  }

  private triggerMotionStep(resetElapsed = true): void {
    if (
      !this.isRunActive() ||
      this.getSnapshot().paused ||
      this.stateMachine.current !== ExerciseState.INPUT ||
      this.effectiveMoveMs <= 0
    ) {
      return;
    }

    const moved = applyAlphabetSoupMotion(
      this.currentRound.tiles,
      this.currentRound.gridRows,
      this.currentRound.gridCols,
      this.currentRound,
      this.rng,
    );
    if (resetElapsed) {
      this.motionElapsedMs = 0;
    }
    if (moved) {
      this.showTransientNotice('tilesShifted');
    }
    this.scheduleMotionStep();
  }

  private showTransientNotice(
    type: 'invalidWord' | 'alreadyFound' | 'tilesShifted',
  ): void {
    this.noticeType = type;
    this.noticeTimers.resetAll();
    this.noticeTimers.scheduleOnce(1000, () => {
      this.noticeType = 'none';
    });
  }

  protected override onUpdate(dtMs: number): void {
    if (
      dtMs <= 0 ||
      this.getSnapshot().paused ||
      this.stateMachine.current !== ExerciseState.INPUT ||
      this.effectiveMoveMs <= 0
    ) {
      return;
    }

    this.motionElapsedMs += dtMs;
    while (
      this.stateMachine.current === ExerciseState.INPUT &&
      this.motionElapsedMs >= this.effectiveMoveMs
    ) {
      this.motionElapsedMs -= this.effectiveMoveMs;
      this.motionTimers.resetAll();
      this.triggerMotionStep(false);
    }
  }

  protected override onResize(size: CanvasSize): void {
    const rows = this.currentRound
      ? this.currentRound.gridRows
      : this.currentLevelSpec.params.gridRows;
    const cols = this.currentRound
      ? this.currentRound.gridCols
      : this.currentLevelSpec.params.gridCols;
    this.layout = computeAlphabetSoupLayout(size.width, size.height, rows, cols);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    renderAlphabetSoup(
      ctx,
      size,
      {
        round: this.currentRound,
        layout: this.layout,
        selectedTileIds: this.selectedTileIds,
        focusedCell: this.focusedCell,
        noticeType: this.noticeType,
        lastOutcome: this.lastOutcome,
      },
      this.locale,
    );
  }

  protected override onInput(event: CanvasInputEvent): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }

    if (event.type === 'pointerdown') {
      if (pointInRect(event.x, event.y, this.layout.clearRect)) {
        this.clearSelection();
        return;
      }
      if (pointInRect(event.x, event.y, this.layout.submitRect)) {
        this.submitCurrentWord();
        return;
      }
      for (const tile of this.currentRound.tiles) {
        const cellIdx = tile.row * this.currentRound.gridCols + tile.col;
        const rect = this.layout.cellRects[cellIdx];
        if (rect && pointInRect(event.x, event.y, rect)) {
          this.toggleTileById(tile.id);
          return;
        }
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const { gridRows, gridCols } = this.currentRound;
      const cur = this.focusedCell ?? { row: 0, col: 0 };

      if (event.key === 'ArrowRight') {
        this.focusedCell = { row: cur.row, col: (cur.col + 1) % gridCols };
        return;
      }
      if (event.key === 'ArrowLeft') {
        this.focusedCell = {
          row: cur.row,
          col: (cur.col - 1 + gridCols) % gridCols,
        };
        return;
      }
      if (event.key === 'ArrowDown') {
        this.focusedCell = { row: (cur.row + 1) % gridRows, col: cur.col };
        return;
      }
      if (event.key === 'ArrowUp') {
        this.focusedCell = {
          row: (cur.row - 1 + gridRows) % gridRows,
          col: cur.col,
        };
        return;
      }
      if (event.key === ' ') {
        const target = this.currentRound.tiles.find(
          (t) => t.row === cur.row && t.col === cur.col,
        );
        if (target) {
          this.toggleTileById(target.id);
        }
        return;
      }
      if (event.key === 'Backspace') {
        this.selectedTileIds.pop();
        return;
      }
      if (event.key === 'Escape' || event.key === 'Delete') {
        this.clearSelection();
        return;
      }
      if (event.key === 'Enter') {
        this.submitCurrentWord();
        return;
      }

      if (event.key.length === 1 && /\p{L}/u.test(event.key)) {
        const upperKey = normalizeDictionaryWord(this.locale, event.key);
        const selectedSet = new Set(this.selectedTileIds);
        const exact = this.currentRound.tiles.find(
          (t) => !selectedSet.has(t.id) && t.text === upperKey,
        );
        const prefix =
          exact ??
          this.currentRound.tiles.find(
            (t) => !selectedSet.has(t.id) && t.text.startsWith(upperKey),
          );
        if (prefix) {
          this.selectedTileIds.push(prefix.id);
        }
      }
    }
  }

  public selectTileById(tileId: string): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }
    if (!this.selectedTileIds.includes(tileId)) {
      const exists = this.currentRound.tiles.some((t) => t.id === tileId);
      if (exists) {
        this.selectedTileIds.push(tileId);
      }
    }
  }

  private toggleTileById(tileId: string): void {
    const idx = this.selectedTileIds.indexOf(tileId);
    if (idx < 0) {
      this.selectedTileIds.push(tileId);
    } else if (idx === this.selectedTileIds.length - 1) {
      this.selectedTileIds.pop();
    }
  }

  private clearSelection(): void {
    this.selectedTileIds = [];
  }

  private submitCurrentWord(): void {
    if (
      this.stateMachine.current !== ExerciseState.INPUT ||
      this.selectedTileIds.length === 0
    ) {
      return;
    }

    const formed = getFormedWord(this.currentRound.tiles, this.selectedTileIds);
    const verdict = validateAlphabetSoupSubmission(
      formed,
      this.currentRound.minWordLen,
      this.locale,
      this.foundWords,
    );

    if (verdict === 'alreadyFound') {
      this.showTransientNotice('alreadyFound');
      this.selectedTileIds = [];
      if (!this.silentFeedback) {
        this.sound.playTone('wrong');
      }
      return;
    }

    if (verdict === 'valid') {
      this.foundWords.add(normalizeDictionaryWord(this.locale, formed));
      this.lastOutcome = 'correct';
      this.motionTimers.resetAll();
      this.submitRoundOutcome(true);
      this.scheduleNextRound();
      return;
    }

    // invalidWord or tooShort
    this.lastOutcome = 'wrong';
    this.showTransientNotice('invalidWord');
    this.motionTimers.resetAll();
    this.submitRoundOutcome(false);
    this.scheduleNextRound();
  }

  private scheduleNextRound(): void {
    if (!this.isRunActive()) {
      return;
    }
    this.phaseTimers.scheduleOnce(350, () => {
      if (!this.isRunActive() || this.getSnapshot().paused) {
        return;
      }
      this.transitionTo(ExerciseState.SHOW_ROUND);
    });
  }

  protected override onTimeout(state: ExerciseStateId): void {
    if (state === ExerciseState.INPUT) {
      this.motionTimers.resetAll();
      this.lastOutcome = 'wrong';
    }
    super.onTimeout(state);
    if (state === ExerciseState.INPUT) {
      this.scheduleNextRound();
    }
  }

  protected override onPause(): void {
    this.phaseTimers.pauseAll();
    this.motionTimers.pauseAll();
    this.noticeTimers.pauseAll();
  }

  protected override onResume(): void {
    this.phaseTimers.resumeAll();
    this.motionTimers.resumeAll();
    this.noticeTimers.resumeAll();
  }

  protected override onDispose(): void {
    this.localDisposed = true;
    this.phaseTimers.resetAll();
    this.motionTimers.resetAll();
    this.noticeTimers.resetAll();
  }
}
