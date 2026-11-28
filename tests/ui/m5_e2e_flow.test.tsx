import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { App } from '../../src/App.tsx';
import { configProvider } from '../../src/config/configProvider.ts';
import type { ExerciseConfig, ExerciseLevelSpec } from '../../src/config/types.ts';
import {
  BaseExerciseController,
  type CanvasInputEvent,
  type CanvasSize,
  type IExercisePlugin,
  type ISoundService,
} from '../../src/engine/index.ts';
import { exerciseRegistry } from '../../src/games/registry.ts';
import { i18nService } from '../../src/i18n/index.ts';
import {
  createStorageService,
  type StorageService,
} from '../../src/persistence/exportService.ts';

const MOJIBAKE_REGEX = /[õÕûÛãÃ\uFFFD]/;
const FORBIDDEN_AUTH_PAYWALL_REGEX =
  /\b(premium|passkey|oauth|billing|subscription|login|password|register|sign\s*in)\b/i;
const RAW_DOTTED_KEY_REGEX =
  /\b(common|profile|training|extras|evaluation|nav|languages|onboarding|workout|errors)\.[a-zA-Z0-9_.]+\b/;

function collectVisibleText(root: HTMLElement): string {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const parts: string[] = [];
  let node = walker.nextNode();
  while (node) {
    if (node.textContent) {
      parts.push(node.textContent);
    }
    node = walker.nextNode();
  }
  return parts.join(' ');
}

function assertCleanUi(container: HTMLElement): void {
  const text = collectVisibleText(container);
  expect(text).not.toMatch(MOJIBAKE_REGEX);
  expect(text).not.toMatch(FORBIDDEN_AUTH_PAYWALL_REGEX);
  expect(text).not.toMatch(RAW_DOTTED_KEY_REGEX);

  for (const svg of Array.from(container.querySelectorAll('svg'))) {
    for (const el of Array.from(svg.querySelectorAll('*'))) {
      for (const attr of ['d', 'points', 'cx', 'cy', 'r', 'x', 'y', 'width', 'height']) {
        const val = el.getAttribute(attr);
        if (val !== null) {
          expect(val).not.toContain('NaN');
          expect(val).not.toContain('Infinity');
        }
      }
    }
  }
}

class E2EQuickController extends BaseExerciseController<unknown> {
  constructor(
    config: ExerciseConfig<unknown>,
    locale: 'hu' | 'en',
    sound: ISoundService,
  ) {
    super({ ...config, warmUpRounds: 0 }, locale, sound);
  }
  protected override onInit(): void {}
  protected override onShowRound(_level: ExerciseLevelSpec<unknown>): void {
    this.transitionTo(3);
  }
  protected override onRender(
    _ctx: CanvasRenderingContext2D,
    _size: CanvasSize,
  ): void {}
  protected override onInput(event: CanvasInputEvent): void {
    if (event.type === 'keydown' && event.key === 'Enter') {
      this.submitRoundOutcome(true);
      this.finishExercise('timer', false);
    }
  }
}

function createQuickPlugin(groupId: number): IExercisePlugin<unknown> {
  return {
    meta: configProvider.getExerciseMeta(groupId),
    createInstance: (cfg: ExerciseConfig<unknown>, locale: 'hu' | 'en', sound: ISoundService) =>
      new E2EQuickController(cfg, locale, sound),
  };
}

let dbCounter = 0;

function createSharedIdbStorage(dbName: string, idb: IDBFactory): StorageService {
  return createStorageService({
    dbName,
    idbFactory: idb,
  });
}

