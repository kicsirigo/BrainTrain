import { useI18n } from '../../i18n/index.ts';

export interface BrainLevelBadgeProps {
  level: number;
  label?: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const MAX_BRAIN_LEVEL = 20;
const RING_RADIUS = 18;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function BrainLevelBadge({
  level,
  label,
  subtitle,
  size = 'md',
  className,
}: BrainLevelBadgeProps) {
  const { t, formatNumber } = useI18n();
  const safeLevel = Number.isFinite(level)
    ? Math.max(0, Math.min(MAX_BRAIN_LEVEL, Math.floor(level)))
    : 0;

  const progressRatio = safeLevel / MAX_BRAIN_LEVEL;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progressRatio);
  const resolvedLabel =
    label ?? t('training.brainLevel', { level: safeLevel });

  const sizeClass =
    size === 'sm'
      ? 'bt-brain-badge--sm'
      : size === 'lg'
        ? 'bt-brain-badge--lg'
        : '';

  const rootClass = ['bt-brain-badge', sizeClass, className]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={rootClass}
      role="status"
      aria-label={resolvedLabel}
      data-level={safeLevel}
      data-testid="brain-level-badge"
    >
      <div className="bt-brain-badge__ring">
        <svg viewBox="0 0 44 44" aria-hidden="true">
          <circle
            cx={22}
            cy={22}
            r={RING_RADIUS}
            fill="none"
            stroke="var(--color-primary)"
            strokeOpacity={0.35}
            strokeWidth={4}
          />
          <circle
            cx={22}
            cy={22}
            r={RING_RADIUS}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
            transform="rotate(-90 22 22)"
          />
        </svg>
        <span className="bt-brain-badge__num bt-tabular">
          {formatNumber(safeLevel)}
        </span>
      </div>

      <div className="bt-brain-badge__text">
        <span className="bt-brain-badge__label">{resolvedLabel}</span>
        {subtitle ? (
          <span className="bt-brain-badge__subtitle">{subtitle}</span>
        ) : null}
      </div>
    </div>
  );
}
