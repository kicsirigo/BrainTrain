import { AGE_GROUP_FACTORS } from '../../config/histograms.ts';
import { TRAINING_CONFIG } from '../../config/trainingConfig.ts';
import type { AgeGroup, DomainId } from '../../config/types.ts';
import { useI18n } from '../../i18n/index.ts';
import { DOMAIN_IDS } from '../../personalization/models.ts';

export interface DomainEvaluationChartProps {
  domainScores: Record<DomainId, number>;
  ageGroup: AgeGroup;
  percentiles?: Record<DomainId, number>;
  labels: Record<DomainId, string>;
  ageGroupLabel?: string;
  maxScore?: number;
  emptyMessage?: string;
  className?: string;
}

const DOMAIN_COLOR_VAR: Record<DomainId, string> = {
  1: 'var(--domain-speed)',
  2: 'var(--domain-reasoning)',
  3: 'var(--domain-attention)',
  4: 'var(--domain-memory)',
};

const DOMAIN_SURFACE_VAR: Record<DomainId, string> = {
  1: 'var(--domain-speed-surface)',
  2: 'var(--domain-reasoning-surface)',
  3: 'var(--domain-attention-surface)',
  4: 'var(--domain-memory-surface)',
};

const BELL_HISTOGRAM_WEIGHTS = [
  0.18, 0.38, 0.68, 1.0, 1.0, 0.68, 0.38, 0.18,
] as const;

function resolveSafeAgeGroup(ageGroup: AgeGroup): AgeGroup {
  if (ageGroup >= 1 && ageGroup <= 8 && Number.isInteger(ageGroup)) {
    return ageGroup;
  }
  return 2;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function DomainEvaluationChart({
  domainScores,
  ageGroup,
  percentiles,
  labels,
  ageGroupLabel,
  maxScore = 10000,
  emptyMessage,
  className,
}: DomainEvaluationChartProps) {
  const { lang, t, formatNumber } = useI18n();
  const safeAgeGroup = resolveSafeAgeGroup(ageGroup);
  const safeMax =
    Number.isFinite(maxScore) && maxScore > 0 ? maxScore : 10000;

  const ageMeta =
    TRAINING_CONFIG.ageGroups.find((g) => g.id === safeAgeGroup) ??
    TRAINING_CONFIG.ageGroups[1];
  const resolvedAgeLabel = ageGroupLabel ?? ageMeta.label[lang];
  const ageFactor = AGE_GROUP_FACTORS[safeAgeGroup];

  const hasScores = DOMAIN_IDS.some(
    (d) => Number.isFinite(domainScores[d]) && domainScores[d] > 0,
  );

  if (!percentiles && !hasScores) {
    return (
      <div
        className={className ? `bt-card ${className}` : 'bt-card'}
        data-testid="domain-evaluation-chart"
      >
        <h3 className="bt-chart-title">
          {t('evaluation.performance.ageComparisonTitle')}
        </h3>
        <div className="bt-empty-state" data-testid="domain-evaluation-empty">
          {emptyMessage ?? t('evaluation.performance.emptyChart')}
        </div>
      </div>
    );
  }

  const domainPcts: Record<DomainId, number> = {
    1: clampPct(
      percentiles?.[1] ??
        ((Number.isFinite(domainScores[1]) ? domainScores[1] : 0) / safeMax) *
          100,
    ),
    2: clampPct(
      percentiles?.[2] ??
        ((Number.isFinite(domainScores[2]) ? domainScores[2] : 0) / safeMax) *
          100,
    ),
    3: clampPct(
      percentiles?.[3] ??
        ((Number.isFinite(domainScores[3]) ? domainScores[3] : 0) / safeMax) *
          100,
    ),
    4: clampPct(
      percentiles?.[4] ??
        ((Number.isFinite(domainScores[4]) ? domainScores[4] : 0) / safeMax) *
          100,
    ),
  };

  const trackLeft = 92;
  const trackWidth = 172;
  const medianX = trackLeft + trackWidth * 0.5;

  return (
    <div
      className={className ? `bt-card ${className}` : 'bt-card'}
      data-testid="domain-evaluation-chart"
      data-age-group={safeAgeGroup}
    >
      <div className="bt-eval-chart__header">
        <h3 className="bt-chart-title" style={{ margin: 0 }}>
          {t('evaluation.performance.ageComparisonTitle')}
        </h3>
        <span
          className="bt-eval-chart__chip bt-tabular"
          data-testid="age-group-chip"
        >
          <span>{resolvedAgeLabel}</span>
          <span>×{formatNumber(ageFactor, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </span>
      </div>

      <svg
        viewBox="0 0 320 190"
        role="img"
        aria-label={`${t('evaluation.performance.ageComparisonTitle')} — ${resolvedAgeLabel}`}
        data-testid="domain-evaluation-svg"
      >
        {DOMAIN_IDS.map((d, index) => {
          const y = 20 + index * 38;
          const pct = domainPcts[d];
          const fillW = Number(((trackWidth * pct) / 100).toFixed(2));
          const binWidth = trackWidth / BELL_HISTOGRAM_WEIGHTS.length;

          return (
            <g key={d} data-domain-row={d}>
              <text
                x={4}
                y={y + 15}
                fontSize={11}
                fontWeight={600}
                fill="var(--text-primary)"
              >
                {labels[d]}
              </text>

              <rect
                x={trackLeft}
                y={y}
                width={trackWidth}
                height={22}
                rx={6}
                fill={DOMAIN_SURFACE_VAR[d]}
              />

              {BELL_HISTOGRAM_WEIGHTS.map((weight, binIdx) => {
                const binH = Number((weight * 18).toFixed(2));
                return (
                  <rect
                    key={binIdx}
                    x={Number((trackLeft + binIdx * binWidth + 1).toFixed(2))}
                    y={Number((y + 22 - binH).toFixed(2))}
                    width={Number((binWidth - 2).toFixed(2))}
                    height={binH}
                    rx={2}
                    fill="var(--text-muted)"
                    fillOpacity={0.18}
                  />
                );
              })}

              <rect
                x={trackLeft}
                y={y + 4}
                width={fillW}
                height={14}
                rx={4}
                fill={DOMAIN_COLOR_VAR[d]}
              />

              <text
                x={trackLeft + trackWidth + 8}
                y={y + 15}
                fontSize={11}
                fontWeight={700}
                className="bt-tabular"
                fill="var(--text-primary)"
              >
                {formatNumber(pct)}%
              </text>
            </g>
          );
        })}

        <line
          x1={medianX}
          y1={12}
          x2={medianX}
          y2={166}
          stroke="var(--text-secondary)"
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
        <text
          x={medianX}
          y={180}
          textAnchor="middle"
          fontSize={10}
          fontWeight={600}
          fill="var(--text-secondary)"
        >
          {t('evaluation.performance.ageAverageLegend')}
        </text>
      </svg>
    </div>
  );
}
