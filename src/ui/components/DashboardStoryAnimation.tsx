import { useEffect, useState } from 'react';
import { configProvider } from '../../config/configProvider.ts';
import type { StoryChapter } from '../../config/types.ts';
import { useI18n } from '../../i18n/index.ts';
import { Modal } from './Modal.tsx';

export interface DashboardStoryAnimationProps {
  brainLevel: number;
  completedCycles?: number;
  chapters?: readonly StoryChapter[];
  sessionCompletedCount?: number;
  sessionTotalCount?: number;
  onReadMore?: (chapter: StoryChapter) => void;
  className?: string;
}

function resolveCurrentChapter(
  chapters: readonly StoryChapter[],
  brainLevel: number,
  completedCycles: number,
): StoryChapter {
  let matched = chapters[0];
  for (const ch of chapters) {
    if (
      brainLevel >= ch.unlockBrainLevel &&
      completedCycles >= ch.unlockCycle
    ) {
      matched = ch;
    }
  }
  return matched;
}

function isChapterUnlocked(
  ch: StoryChapter,
  brainLevel: number,
  completedCycles: number,
): boolean {
  return (
    brainLevel >= ch.unlockBrainLevel && completedCycles >= ch.unlockCycle
  );
}

function renderSceneArtwork(
  chapter: StoryChapter,
  progressRatio: number,
) {
  const accent = chapter.accentColor || '#8DD5E7';
  const clampedRatio = Number.isFinite(progressRatio)
    ? Math.max(0, Math.min(1, progressRatio))
    : 0;
  const pulseRadius = Number((18 + clampedRatio * 14).toFixed(2));
  const ringRadius = Number((30 + clampedRatio * 18).toFixed(2));

  switch (chapter.sceneType) {
    case 'spark':
      return (
        <>
          <circle
            cx={160}
            cy={70}
            r={ringRadius}
            fill={accent}
            fillOpacity={0.14}
            className="bt-story-svg__pulse"
          />
          <circle cx={160} cy={70} r={pulseRadius} fill={accent} fillOpacity={0.32} />
          <path
            d="M160 28 L168 60 L200 70 L168 80 L160 112 L152 80 L120 70 L152 60 Z"
            fill={accent}
          />
          <circle cx={96} cy={46} r={5} fill="var(--color-primary)" fillOpacity={0.7} />
          <circle cx={226} cy={92} r={6} fill="var(--color-primary)" fillOpacity={0.7} />
        </>
      );
    case 'synapse':
      return (
        <>
          <line x1={64} y1={90} x2={160} y2={48} stroke={accent} strokeWidth={3} strokeOpacity={0.65} />
          <line x1={160} y1={48} x2={256} y2={88} stroke={accent} strokeWidth={3} strokeOpacity={0.65} />
          <line x1={96} y1={38} x2={224} y2={104} stroke="var(--color-primary)" strokeWidth={2} strokeDasharray="4 4" />
          <circle cx={64} cy={90} r={10} fill={accent} />
          <circle cx={160} cy={48} r={15} fill={accent} className="bt-story-svg__pulse" />
          <circle cx={256} cy={88} r={10} fill={accent} />
          <circle cx={96} cy={38} r={6} fill="var(--color-primary)" />
          <circle cx={224} cy={104} r={7} fill="var(--color-primary)" />
        </>
      );
    case 'prism':
      return (
        <>
          <polygon
            points="160,22 214,108 106,108"
            fill={accent}
            fillOpacity={0.22}
            stroke={accent}
            strokeWidth={2.5}
          />
          <line x1={40} y1={72} x2={132} y2={72} stroke="var(--text-secondary)" strokeWidth={2.5} />
          <line x1={186} y1={60} x2={280} y2={40} stroke="var(--domain-speed)" strokeWidth={3} />
          <line x1={190} y1={72} x2={280} y2={72} stroke={accent} strokeWidth={3} />
          <line x1={186} y1={84} x2={280} y2={104} stroke="var(--domain-attention)" strokeWidth={3} />
        </>
      );
    case 'compass':
      return (
        <>
          <circle
            cx={160}
            cy={70}
            r={44}
            fill={accent}
            fillOpacity={0.14}
            stroke={accent}
            strokeWidth={2}
          />
          <polygon points="160,30 170,70 160,62 150,70" fill={accent} />
          <polygon points="160,110 170,70 160,78 150,70" fill="var(--text-secondary)" fillOpacity={0.55} />
          <circle cx={160} cy={70} r={6} fill="var(--bg-card)" stroke={accent} strokeWidth={2} />
        </>
      );
    case 'lattice':
      return (
        <>
          {[96, 160, 224].map((x) => (
            <line
              key={`v-${x}`}
              x1={x}
              y1={28}
              x2={x}
              y2={112}
              stroke={accent}
              strokeOpacity={0.45}
              strokeWidth={2}
            />
          ))}
          {[38, 70, 102].map((y) => (
            <line
              key={`h-${y}`}
              x1={72}
              y1={y}
              x2={248}
              y2={y}
              stroke={accent}
              strokeOpacity={0.45}
              strokeWidth={2}
            />
          ))}
          <circle cx={96} cy={38} r={7} fill={accent} />
          <circle cx={160} cy={70} r={10} fill={accent} className="bt-story-svg__pulse" />
          <circle cx={224} cy={102} r={7} fill={accent} />
          <circle cx={224} cy={38} r={6} fill="var(--color-primary)" />
          <circle cx={96} cy={102} r={6} fill="var(--color-primary)" />
        </>
      );
    case 'horizon':
      return (
        <>
          <circle cx={160} cy={88} r={34} fill={accent} fillOpacity={0.35} className="bt-story-svg__pulse" />
          <path d="M24 102 Q100 72 160 92 T296 86 L296 126 L24 126 Z" fill={accent} fillOpacity={0.28} />
          <line x1={24} y1={100} x2={296} y2={100} stroke={accent} strokeWidth={2} />
        </>
      );
    case 'constellation':
      return (
        <>
          <polyline
            points="58,92 110,44 164,68 214,34 264,78"
            fill="none"
            stroke={accent}
            strokeWidth={2.2}
            strokeOpacity={0.75}
          />
          {[
            [58, 92, 6],
            [110, 44, 8],
            [164, 68, 10],
            [214, 34, 7],
            [264, 78, 7],
          ].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} fill={accent} />
          ))}
        </>
      );
    case 'aurora':
    default:
      return (
        <>
          <path
            d="M20 92 Q90 22 160 66 T300 42"
            fill="none"
            stroke={accent}
            strokeWidth={12}
            strokeOpacity={0.28}
            strokeLinecap="round"
          />
          <path
            d="M28 106 Q110 44 176 76 T292 60"
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth={8}
            strokeOpacity={0.38}
            strokeLinecap="round"
          />
          <circle cx={160} cy={66} r={10} fill={accent} className="bt-story-svg__pulse" />
        </>
      );
  }
}

