import { useState } from 'react';
import { useI18n } from '../../i18n/index.ts';

export interface LineChartPoint {
  label: string;
  value: number;
  dateTs?: number;
}

export interface LineChartProps {
  points: LineChartPoint[];
  title?: string;
  emptyMessage?: string;
  valueFormatter?: (n: number) => string;
  className?: string;
}

const SVG_WIDTH = 320;
const SVG_HEIGHT = 190;
const PAD = { top: 18, right: 16, bottom: 30, left: 44 } as const;
const PLOT_LEFT = PAD.left;
const PLOT_RIGHT = SVG_WIDTH - PAD.right;
const PLOT_TOP = PAD.top;
const PLOT_BOTTOM = SVG_HEIGHT - PAD.bottom;
const PLOT_WIDTH = PLOT_RIGHT - PLOT_LEFT;
const PLOT_HEIGHT = PLOT_BOTTOM - PLOT_TOP;

export function LineChart({
  points,
  title,
  emptyMessage,
  valueFormatter,
  className,
}: LineChartProps) {
  const { t, formatNumber } = useI18n();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const resolvedTitle = title ?? t('evaluation.performance.scoreCurveTitle');
  const formatVal =
    valueFormatter ?? ((n: number) => formatNumber(Math.round(n)));

  const sanitized = points.map((pt) => ({
    ...pt,
    value: Number.isFinite(pt.value) ? pt.value : 0,
  }));

  if (sanitized.length === 0) {
    return (
      <div
        className={className ? `bt-card ${className}` : 'bt-card'}
        data-testid="line-chart"
      >
        <h3 className="bt-chart-title">{resolvedTitle}</h3>
        <div className="bt-empty-state" data-testid="line-chart-empty">
          {emptyMessage ?? t('evaluation.performance.emptyChart')}
        </div>
      </div>
    );
  }

  const rawMin = Math.min(...sanitized.map((p) => p.value));
  const rawMax = Math.max(...sanitized.map((p) => p.value));

  let yMin = rawMin;
  let yMax = rawMax;
  if (yMin === yMax) {
    const pad = yMin === 0 ? 50 : Math.max(1, Math.abs(yMin) * 0.2);
    yMin = yMin === 0 ? 0 : rawMin > 0 ? Math.max(0, yMin - pad) : yMin - pad;
    yMax = rawMax === 0 ? 100 : rawMax + pad;
  }

  const ySpan = yMax - yMin;
  const coords = sanitized.map((pt, idx) => {
    const x =
      sanitized.length === 1
        ? (PLOT_LEFT + PLOT_RIGHT) / 2
        : PLOT_LEFT + (idx / (sanitized.length - 1)) * PLOT_WIDTH;
    const y = PLOT_BOTTOM - ((pt.value - yMin) / ySpan) * PLOT_HEIGHT;
    return {
      ...pt,
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
    };
  });

  const yMid = yMin + ySpan / 2;
  const yTicks = [
    { val: yMax, y: PLOT_TOP },
    { val: yMid, y: PLOT_TOP + PLOT_HEIGHT / 2 },
    { val: yMin, y: PLOT_BOTTOM },
  ];

  // Choose at most 5 X-axis tick indices to prevent label overlap at 360px
  const maxTicks = 5;
  const xTickIndices: number[] = [];
  if (coords.length <= maxTicks) {
    for (let i = 0; i < coords.length; i += 1) {
      xTickIndices.push(i);
    }
  } else {
    for (let tIdx = 0; tIdx < maxTicks; tIdx += 1) {
      const mapped = Math.round((tIdx / (maxTicks - 1)) * (coords.length - 1));
      if (!xTickIndices.includes(mapped)) {
        xTickIndices.push(mapped);
      }
    }
  }

  const activeIdx =
    selectedIndex !== null && selectedIndex >= 0 && selectedIndex < coords.length
      ? selectedIndex
      : null;
  const activePoint = activeIdx !== null ? coords[activeIdx] : null;

  const polylineStr = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const areaPointsStr =
    coords.length >= 2
      ? `${coords[0].x},${PLOT_BOTTOM} ${polylineStr} ${coords[coords.length - 1].x},${PLOT_BOTTOM}`
      : '';

  return (
    <div
      className={className ? `bt-card ${className}` : 'bt-card'}
      data-testid="line-chart"
    >
      <h3 className="bt-chart-title">{resolvedTitle}</h3>

      <svg
        className="bt-line-chart__svg"
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        role="img"
        aria-label={resolvedTitle}
        data-testid="line-chart-svg"
      >
        {yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={PLOT_LEFT}
              y1={tick.y}
              x2={PLOT_RIGHT}
              y2={tick.y}
              stroke="var(--border-subtle)"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <text
              x={PLOT_LEFT - 6}
              y={tick.y + 3}
              textAnchor="end"
              fontSize={10}
              className="bt-tabular"
              fill="var(--text-secondary)"
            >
              {formatVal(tick.val)}
            </text>
          </g>
        ))}

        {coords.length === 1 ? (
          <line
            x1={PLOT_LEFT}
            y1={coords[0].y}
            x2={PLOT_RIGHT}
            y2={coords[0].y}
            stroke="var(--color-primary)"
            strokeDasharray="4 4"
            strokeWidth={1.5}
          />
        ) : (
          <>
            <polygon
              points={areaPointsStr}
              fill="var(--color-primary)"
              fillOpacity={0.18}
            />
            <polyline
              points={polylineStr}
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {xTickIndices.map((idx) => {
          const pt = coords[idx];
          return (
            <text
              key={`xtick-${idx}`}
              x={pt.x}
              y={SVG_HEIGHT - 8}
              textAnchor="middle"
              fontSize={10}
              fill="var(--text-secondary)"
            >
              {pt.label}
            </text>
          );
        })}

        {coords.map((pt, idx) => {
          const formatted = formatVal(pt.value);
          const isSelected = activeIdx === idx;
          return (
            <circle
              key={`pt-${idx}`}
              cx={pt.x}
              cy={pt.y}
              r={isSelected ? 6 : 4.5}
              fill={isSelected ? 'var(--color-primary)' : 'var(--color-accent)'}
              stroke="var(--bg-card)"
              strokeWidth={2}
              role="button"
              tabIndex={0}
              aria-label={`${pt.label}: ${formatted}`}
              style={{ cursor: 'pointer' }}
              onClick={() => setSelectedIndex(idx)}
              onFocus={() => setSelectedIndex(idx)}
              onMouseEnter={() => setSelectedIndex(idx)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedIndex(idx);
                }
              }}
            />
          );
        })}
      </svg>

      {activePoint ? (
        <div
          className="bt-line-chart__tooltip"
          role="status"
          aria-live="polite"
          data-testid="line-chart-tooltip"
        >
          <span>{activePoint.label}</span>
          <strong className="bt-tabular">{formatVal(activePoint.value)}</strong>
        </div>
      ) : null}
    </div>
  );
}
