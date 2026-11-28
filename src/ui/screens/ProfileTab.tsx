import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { TRAINING_CONFIG } from '../../config/trainingConfig.ts';
import type { AgeGroup } from '../../config/types.ts';
import { useI18n } from '../../i18n/index.ts';
import {
  clampReminderMinutes,
  getLocalDateKey,
  isWeekendDate,
  shouldDeliverDailyReminder,
} from '../../personalization/adaptationService.ts';
import {
  EditCyclePanel,
  Modal,
  type EditCycleSettings,
} from '../components/index.ts';
import { useAppState } from '../state/index.ts';

export interface ProfileTabProps {
  onRetakeAssessment?: () => void;
  className?: string;
}

function minutesToTimeInputValue(minutes: number): string {
  const clamped = clampReminderMinutes(minutes);
  if (clamped >= 1440) {
    return '23:59';
  }
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mm = String(clamped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatMinutesDisplay(minutes: number): string {
  const clamped = clampReminderMinutes(minutes);
  if (clamped >= 1440) {
    return '24:00';
  }
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mm = String(clamped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function parseTimeInputToMinutes(raw: string): number {
  const parts = raw.split(':');
  if (parts.length !== 2) {
    return 540;
  }
  const hh = Number(parts[0]);
  const mm = Number(parts[1]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) {
    return 540;
  }
  return clampReminderMinutes(hh * 60 + mm);
}

export function ProfileTab({
  onRetakeAssessment,
  className,
}: ProfileTabProps) {
  const { lang, t, getWeekdayRangeLabels } = useI18n();
  const { profile, backendMode, dailyActivities, actions } = useAppState();

  const [savingCycle, setSavingCycle] = useState(false);
  const [cycleSavedNotice, setCycleSavedNotice] = useState(false);

  const [exportPreview, setExportPreview] = useState<string | null>(null);
  const [dataStatusMsg, setDataStatusMsg] = useState<string | null>(null);
  const [dataErrorMsg, setDataErrorMsg] = useState<string | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const editCycleValue = useMemo<EditCycleSettings>(
    () => ({
      domainFocus: profile.domainFocus,
      intensity: profile.intensity,
      autonomy: profile.autonomy,
      colorblind: profile.colorblind,
      dyscalculia: profile.dyscalculia,
    }),
    [
      profile.autonomy,
      profile.colorblind,
      profile.domainFocus,
      profile.dyscalculia,
      profile.intensity,
    ],
  );

  const rangeLabels = getWeekdayRangeLabels();
  const todayKey = getLocalDateKey(Date.now());
  const todayActivity =
    dailyActivities.find((a) => a.dateKey === todayKey) ?? null;
  const targetMinToday = isWeekendDate(Date.now())
    ? profile.reminderWeekendMin
    : profile.reminderWeekdayMin;
  const doneToday =
    todayActivity !== null &&
    (todayActivity.workoutsCompleted > 0 || todayActivity.sessionsCompleted > 0) &&
    !shouldDeliverDailyReminder(Date.now(), targetMinToday, todayActivity);

  const handleSaveCycle = async (next: EditCycleSettings) => {
    setSavingCycle(true);
    setCycleSavedNotice(false);
    try {
      await actions.updateCycleSettings(next);
      setCycleSavedNotice(true);
    } finally {
      setSavingCycle(false);
    }
  };

  const handleExportJson = async () => {
    setDataErrorMsg(null);
    setDataStatusMsg(null);
    try {
      const json = await actions.exportJson();
      setExportPreview(json);
      try {
        if (
          typeof URL !== 'undefined' &&
          typeof URL.createObjectURL === 'function'
        ) {
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `braintrain-backup-${todayKey}.json`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          if (typeof URL.revokeObjectURL === 'function') {
            URL.revokeObjectURL(url);
          }
        }
      } catch {
        // jsdom / restricted environments still keep inline preview
      }
      setDataStatusMsg(t('profile.localData.exportSuccess'));
    } catch {
      setDataErrorMsg(t('errors.exportFailed'));
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDataErrorMsg(null);
    setDataStatusMsg(null);
    try {
      const rawText =
        typeof file.text === 'function'
          ? await file.text()
          : await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result ?? ''));
              reader.onerror = () => reject(reader.error);
              reader.readAsText(file);
            });
      await actions.importJson(rawText);
      setExportPreview(null);
      setDataStatusMsg(t('profile.localData.importSuccess'));
    } catch {
      setDataErrorMsg(t('errors.importInvalidJson'));
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleConfirmReset = async () => {
    setDataErrorMsg(null);
    setDataStatusMsg(null);
    try {
      await actions.resetLocalData();
      setExportPreview(null);
      setResetModalOpen(false);
      setDataStatusMsg(t('profile.localData.resetSuccess'));
    } catch {
      setDataErrorMsg(t('errors.resetFailed'));
    }
  };

  const backendDisplay = t(`profile.localData.backends.${backendMode}`);

  return (
    <div
      className={className ? `bt-tab-stack ${className}` : 'bt-tab-stack'}
      data-testid="profile-tab"
    >
      <header className="bt-tab-intro">
        <h2 className="bt-tab-title">{t('profile.title')}</h2>
        <p className="bt-tab-subtitle" data-testid="local-profile-note">
          {t('profile.localProfileNote')}
        </p>
      </header>

      <EditCyclePanel
        value={editCycleValue}
        saving={savingCycle}
        savedNotice={cycleSavedNotice}
        onSave={handleSaveCycle}
      />

      <section className="bt-card" data-testid="profile-appearance-card">
        <h3 className="bt-chart-title">{t('profile.appearance.title')}</h3>

        <div className="bt-edit-group">
          <span className="bt-edit-label">
            {t('profile.appearance.themeLabel')}
          </span>
          <div className="bt-pill-filter-row">
            <button
              type="button"
              className="bt-filter-chip"
              data-testid="theme-light"
              aria-pressed={profile.theme === 'light'}
              onClick={() => void actions.setTheme('light')}
            >
              {t('profile.appearance.themeLight')}
            </button>
            <button
              type="button"
              className="bt-filter-chip"
              data-testid="theme-dark"
              aria-pressed={profile.theme === 'dark'}
              onClick={() => void actions.setTheme('dark')}
            >
              {t('profile.appearance.themeDark')}
            </button>
          </div>
        </div>

        <div className="bt-edit-group">
          <span className="bt-edit-label">
            {t('profile.appearance.languageLabel')}
          </span>
          <div className="bt-pill-filter-row">
            <button
              type="button"
              className="bt-filter-chip"
              data-testid="lang-hu"
              aria-pressed={profile.language === 'hu'}
              onClick={() => void actions.setLanguage('hu')}
            >
              {t('languages.hu')}
            </button>
            <button
              type="button"
              className="bt-filter-chip"
              data-testid="lang-en"
              aria-pressed={profile.language === 'en'}
              onClick={() => void actions.setLanguage('en')}
            >
              {t('languages.en')}
            </button>
          </div>
        </div>

        <div className="bt-switch-row">
          <strong>{t('profile.appearance.soundLabel')}</strong>
          <button
            type="button"
            role="switch"
            aria-checked={profile.soundEnabled}
            aria-label={t('profile.appearance.soundLabel')}
            data-testid="toggle-sound"
            className="bt-switch-btn"
            onClick={() =>
              void actions.updateProfile({ soundEnabled: !profile.soundEnabled })
            }
          >
            {profile.soundEnabled ? t('common.on') : t('common.off')}
          </button>
        </div>

        <div className="bt-switch-row">
          <strong>{t('profile.appearance.ttsLabel')}</strong>
          <button
            type="button"
            role="switch"
            aria-checked={profile.ttsEnabled}
            aria-label={t('profile.appearance.ttsLabel')}
            data-testid="toggle-tts"
            className="bt-switch-btn"
            onClick={() =>
              void actions.updateProfile({ ttsEnabled: !profile.ttsEnabled })
            }
          >
            {profile.ttsEnabled ? t('common.on') : t('common.off')}
          </button>
        </div>
      </section>

      <section className="bt-card" data-testid="profile-reminders-card">
        <h3 className="bt-chart-title">{t('profile.reminders.title')}</h3>

        <label className="bt-select-field">
          <span className="bt-edit-label">
            {t('profile.reminders.ageGroupLabel')}
          </span>
          <select
            className="bt-select"
            data-testid="profile-age-group"
            value={profile.ageGroup}
            onChange={(e) =>
              void actions.updateProfile({
                ageGroup: Number(e.target.value) as AgeGroup,
              })
            }
          >
            {TRAINING_CONFIG.ageGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label[lang]}
              </option>
            ))}
          </select>
        </label>

        <div className="bt-reminder-grid">
          <label className="bt-select-field">
            <span className="bt-edit-label">
              {t('profile.reminders.weekdayLabel', {
                range: rangeLabels.weekdays,
              })}
            </span>
            <input
              type="time"
              className="bt-time-input bt-tabular"
              data-testid="reminder-weekday-input"
              value={minutesToTimeInputValue(profile.reminderWeekdayMin)}
              onChange={(e) =>
                void actions.updateProfile({
                  reminderWeekdayMin: parseTimeInputToMinutes(e.target.value),
                })
              }
            />
            <span className="bt-edit-helper bt-tabular" data-testid="reminder-weekday-display">
              {formatMinutesDisplay(profile.reminderWeekdayMin)}
            </span>
          </label>

          <label className="bt-select-field">
            <span className="bt-edit-label">
              {t('profile.reminders.weekendLabel', {
                range: rangeLabels.weekend,
              })}
            </span>
            <input
              type="time"
              className="bt-time-input bt-tabular"
              data-testid="reminder-weekend-input"
              value={minutesToTimeInputValue(profile.reminderWeekendMin)}
              onChange={(e) =>
                void actions.updateProfile({
                  reminderWeekendMin: parseTimeInputToMinutes(e.target.value),
                })
              }
            />
            <span className="bt-edit-helper bt-tabular" data-testid="reminder-weekend-display">
              {formatMinutesDisplay(profile.reminderWeekendMin)}
            </span>
          </label>
        </div>

        <p className="bt-edit-helper">{t('profile.reminders.timeHint')}</p>
        <p className="bt-edit-helper">{t('profile.reminders.adaptiveHint')}</p>

        {doneToday ? (
          <p
            className="bt-notice-banner bt-notice-banner--success"
            data-testid="reminders-done-today"
          >
            {t('profile.reminders.doneTodayNote')}
          </p>
        ) : null}
      </section>

      <section className="bt-card" data-testid="profile-local-data-card">
        <div className="bt-section-header">
          <h3 className="bt-chart-title" style={{ margin: 0 }}>
            {t('profile.localData.title')}
          </h3>
          <span className="bt-badge" data-testid="storage-backend-badge">
            {t('profile.localData.storageBackendLabel', {
              backend: backendDisplay,
            })}
          </span>
        </div>

        <div className="bt-data-actions">
          <button
            type="button"
            className="bt-btn-secondary"
            data-testid="export-json-btn"
            onClick={() => void handleExportJson()}
          >
            {t('profile.localData.exportJsonBtn')}
          </button>

          <label className="bt-btn-secondary bt-file-btn">
            <span>{t('profile.localData.importJsonBtn')}</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              data-testid="import-json-input"
              className="bt-sr-only"
              onChange={(e) => void handleImportFile(e)}
            />
          </label>

          {onRetakeAssessment ? (
            <button
              type="button"
              className="bt-btn-secondary"
              data-testid="re-run-assessment-btn"
              onClick={onRetakeAssessment}
            >
              {t('profile.localData.reRunAssessmentBtn')}
            </button>
          ) : null}

          <button
            type="button"
            className="bt-btn-danger"
            data-testid="reset-data-btn"
            onClick={() => setResetModalOpen(true)}
          >
            {t('profile.localData.resetDataBtn')}
          </button>
        </div>

        {dataStatusMsg ? (
          <p
            className="bt-notice-banner bt-notice-banner--success"
            role="status"
            data-testid="local-data-status"
          >
            {dataStatusMsg}
          </p>
        ) : null}

        {dataErrorMsg ? (
          <p
            className="bt-notice-banner bt-notice-banner--error"
            role="alert"
            data-testid="local-data-error"
          >
            {dataErrorMsg}
          </p>
        ) : null}

        {exportPreview ? (
          <pre
            className="bt-json-preview"
            data-testid="export-json-preview"
          >
            {exportPreview}
          </pre>
        ) : null}
      </section>

      <Modal
        open={resetModalOpen}
        title={t('modals.resetDataTitle')}
        onClose={() => setResetModalOpen(false)}
        closeLabel={t('common.close')}
        actions={
          <>
            <button
              type="button"
              className="bt-btn-secondary"
              data-testid="reset-cancel-btn"
              onClick={() => setResetModalOpen(false)}
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="bt-btn-danger"
              data-testid="reset-confirm-btn"
              onClick={() => void handleConfirmReset()}
            >
              {t('modals.resetDataConfirm')}
            </button>
          </>
        }
      >
        <p style={{ margin: 0 }}>{t('modals.resetDataBody')}</p>
      </Modal>
    </div>
  );
}
