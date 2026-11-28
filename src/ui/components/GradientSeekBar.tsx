import type { ChangeEvent } from 'react';
import { useI18n } from '../../i18n/index.ts';

export interface GradientSeekBarProps {
  min: number;
  max: number;
  value: number;
  onChange: (v: number) => void;
  label?: string;
  disabled?: boolean;
  step?: number;
  valueFormatter?: (v: number) => string;
  className?: string;
}

export function GradientSeekBar({
  min,
  max,
  value,
  onChange,
  label,
  disabled = false,
  step = 1,
  valueFormatter,
  className,
}: GradientSeekBarProps) {
  const { formatNumber } = useI18n();

  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) && max > safeMin ? max : safeMin;
  const rawVal = Number.isFinite(value) ? value : safeMin;
  const clamped = Math.max(safeMin, Math.min(safeMax, rawVal));
  const pct =
    safeMax > safeMin ? ((clamped - safeMin) / (safeMax - safeMin)) * 100 : 0;

  const formattedValue = valueFormatter
    ? valueFormatter(clamped)
    : formatNumber(clamped);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (!disabled) {
      onChange(Number(e.target.value));
    }
  };

  return (
    <div
      className={className ? `bt-seekbar ${className}` : 'bt-seekbar'}
      data-testid="gradient-seekbar"
    >
      <div className="bt-seekbar__top">
        {label ? <span className="bt-seekbar__label">{label}</span> : <span />}
        <span
          className="bt-seekbar__value bt-tabular"
          data-testid="gradient-seekbar-value"
        >
          {formattedValue}
        </span>
      </div>

      <div className="bt-seekbar__track-wrap">
        <div className="bt-seekbar__track-bg" aria-hidden="true">
          <div
            className="bt-seekbar__track-fill"
            style={{ width: `${pct.toFixed(2)}%` }}
          />
        </div>
        <input
          type="range"
          className="bt-seekbar__input"
          min={safeMin}
          max={safeMax}
          step={step}
          value={clamped}
          disabled={disabled}
          aria-label={label}
          aria-valuemin={safeMin}
          aria-valuemax={safeMax}
          aria-valuenow={clamped}
          onChange={handleChange}
        />
      </div>
    </div>
  );
}
