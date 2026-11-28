import { useEffect, useMemo, useState } from 'react';
import { configProvider } from '../../config/configProvider.ts';
import type { DomainId } from '../../config/types.ts';
import { useI18n } from '../../i18n/index.ts';
import type { AutonomyMode, IntensityLevel } from '../../persistence/types.ts';
import { DOMAIN_IDS } from '../../personalization/models.ts';
import { filterEligibleExercises } from '../../personalization/sessionPlanner.ts';

export interface EditCycleSettings {
  domainFocus: Record<DomainId, number>;
  intensity: IntensityLevel;
  autonomy: AutonomyMode;
  colorblind: boolean;
  dyscalculia: boolean;
}

export interface EditCyclePanelProps {
  value: EditCycleSettings;
  onSave: (next: EditCycleSettings) => void | Promise<void>;
  onChange?: (next: EditCycleSettings) => void;
  submitLabel?: string;
  submitTestId?: string;
  saving?: boolean;
  savedNotice?: boolean;
  className?: string;
}

const INTENSITY_LEVELS: readonly IntensityLevel[] = [
  'easy',
  'normal',
  'intense',
  'max',
];

const DOMAIN_COLORS: Record<DomainId, string> = {
  1: 'var(--domain-speed)',
  2: 'var(--domain-reasoning)',
  3: 'var(--domain-attention)',
  4: 'var(--domain-memory)',
};

export function adjustDomainFocusSliders(
  current: Record<DomainId, number>,
  changedDomain: DomainId,
  nextRawValue: number,
): Record<DomainId, number> {
  const clamped = Number.isFinite(nextRawValue)
    ? Math.max(0, Math.min(100, Math.round(nextRawValue)))
    : 0;
  const remaining = 100 - clamped;
  const others = DOMAIN_IDS.filter((d) => d !== changedDomain);
  const otherSum = others.reduce(
    (sum, d) => sum + (Number.isFinite(current[d]) ? Math.max(0, current[d]) : 0),
    0,
  );

  const result: Record<DomainId, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
  };
  result[changedDomain] = clamped;

  if (otherSum <= 0) {
    const base = Math.floor(remaining / others.length);
    let rem = remaining - base * others.length;
    for (const d of others) {
      const extra = rem > 0 ? 1 : 0;
      if (rem > 0) rem -= 1;
      result[d] = base + extra;
    }
    return result;
  }

  const shares = others.map((d) => {
    const exact = (Math.max(0, current[d]) / otherSum) * remaining;
    const floored = Math.floor(exact);
    return { d, exact, floored, frac: exact - floored };
  });

  let rem = remaining - shares.reduce((acc, s) => acc + s.floored, 0);
  shares.sort((a, b) => b.frac - a.frac);
  for (const item of shares) {
    const add = rem > 0 ? 1 : 0;
    if (rem > 0) rem -= 1;
    result[item.d] = item.floored + add;
  }

  return result;
}

