import { useI18n } from '../../i18n/index.ts';

export interface ScoreSpeedometerProps {
  score: number;
  goal: number;
  scoreLabel: string;
  goalLabel: string;
  title?: string;
  goalReachedLabel?: string;
  className?: string;
}

const CX = 130;
const CY = 125;
const RADIUS = 88;

function polarToCartesian(ratio: number, radius: number): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(1, ratio));
  const theta = Math.PI * (1 - clamped);
  return {
    x: Number((CX + Math.cos(theta) * radius).toFixed(2)),
    y: Number((CY - Math.sin(theta) * radius).toFixed(2)),
  };
}

export function ScoreSpeedometer({
  score,
  goal,
  scoreLabel,
  goalLabel,
  title,
  goalReachedLabel,
  className,
}: ScoreSpeedometerProps) {
  const { t, formatNumber } = useI18n();

  const safeScore = Number.isFinite(score) ? Math.max(0, score) : 0;
  const safeGoal = Number.isFinite(goal) ? Math.max(0, goal) : 0;

  let goalRatio = 0;
  let progressRatio = 0;
  let goalReached = false;

  if (safeGoal === 0) {
    goalRatio = 0;
    progressRatio = safeScore > 0 ? 1 : 0;
    goalReached = safeScore > 0;
  } else {
    const baseScaleMax = safeGoal / 0.8;
    const scaleMax = Math.max(baseScaleMax, safeScore);
    goalRatio = Math.max(0, Math.min(1, safeGoal / scaleMax));
    progressRatio = Math.max(0, Math.min(1, safeScore / scaleMax));
    goalReached = safeScore >= safeGoal;
  }

  const arcColor = goalReached
    ? 'var(--hud-correct)'
    : progressRatio >= 0.55
      ? 'var(--color-accent)'
      : 'var(--hud-warning)';

  const arcStart = polarToCartesian(0, RADIUS);
  const arcEnd = polarToCartesian(progressRatio, RADIUS);
  const goalInner = polarToCartesian(goalRatio, RADIUS - 10);
  const goalOuter = polarToCartesian(goalRatio, RADIUS + 10);
  const needleTip = polarToCartesian(progressRatio, RADIUS - 16);

  const resolvedTitle = title ?? t('workout.post.scoreSpeedometerTitle');

  return (
    <div
      className={className ? `bt-card bt-speedometer ${className}` : 'bt-card bt-speedometer'}
      data-testid="score-speedometer"
    >
      <h3 className="bt-chart-title" style={{ margin: 0 }}>
        {resolvedTitle}
      </h3>

      <svg
        viewBox="0 0 260 155"
        role="img"
        aria-label={`${resolvedTitle}: ${formatNumber(safeScore)} / ${formatNumber(safeGoal)}`}
        data-testid="score-speedometer-svg"
      >
        <path
          d={`M ${CX - RADIUS} ${CY} A ${RADIUS} ${RADIUS} 0 0 1 ${CX + RADIUS} ${CY}`}
          fill="none"
          stroke="var(--bg-muted)"
          strokeWidth={14}
          strokeLinecap="round"
        />

        {progressRatio > 0 ? (
          <path
            d={`M ${arcStart.x} ${arcStart.y} A ${RADIUS} ${RADIUS} 0 0 1 ${arcEnd.x} ${arcEnd.y}`}
            fill="none"
            stroke={arcColor}
            strokeWidth={14}
            strokeLinecap="round"
          />
        ) : null}

        {safeGoal > 0 ? (
          <line
            x1={goalInner.x}
            y1={goalInner.y}
            x2={goalOuter.x}
            y2={goalOuter.y}
            stroke="var(--text-primary)"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        ) : null}

        <line
          x1={CX}
          y1={CY}
          x2={needleTip.x}
          y2={needleTip.y}
          stroke="var(--text-primary)"
          strokeWidth={3}
          strokeLinecap="round"
        />
        <circle cx={CX} cy={CY} r={6} fill="var(--text-primary)" />

        <text
          x={CX}
          y={CY + 24}
          textAnchor="middle"
          fontSize={12}
          fontWeight={700}
          fill={goalReached ? 'var(--hud-correct)' : 'var(--text-secondary)'}
        >
          {goalReached
            ? goalReachedLabel ?? t('workout.post.goalReached')
            : `${formatNumber(Math.round(progressRatio * 100))}%`}
        </text>
      </svg>

      <div className="bt-speedometer__stats">
        <div className="bt-speedometer__stat">
          <span className="bt-speedometer__stat-label">{scoreLabel}</span>
          <span
            className="bt-speedometer__stat-val bt-tabular"
            data-testid="speedometer-score"
          >
            {formatNumber(safeScore)}
          </span>
        </div>
        <div className="bt-speedometer__stat">
          <span className="bt-speedometer__stat-label">{goalLabel}</span>
          <span
            className="bt-speedometer__stat-val bt-tabular"
            data-testid="speedometer-goal"
          >
            {formatNumber(safeGoal)}
          </span>
        </div>
      </div>
    </div>
  );
}