export function DashboardStoryAnimation({
  brainLevel,
  completedCycles = 0,
  chapters,
  sessionCompletedCount = 0,
  sessionTotalCount = 0,
  onReadMore,
  className,
}: DashboardStoryAnimationProps) {
  const { lang, t, formatNumber } = useI18n();
  const allChapters = chapters && chapters.length > 0
    ? chapters
    : configProvider.getStoryChapters();

  const safeLevel = Number.isFinite(brainLevel)
    ? Math.max(0, Math.min(20, Math.floor(brainLevel)))
    : 0;
  const safeCycles = Number.isFinite(completedCycles)
    ? Math.max(0, Math.floor(completedCycles))
    : 0;

  const currentChapter = resolveCurrentChapter(
    allChapters,
    safeLevel,
    safeCycles,
  );
  const nextChapter = allChapters.find(
    (c) => c.chapter === currentChapter.chapter + 1,
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedChapter, setSelectedChapter] =
    useState<StoryChapter>(currentChapter);

  useEffect(() => {
    setSelectedChapter(currentChapter);
  }, [currentChapter.chapter]);

  const progressRatio =
    sessionTotalCount > 0 ? sessionCompletedCount / sessionTotalCount : 0;

  const handleOpenStory = () => {
    setSelectedChapter(currentChapter);
    setModalOpen(true);
    onReadMore?.(currentChapter);
  };

  return (
    <section
      className={className ? `bt-card ${className}` : 'bt-card'}
      data-testid="dashboard-story"
      aria-label={t('training.storyChapter', {
        chapter: currentChapter.chapter,
        title: currentChapter.title[lang],
      })}
    >
      <div className="bt-story-header">
        <span className="bt-badge" data-testid="story-progress-badge">
          {t('training.storyProgress', {
            unlocked: formatNumber(currentChapter.chapter),
            total: formatNumber(allChapters.length),
          })}
        </span>
        <span className="bt-story-next">
          {nextChapter
            ? t('training.storyNextUnlock', {
                level: formatNumber(nextChapter.unlockBrainLevel),
              })
            : t('training.brainLevelMax')}
        </span>
      </div>

      <div
        className="bt-story-stage"
        style={{ borderColor: currentChapter.accentColor }}
      >
        <svg
          viewBox="0 0 320 140"
          className="bt-story-svg"
          data-testid="story-svg"
          aria-hidden="true"
        >
          {renderSceneArtwork(currentChapter, progressRatio)}
        </svg>
      </div>

      <h3 className="bt-story-title" data-testid="story-chapter-title">
        {t('training.storyChapter', {
          chapter: formatNumber(currentChapter.chapter),
          title: currentChapter.title[lang],
        })}
      </h3>
      <p className="bt-story-caption">{currentChapter.caption[lang]}</p>

      <button
        type="button"
        className="bt-btn-secondary"
        data-testid="story-read-more-btn"
        onClick={handleOpenStory}
      >
        {t('training.storyReadMore')}
      </button>

      <Modal
        open={modalOpen}
        title={t('training.storyAllChaptersTitle')}
        onClose={() => setModalOpen(false)}
        closeLabel={t('common.close')}
        actions={
          <button
            type="button"
            className="bt-btn-primary"
            onClick={() => setModalOpen(false)}
          >
            {t('common.close')}
          </button>
        }
      >
        <div className="bt-story-modal-content" data-testid="story-chapter-modal">
          <div className="bt-story-narrative-box">
            <h4 style={{ margin: '0 0 4px', color: 'var(--text-primary)' }}>
              {t('training.storyChapter', {
                chapter: formatNumber(selectedChapter.chapter),
                title: selectedChapter.title[lang],
              })}
            </h4>
            <p style={{ margin: '0 0 8px', fontSize: '0.85rem', fontWeight: 600 }}>
              {selectedChapter.caption[lang]}
            </p>
            <p style={{ margin: 0, lineHeight: 1.5, color: 'var(--text-primary)' }}>
              {selectedChapter.narrative[lang]}
            </p>
          </div>

          <div className="bt-story-chapters-grid">
            {allChapters.map((ch) => {
              const unlocked = isChapterUnlocked(ch, safeLevel, safeCycles);
              const isSelected = selectedChapter.chapter === ch.chapter;
              return (
                <button
                  key={ch.chapter}
                  type="button"
                  className="bt-story-chapter-pill bt-tabular"
                  data-testid={`story-chapter-pill-${ch.chapter}`}
                  data-unlocked={unlocked ? 'true' : 'false'}
                  aria-pressed={isSelected}
                  disabled={!unlocked}
                  title={
                    unlocked
                      ? ch.title[lang]
                      : t('training.storyLockedChapter', {
                          chapter: ch.chapter,
                          level: ch.unlockBrainLevel,
                        })
                  }
                  aria-label={
                    unlocked
                      ? t('training.storyChapter', {
                          chapter: ch.chapter,
                          title: ch.title[lang],
                        })
                      : t('training.storyLockedChapter', {
                          chapter: ch.chapter,
                          level: ch.unlockBrainLevel,
                        })
                  }
                  onClick={() => setSelectedChapter(ch)}
                >
                  {ch.chapter}
                </button>
              );
            })}
          </div>
        </div>
      </Modal>
    </section>
  );
}