export function EditCyclePanel({
  value,
  onSave,
  onChange,
  submitLabel,
  submitTestId = 'edit-cycle-save-btn',
  saving = false,
  savedNotice = false,
  className,
}: EditCyclePanelProps) {
  const { t, formatNumber } = useI18n();
  const [draft, setDraft] = useState<EditCycleSettings>(() => ({
    ...value,
    domainFocus: { ...value.domainFocus },
  }));
  const [localSaved, setLocalSaved] = useState(false);
  const [sumError, setSumError] = useState<string | null>(null);

  useEffect(() => {
    setDraft({
      ...value,
      domainFocus: { ...value.domainFocus },
    });
  }, [value]);

  const focusSum = DOMAIN_IDS.reduce(
    (sum, d) => sum + Math.round(draft.domainFocus[d] ?? 0),
    0,
  );

  const eligibleCount = useMemo(
    () =>
      filterEligibleExercises(configProvider.getActiveTrainingMetas(), {
        colorblind: draft.colorblind,
        dyscalculia: draft.dyscalculia,
      }).length,
    [draft.colorblind, draft.dyscalculia],
  );

  const updateDraft = (updater: (prev: EditCycleSettings) => EditCycleSettings) => {
    setDraft((prev) => {
      const next = updater(prev);
      onChange?.(next);
      return next;
    });
  };

  const handleSliderChange = (domainId: DomainId, rawVal: number) => {
    setLocalSaved(false);
    setSumError(null);
    updateDraft((prev) => ({
      ...prev,
      domainFocus: adjustDomainFocusSliders(prev.domainFocus, domainId, rawVal),
    }));
  };

  const handleRebalance = () => {
    setLocalSaved(false);
    setSumError(null);
    updateDraft((prev) => ({
      ...prev,
      domainFocus: { 1: 25, 2: 25, 3: 25, 4: 25 },
    }));
  };

  const handleSubmit = async () => {
    if (focusSum !== 100) {
      setSumError(t('errors.sliderSumInvalid'));
      return;
    }
    setSumError(null);
    await onSave(draft);
    setLocalSaved(true);
  };

  const showSaved = savedNotice || localSaved;

  return (
    <section
      className={className ? `bt-card ${className}` : 'bt-card'}
      data-testid="edit-cycle-panel"
      aria-label={t('profile.editCycle.title')}
    >
      <div className="bt-section-header">
        <h3 className="bt-chart-title" style={{ margin: 0 }}>
          {t('profile.editCycle.title')}
        </h3>
        <button
          type="button"
          className="bt-btn-secondary bt-btn-compact"
          data-testid="edit-cycle-rebalance-btn"
          onClick={handleRebalance}
        >
          {t('profile.editCycle.rebalanceBtn')}
        </button>
      </div>

      <div className="bt-edit-group">
        <div className="bt-edit-group__header">
          <span className="bt-edit-label">
            {t('profile.editCycle.domainFocusTitle')}
          </span>
          <span
            className="bt-tabular bt-edit-total"
            data-testid="domain-focus-total"
          >
            {t('profile.editCycle.domainFocusTotal', {
              sum: formatNumber(focusSum),
            })}
          </span>
        </div>

        <div className="bt-slider-list">
          {DOMAIN_IDS.map((d) => {
            const val = Math.round(draft.domainFocus[d] ?? 0);
            const domainName = t(`training.domains.${d}`);
            return (
              <label key={d} className="bt-slider-row">
                <div className="bt-slider-row__top">
                  <span className="bt-domain-inline">
                    <span
                      className="bt-domain-dot"
                      style={{ backgroundColor: DOMAIN_COLORS[d] }}
                      aria-hidden="true"
                    />
                    <span>{domainName}</span>
                  </span>
                  <span
                    className="bt-tabular"
                    data-testid={`domain-focus-val-${d}`}
                  >
                    {formatNumber(val)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={val}
                  aria-label={domainName}
                  data-testid={`domain-slider-${d}`}
                  className="bt-range-input"
                  onChange={(e) => handleSliderChange(d, Number(e.target.value))}
                />
              </label>
            );
          })}
        </div>
      </div>

      <div className="bt-edit-group">
        <span className="bt-edit-label">
          {t('profile.editCycle.intensityTitle')}
        </span>
        <div className="bt-pill-filter-row">
          {INTENSITY_LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              className="bt-filter-chip"
              data-testid={`intensity-${lvl}`}
              aria-pressed={draft.intensity === lvl}
              onClick={() => {
                setLocalSaved(false);
                updateDraft((prev) => ({ ...prev, intensity: lvl }));
              }}
            >
              {t(`training.intensities.${lvl}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="bt-edit-group">
        <span className="bt-edit-label">{t('profile.accessibility.title')}</span>

        <div className="bt-switch-row">
          <div className="bt-switch-row__text">
            <strong>{t('profile.accessibility.colorblindLabel')}</strong>
            <span>{t('profile.accessibility.colorblindDesc')}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={draft.colorblind}
            aria-label={t('profile.accessibility.colorblindLabel')}
            data-testid="toggle-colorblind"
            className="bt-switch-btn"
            onClick={() => {
              setLocalSaved(false);
              updateDraft((prev) => ({ ...prev, colorblind: !prev.colorblind }));
            }}
          >
            {draft.colorblind ? t('common.on') : t('common.off')}
          </button>
        </div>

        <div className="bt-switch-row">
          <div className="bt-switch-row__text">
            <strong>{t('profile.accessibility.dyscalculiaLabel')}</strong>
            <span>{t('profile.accessibility.dyscalculiaDesc')}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={draft.dyscalculia}
            aria-label={t('profile.accessibility.dyscalculiaLabel')}
            data-testid="toggle-dyscalculia"
            className="bt-switch-btn"
            onClick={() => {
              setLocalSaved(false);
              updateDraft((prev) => ({ ...prev, dyscalculia: !prev.dyscalculia }));
            }}
          >
            {draft.dyscalculia ? t('common.on') : t('common.off')}
          </button>
        </div>

        <p className="bt-edit-helper" data-testid="eligible-count-notice">
          {t('profile.editCycle.eligibleCountNotice', {
            count: formatNumber(eligibleCount),
          })}
        </p>
        {draft.colorblind || draft.dyscalculia ? (
          <p className="bt-notice-banner">{t('errors.accessibilityPoolNarrow')}</p>
        ) : null}
      </div>

      <div className="bt-edit-group">
        <span className="bt-edit-label">
          {t('profile.editCycle.autonomyTitle')}
        </span>
        <div className="bt-autonomy-grid">
          <button
            type="button"
            className="bt-autonomy-card"
            data-testid="autonomy-auto"
            aria-pressed={draft.autonomy === 'auto'}
            onClick={() => {
              setLocalSaved(false);
              updateDraft((prev) => ({ ...prev, autonomy: 'auto' }));
            }}
          >
            <strong>{t('profile.editCycle.autonomyAuto')}</strong>
            <span>{t('profile.editCycle.autonomyAutoDesc')}</span>
          </button>

          <button
            type="button"
            className="bt-autonomy-card"
            data-testid="autonomy-ask"
            aria-pressed={draft.autonomy === 'ask'}
            onClick={() => {
              setLocalSaved(false);
              updateDraft((prev) => ({ ...prev, autonomy: 'ask' }));
            }}
          >
            <strong>{t('profile.editCycle.autonomyAsk')}</strong>
            <span>{t('profile.editCycle.autonomyAskDesc')}</span>
          </button>
        </div>
      </div>

      {sumError ? (
        <p className="bt-notice-banner bt-notice-banner--error" role="alert">
          {sumError}
        </p>
      ) : null}

      {showSaved ? (
        <p
          className="bt-notice-banner bt-notice-banner--success"
          role="status"
          data-testid="edit-cycle-saved-notice"
        >
          {t('profile.editCycle.savedNotice')}
        </p>
      ) : null}

      <button
        type="button"
        className="bt-btn-primary"
        disabled={saving}
        data-testid={submitTestId}
        onClick={() => void handleSubmit()}
      >
        {saving
          ? t('common.loading')
          : (submitLabel ?? t('profile.editCycle.saveCycleBtn'))}
      </button>
    </section>
  );
}
