import { configProvider } from '../../config/configProvider.ts';
import type { ExtrasCategory, ExtrasLesson } from '../../config/types.ts';
import { useI18n } from '../../i18n/index.ts';

export interface DailyBoosterWidgetProps {
  category?: ExtrasCategory;
  lesson?: ExtrasLesson;
  completed?: boolean;
  onMarkComplete?: (lessonId: string) => void;
  onOpenLesson?: (categoryId: string, lessonId: string) => void;
  className?: string;
}

function getDefaultBooster(): { category: ExtrasCategory; lesson: ExtrasLesson } {
  const catalog = configProvider.getExtrasCatalog();
  const flat: Array<{ category: ExtrasCategory; lesson: ExtrasLesson }> = [];
  for (const cat of catalog) {
    for (const les of cat.lessons) {
      flat.push({ category: cat, lesson: les });
    }
  }
  const now = new Date();
  const dayOrd = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000,
  );
  const idx = flat.length > 0 ? ((dayOrd % flat.length) + flat.length) % flat.length : 0;
  return flat[idx];
}

export function DailyBoosterWidget({
  category,
  lesson,
  completed = false,
  onMarkComplete,
  onOpenLesson,
  className,
}: DailyBoosterWidgetProps) {
  const { lang, t } = useI18n();
  const fallback = getDefaultBooster();
  const resolvedCategory = category ?? fallback.category;
  const resolvedLesson = lesson ?? fallback.lesson;

  return (
    <section
      className={className ? `bt-card ${className}` : 'bt-card'}
      data-testid="daily-booster-widget"
      aria-label={t('training.dailyBooster.title')}
    >
      <div className="bt-booster-header">
        <h3 className="bt-chart-title" style={{ margin: 0 }}>
          {t('training.dailyBooster.title')}
        </h3>
        <span
          className="bt-badge"
          style={{ borderColor: resolvedCategory.color }}
        >
          {t('training.dailyBooster.dailyTipTag')} · {resolvedCategory.title[lang]}
        </span>
      </div>

      <h4 className="bt-booster-lesson-title">{resolvedLesson.title[lang]}</h4>
      <p className="bt-booster-action-box">
        {resolvedLesson.actionableBooster[lang]}
      </p>

      <div className="bt-booster-steps-wrap">
        <span className="bt-booster-steps-label">
          {t('training.dailyBooster.stepsTitle')}
        </span>
        <ol className="bt-booster-steps" data-testid="daily-booster-steps">
          {resolvedLesson.steps.map((step, idx) => (
            <li key={idx} className="bt-booster-step">
              <strong>{step.heading[lang]}</strong>
              <span>{step.body[lang]}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="bt-booster-actions">
        <button
          type="button"
          className="bt-btn-secondary"
          data-testid="daily-booster-complete-btn"
          aria-pressed={completed}
          onClick={() => onMarkComplete?.(resolvedLesson.id)}
        >
          {completed
            ? `✓ ${t('training.dailyBooster.completedBadge')}`
            : t('training.dailyBooster.markComplete')}
        </button>

        {onOpenLesson ? (
          <button
            type="button"
            className="bt-btn-primary"
            data-testid="daily-booster-open-btn"
            onClick={() =>
              onOpenLesson(resolvedCategory.id, resolvedLesson.id)
            }
          >
            {t('training.dailyBooster.openLesson')}
          </button>
        ) : null}
      </div>
    </section>
  );
}