describe('M5 End-to-End Flow (<App /> Bilingual Onboarding -> 4-Tab Shell -> Workout Loop -> Reload Persistence)', () => {
  beforeEach(() => {
    localStorage.clear();
    i18nService.setLanguage('hu');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  it('completes full journey across hu & en, plays workout, switches all 4 tabs, persists across remount, with zero Auth/Paywall/mojibake/SVG NaN', async () => {
    dbCounter += 1;
    const dbName = `braintrain_m5_e2e_${dbCounter}`;
    const sharedIdb = new IDBFactory();
    const storage1 = createSharedIdbStorage(dbName, sharedIdb);

    vi.spyOn(exerciseRegistry, 'getExercise').mockImplementation((gid) =>
      createQuickPlugin(gid),
    );

    const { container, unmount } = render(
      <App appStateProps={{ storage: storage1 }} skipCountdown />,
    );

    // 1. Welcome screen in Hungarian -> verify clean UI & genuine UTF-8
    await waitFor(() =>
      expect(screen.getByTestId('onboarding-welcome-stage')).toBeInTheDocument(),
    );
    expect(document.documentElement.lang).toBe('hu');
    expect(screen.getByTestId('onboarding-start-btn')).toHaveTextContent(
      'Edzés indítása',
    );
    assertCleanUi(container);

    // Quick-start -> Age & Data -> Assessment -> Skip -> Report -> Cycle Setup
    fireEvent.click(screen.getByTestId('onboarding-quickstart-btn'));
    expect(screen.getByTestId('onboarding-age-stage')).toBeInTheDocument();
    assertCleanUi(container);

    fireEvent.click(screen.getByTestId('age-group-btn-3'));
    fireEvent.click(screen.getByTestId('age-continue-btn'));
    expect(screen.getByTestId('onboarding-assessment-stage')).toBeInTheDocument();
    assertCleanUi(container);

    fireEvent.click(screen.getByTestId('assessment-skip-btn'));
    expect(screen.getByTestId('onboarding-report-stage')).toBeInTheDocument();
    assertCleanUi(container);

    fireEvent.click(screen.getByTestId('report-continue-btn'));
    expect(screen.getByTestId('onboarding-cycle-setup-stage')).toBeInTheDocument();
    assertCleanUi(container);

    fireEvent.click(screen.getByTestId('finish-setup-btn'));

    // 2. Lands on 4-tab AppShell (Training tab in Hungarian: 'Edzés')
    await waitFor(() =>
      expect(screen.getByTestId('training-tab')).toBeInTheDocument(),
    );
    expect(screen.getByTestId('nav-tab-training')).toHaveTextContent('Edzés');
    expect(screen.getByTestId('nav-tab-extras')).toHaveTextContent('Extrák');
    expect(screen.getByTestId('nav-tab-evaluation')).toHaveTextContent(
      'Kiértékelés',
    );
    expect(screen.getByTestId('nav-tab-profile')).toHaveTextContent('Profil');
    assertCleanUi(container);

    // 3. Reactive language toggle in AppShell header (hu -> en) + <html lang> + <title>
    fireEvent.click(screen.getByTestId('lang-en'));
    await waitFor(() => {
      expect(screen.getByTestId('nav-tab-training')).toHaveTextContent(
        'Training',
      );
      expect(document.documentElement.lang).toBe('en');
    });
    expect(document.title).toContain('BrainTrain');
    assertCleanUi(container);

    // 4. Launch first daily exercise -> PreWorkout -> ExerciseActivity -> PostWorkout
    fireEvent.click(screen.getByTestId('session-footer-cta'));
    await waitFor(() =>
      expect(screen.getByTestId('pre-workout-screen')).toBeInTheDocument(),
    );
    assertCleanUi(container);

    fireEvent.click(screen.getByTestId('pre-start-btn'));
    await waitFor(() =>
      expect(screen.getByTestId('exercise-canvas')).toBeInTheDocument(),
    );
    assertCleanUi(container);

    fireEvent.keyDown(screen.getByTestId('exercise-canvas'), {
      key: 'Enter',
      code: 'Enter',
    });
    await waitFor(() =>
      expect(screen.getByTestId('post-workout-screen')).toBeInTheDocument(),
    );
    assertCleanUi(container);

    fireEvent.click(screen.getByTestId('challenge-face-2'));
    await waitFor(() =>
      expect(screen.getByTestId('challenge-feedback-saved')).toBeInTheDocument(),
    );

    // Next exercise -> PreWorkout -> Back to shell
    fireEvent.click(screen.getByTestId('session-footer-cta'));
    await waitFor(() =>
      expect(screen.getByTestId('pre-workout-screen')).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByTestId('pre-back-btn'));
    await waitFor(() =>
      expect(screen.getByTestId('training-tab')).toBeInTheDocument(),
    );

    // 5. Navigate across Extras, Evaluation, Profile tabs and toggle Dark theme
    fireEvent.click(screen.getByTestId('nav-tab-extras'));
    await waitFor(() =>
      expect(screen.getByTestId('extras-tab')).toBeInTheDocument(),
    );
    assertCleanUi(container);

    fireEvent.click(screen.getByTestId('nav-tab-evaluation'));
    await waitFor(() =>
      expect(screen.getByTestId('evaluation-tab')).toBeInTheDocument(),
    );
    assertCleanUi(container);

    fireEvent.click(screen.getByTestId('nav-tab-profile'));
    await waitFor(() =>
      expect(screen.getByTestId('profile-tab')).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByTestId('theme-dark'));
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe('dark'),
    );
    assertCleanUi(container);

    // 6. Simulate page reload by unmounting and remounting <App /> against the same IndexedDB
    unmount();
    localStorage.clear();
    i18nService.setLanguage('hu'); // Reset memory i18n to ensure storage restores 'en'

    const storage2 = createSharedIdbStorage(dbName, sharedIdb);
    render(<App appStateProps={{ storage: storage2 }} skipCountdown />);

    await waitFor(() =>
      expect(screen.getByTestId('training-tab')).toBeInTheDocument(),
    );
    expect(screen.queryByTestId('onboarding-welcome-stage')).toBeNull();
    expect(screen.getByTestId('nav-tab-training')).toHaveTextContent('Training');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByTestId('session-progress-count')).toHaveTextContent('1 / 5');
  });
});
