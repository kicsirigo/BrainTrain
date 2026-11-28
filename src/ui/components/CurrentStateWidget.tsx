import type { DomainId, ExerciseMeta } from '../../config/types.ts';
import { useI18n } from '../../i18n/index.ts';
import type { ExerciseTier } from '../../persistence/types.ts';

export interface CurrentStateWidgetProps {
  brainLevel: number;
  cycleId: number;
  sessionIndex: number;
  totalSessions: number;
  focusDomainId: DomainId;
  nextExerciseMeta: ExerciseMeta | null;
  nextExerciseTier?: ExerciseTier;
  streakDays: number;
  allDoneToday?: boolean;
  onSelectNext?: () => void;
  className?: string;
}

const DOMAIN_COLOR_VAR: Record<DomainId, string> = {
  1: 'var(--domain-speed)',
  2: 'var(--domain-reasoning)',
  3: 'var(--domain-attention)',
  4: 'var(--domain-memory)',
};

export function CurrentStateWidget({
  brainLevel,
  cycleId,
  sessionIndex,
  totalSessions,
  focusDomainId,
  nextExerciseMeta,
  nextExerciseTier = 'medium',
  streakDays,
  allDoneToday = false,
  onSelectNext,
  className,
}: CurrentStateWidgetProps) {
  const { lang, t, formatNumber } = useI18n();
  const safeLevel = Number.isFinite(brainLevel)
    ? Math.max(0, Math.min(20, Math.floor(brainLevel)))
    : 0;
  const safeStreak = Number.isFinite(streakDays)
    ? Math.max(0, Math.floor(streakDays))
    : 0;
  const safeCycle = Number.isFinite(cycleId) ? Math.max(1, Math.floor(cycleId)) : 1;
  const safeTotal = Number.isFinite(totalSessions)
    ? Math.max(1, Math.floor(totalSessions))
    : 1;
  const safeSession = Number.isFinite(sessionIndex)
    ? Math.max(1, Math.min(safeTotal, Math.floor(sessionIndex)))
    : 1;

  const domainLabel = t(`training.domains.${focusDomainId}`);
  const tierLabel = t(`training.tiers.${nextExerciseTier}`);

  return (
    <section
      className={className ? `bt-card ${className}` : 'bt-card'}
      data-testid="current-state-widget"
      aria-label={t('training.currentState.title')}
    >
      <h3 className="bt-chart-title">{t('training.currentState.title')}</h3>
      <div className="bt-widget-grid-2x2">
        <div className="bt-widget-cell">
          <span className="bt-widget-cell__label">
            {safeLevel === 0
              ? t('training.brainLevelZero')
              : t('training.brainLevel', { level: formatNumber(safeLevel) })}
          </span>
          <strong className="bt-widget-cell__value bt-tabular">
            {t('training.cycleLabel', {
              cycle: formatNumber(safeCycle),
              session: formatNumber(safeSession),
              total: formatNumber(safeTotal),
            })}
          </strong>
        </div>

        <div className="bt-widget-cell">
          <span className="bt-widget-cell__label">
            {t('training.currentState.focusDomain')}
          </span>
          <strong className="bt-widget-cell__value bt-domain-inline">
            <span
              className="bt-domain-dot"
              style={{ backgroundColor: DOMAIN_COLOR_VAR[focusDomainId] }}
              aria-hidden="true"
            />
            <span>{domainLabel}</span>
          </strong>
        </div>

        <div className="bt-widget-cell">
          <span className="bt-widget-cell__label">
            {t('training.currentState.nextExercise')}
          </span>
          {nextExerciseMeta && !allDoneToday ? (
            onSelectNext ? (
              <button
                type="button"
                className="bt-widget-next-btn"
                data-testid="current-state-next-btn"
                onClick={onSelectNext}
              >
                <span>{nextExerciseMeta.title[lang]}</span>
                <span className="bt-badge">{tierLabel}</span>
              </button>
            ) : (
              <strong className="bt-widget-cell__value">
                {nextExerciseMeta.title[lang]}
              </strong>
            )
          ) : (
            <strong className="bt-widget-cell__value">
              {t('training.currentState.allDoneToday')}
            </strong>
          )}
        </div>

        <div className="bt-widget-cell">
          <span className="bt-widget-cell__label">
            {t('training.currentState.currentTier')}
          </span>
          <strong className="bt-widget-cell__value">{tierLabel}</strong>
          <span className="bt-widget-cell__sub bt-tabular">
            {t('training.currentState.streak', {
              count: formatNumber(safeStreak),
            })}
          </span>
        </div>
      </div>
    </section>
  );
}
