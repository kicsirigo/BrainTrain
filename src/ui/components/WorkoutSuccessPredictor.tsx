import { useI18n } from '../../i18n/index.ts';

export interface WorkoutSuccessPredictorProps {
  accuracyThresholds: [number, number];
  startDifficulty: number;
  minD: number;
  maxD: number;
  historicalBestAccuracy?: number;
  className?: string;
}

export type PredictorBand = 'likely' | 'balanced' | 'hard';

export function WorkoutSuccessPredictor({
  accuracyThresholds,
  startDifficulty,
  minD,
  maxD,
  historicalBestAccuracy,
  className,
}: WorkoutSuccessPredictorProps) {
  const { t } = useI18n();

  const lowRaw = Number.isFinite(accuracyThresholds[0])
    ? accuracyThresholds[0]
    : 0.55;
  const highRaw = Number.isFinite(accuracyThresholds[1])
    ? accuracyThresholds[1]
    : 0.85;
  const low = Math.min(lowRaw, highRaw);
  const high = Math.max(lowRaw, highRaw);

  const safeMin = Number.isFinite(minD) ? minD : 0;
  const safeMax = Number.isFinite(maxD) && maxD > safeMin ? maxD : safeMin;
  const span = Math.max(1, safeMax - safeMin);
  const clampedStart = Number.isFinite(startDifficulty)
    ? Math.max(safeMin, Math.min(safeMax, startDifficulty))
    : safeMin;
  const diffRatio =
    safeMax > safeMin ? (clampedStart - safeMin) / span : 0;

  let band: PredictorBand;
  let meterPct: number;

  if (
    historicalBestAccuracy !== undefined &&
    Number.isFinite(historicalBestAccuracy)
  ) {
    const acc = Math.max(0, Math.min(1, historicalBestAccuracy));
    if ((acc >= high && diffRatio <= 0.65) || (diffRatio <= 0.3 && acc >= (low + high) / 2)) {
      band = 'likely';
      meterPct = 82;
    } else if (acc <= low || diffRatio >= 0.8) {
      band = 'hard';
      meterPct = 34;
    } else {
      band = 'balanced';
      meterPct = 60;
    }
  } else if (diffRatio <= 0.33) {
    band = 'likely';
    meterPct = 80;
  } else if (diffRatio >= 0.72) {
    band = 'hard';
    meterPct = 36;
  } else {
    band = 'balanced';
    meterPct = 60;
  }

  const labelKey =
    band === 'likely'
      ? 'workout.pre.predictorLikely'
      : band === 'hard'
        ? 'workout.pre.predictorHard'
        : 'workout.pre.predictorBalanced';

  return (
    <div
      className={
        className ? `bt-predictor-card ${className}` : 'bt-predictor-card'
      }
      data-testid="workout-success-predictor"
      data-band={band}
    >
      <div className="bt-section-header">
        <span className="bt-edit-label">{t('workout.pre.predictorTitle')}</span>
        <span
          className={`bt-predictor-badge bt-predictor-badge--${band}`}
          data-testid="predictor-forecast"
        >
          {t(labelKey)}
        </span>
      </div>
      <div className="bt-predictor-meter" aria-hidden="true">
        <div
          className={`bt-predictor-meter__fill bt-predictor-meter__fill--${band}`}
          style={{ width: `${meterPct}%` }}
        />
      </div>
    </div>
  );
}
