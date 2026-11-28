import type { DomainId } from '../../config/types.ts';
import { useI18n } from '../../i18n/index.ts';
import { DOMAIN_IDS } from '../../personalization/models.ts';

export interface DomainChartProps {
  scores: Record<DomainId, number>;
  labels: Record<DomainId, string>;
  emptyMessage?: string;
  maxScore?: number;
  weakestDomain?: DomainId;
  title?: string;
  className?: string;
}

const DOMAIN_COLOR_VAR: Record<DomainId, string> = {
  1: 'var(--domain-speed)',
  2: 'var(--domain-reasoning)',
  3: 'var(--domain-attention)',
  4: 'var(--domain-memory)',
};

const AXIS_ANGLES_RAD: Record<DomainId, number> = {
  1: -Math.PI / 2, // Top: Speed
  2: 0, // Right: Reasoning
  3: Math.PI / 2, // Bottom: Attention
  4: Math.PI, // Left: Memory
};

const CX = 180;
const CY = 130;
const RADIUS = 70;
const GRID_LEVELS = [0.25, 0.5, 0.75, 1] as const;

function clampScore(value: number, maxScore: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(maxScore, value));
}

function getVertex(domainId: DomainId, ratio: number): { x: number; y: number } {
  const angle = AXIS_ANGLES_RAD[domainId];
  return {
    x: Number((CX + Math.cos(angle) * RADIUS * ratio).toFixed(2)),
    y: Number((CY + Math.sin(angle) * RADIUS * ratio).toFixed(2)),
  };
}

export function DomainChart({
  scores,
  labels,
  emptyMessage,
  maxScore = 10000,
  weakestDomain,
  title,
  className,
}: DomainChartProps) {
  const { t, formatNumber } = useI18n();
  const safeMax =
    Number.isFinite(maxScore) && maxScore > 0 ? maxScore : 10000;

  const clampedScores: Record<DomainId, number> = {
    1: clampScore(scores[1], safeMax),
    2: clampScore(scores[2], safeMax),
    3: clampScore(scores[3], safeMax),
    4: clampScore(scores[4], safeMax),
  };

  const hasAnyScore = DOMAIN_IDS.some((d) => clampedScores[d] > 0);
  const resolvedTitle = title ?? t('evaluation.performance.domainScoresTitle');

  if (!hasAnyScore) {
    return (
      <div
        className={className ? `bt-card ${className}` : 'bt-card'}
        data-testid="domain-chart"
      >
        <h3 className="bt-chart-title">{resolvedTitle}</h3>
        <div className="bt-empty-state" data-testid="domain-chart-empty">
          {emptyMessage ?? t('evaluation.performance.emptyChart')}
        </div>
      </div>
    );
  }

  const polygonPoints = DOMAIN_IDS.map((d) => {
    const ratio = clampedScores[d] / safeMax;
    const pt = getVertex(d, ratio);
    return `${pt.x},${pt.y}`;
  }).join(' ');

  return (
    <div
      className={className ? `bt-card ${className}` : 'bt-card'}
      data-testid="domain-chart"
    >
      <h3 className="bt-chart-title">{resolvedTitle}</h3>

      <svg
        viewBox="0 0 360 260"
        role="img"
        aria-label={resolvedTitle}
        data-testid="domain-chart-svg"
      >
        {GRID_LEVELS.map((level) => {
          const ringPoints = DOMAIN_IDS.map((d) => {
            const pt = getVertex(d, level);
            return `${pt.x},${pt.y}`;
          }).join(' ');
          return (
            <polygon
              key={level}
              points={ringPoints}
              fill="none"
              stroke="var(--border-subtle)"
              strokeWidth={1}
            />
          );
        })}

        {DOMAIN_IDS.map((d) => {
          const outer = getVertex(d, 1);
          return (
            <line
              key={`axis-${d}`}
              x1={CX}
              y1={CY}
              x2={outer.x}
              y2={outer.y}
              stroke="var(--border-subtle)"
              strokeWidth={1}
            />
          );
        })}

        <polygon
          points={polygonPoints}
          fill="var(--color-primary)"
          fillOpacity={0.35}
          stroke="var(--color-accent)"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />

        {DOMAIN_IDS.map((d) => {
          const ratio = clampedScores[d] / safeMax;
          const pt = getVertex(d, ratio);
          const pct = Math.round(ratio * 100);
          const labelPt = getVertex(d, 1.26);
          const textAnchor =
            d === 2 ? 'start' : d === 4 ? 'end' : 'middle';
          const dy = d === 1 ? -4 : d === 3 ? 8 : 2;

          return (
            <g key={`vertex-${d}`}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r={5}
                fill={DOMAIN_COLOR_VAR[d]}
                stroke="var(--bg-card)"
                strokeWidth={1.5}
              />
              <text
                x={labelPt.x}
                y={labelPt.y + dy}
                textAnchor={textAnchor}
                fontSize={11}
                fontWeight={600}
                fill="var(--text-primary)"
              >
                {labels[d]}
              </text>
              <text
                x={labelPt.x}
                y={labelPt.y + dy + 13}
                textAnchor={textAnchor}
                fontSize={10}
                fontWeight={700}
                className="bt-tabular"
                fill="var(--text-secondary)"
              >
                {formatNumber(pct)}%
              </text>
            </g>
          );
        })}
      </svg>

      <div className="bt-domain-chart__legend">
        {DOMAIN_IDS.map((d) => {
          const pct = Math.round((clampedScores[d] / safeMax) * 100);
          const isWeakest = weakestDomain === d;
          return (
            <div
              key={`legend-${d}`}
              className="bt-domain-chart__legend-item"
              data-domain={d}
              data-weakest={isWeakest ? 'true' : 'false'}
            >
              <div className="bt-domain-chart__legend-left">
                <span
                  className="bt-domain-dot"
                  style={{ backgroundColor: DOMAIN_COLOR_VAR[d] }}
                  aria-hidden="true"
                />
                <div style={{ minWidth: 0 }}>
                  <div className="bt-domain-name">{labels[d]}</div>
                  {isWeakest ? (
                    <span className="bt-weakest-pill">
                      {t('evaluation.performance.weakestBadge')}
                    </span>
                  ) : null}
                </div>
              </div>
              <span className="bt-tabular" style={{ fontWeight: 700 }}>
                {formatNumber(pct)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
