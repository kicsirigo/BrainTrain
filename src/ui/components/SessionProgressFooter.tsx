import type { DomainId } from '../../config/types.ts';
import { useI18n } from '../../i18n/index.ts';

export interface SessionProgressExerciseItem {
  groupId: number;
  name: string;
  completed: boolean;
  domainId: DomainId;
}

export interface SessionProgressFooterProps {
  completedCount: number;
  totalCount: number;
  exercises: SessionProgressExerciseItem[];
  ctaLabel: string;
  onAction: () => void;
  onSelectExercise?: (index: number) => void;
  disabled?: boolean;
  className?: string;
}

const DOMAIN_COLOR_VAR: Record<DomainId, string> = {
  1: 'var(--domain-speed)',
  2: 'var(--domain-reasoning)',
  3: 'var(--domain-attention)',
  4: 'var(--domain-memory)',
};

export function SessionProgressFooter({
  completedCount,
  totalCount,
  exercises,
  ctaLabel,
  onAction,
  onSelectExercise,
  disabled = false,
  className,
}: SessionProgressFooterProps) {
  const { t, formatNumber } = useI18n();

  const safeTotal = Number.isFinite(totalCount)
    ? Math.max(0, Math.floor(totalCount))
    : 0;
  const safeCompleted = Number.isFinite(completedCount)
    ? Math.max(0, Math.min(safeTotal, Math.floor(completedCount)))
    : 0;
  const fillPct = safeTotal > 0 ? (safeCompleted / safeTotal) * 100 : 0;

  return (
    <section
      className={className ? `bt-session-footer ${className}` : 'bt-session-footer'}
      data-testid="session-progress-footer"
    >
      <div className="bt-session-footer__top">
        <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>
          {t('training.todaySessionTitle')}
        </span>
        <span
          className="bt-tabular"
          style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-secondary)' }}
          data-testid="session-progress-count"
        >
          {formatNumber(safeCompleted)} / {formatNumber(safeTotal)}
        </span>
      </div>

      <div
        className="bt-session-footer__bar"
        role="progressbar"
        aria-label={t('training.todaySessionTitle')}
        aria-valuenow={safeCompleted}
        aria-valuemin={0}
        aria-valuemax={safeTotal}
      >
        <div
          className="bt-session-footer__bar-fill"
          style={{ width: `${fillPct.toFixed(2)}%` }}
        />
      </div>

      <div className="bt-session-footer__pills">
        {exercises.map((item, idx) => {
          const content = (
            <>
              <span
                className="bt-domain-dot"
                style={{ backgroundColor: DOMAIN_COLOR_VAR[item.domainId] }}
                aria-hidden="true"
              />
              <span>{item.name}</span>
              {item.completed ? <span aria-hidden="true">✓</span> : null}
            </>
          );

          if (onSelectExercise) {
            return (
              <button
                key={`${item.groupId}-${idx}`}
                type="button"
                className="bt-session-pill"
                disabled={disabled}
                data-completed={item.completed ? 'true' : 'false'}
                data-testid={`session-pill-${idx}`}
                onClick={() => onSelectExercise(idx)}
              >
                {content}
              </button>
            );
          }

          return (
            <span
              key={`${item.groupId}-${idx}`}
              className="bt-session-pill"
              data-completed={item.completed ? 'true' : 'false'}
              data-testid={`session-pill-${idx}`}
            >
              {content}
            </span>
          );
        })}
      </div>

      <button
        type="button"
        className="bt-btn-primary"
        disabled={disabled}
        data-testid="session-footer-cta"
        onClick={onAction}
      >
        {ctaLabel}
      </button>
    </section>
  );
}
