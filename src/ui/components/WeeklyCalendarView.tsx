import { useI18n } from '../../i18n/index.ts';

export interface WeeklyCalendarViewProps {
  weekdayShorts: string[];
  activeDays: boolean[];
  todayIndex: number;
  streakDays: number;
  streakLabel: string;
  className?: string;
}

export function WeeklyCalendarView({
  weekdayShorts,
  activeDays,
  todayIndex,
  streakDays,
  streakLabel,
  className,
}: WeeklyCalendarViewProps) {
  const { t, formatNumber, getWeekdayShorts } = useI18n();
  const fallbackShorts = getWeekdayShorts();
  const days = Array.from({ length: 7 }, (_, i) => {
    const provided = weekdayShorts[i];
    return provided && provided.trim() ? provided : (fallbackShorts[i] ?? '');
  });
  const safeStreak = Number.isFinite(streakDays)
    ? Math.max(0, Math.floor(streakDays))
    : 0;

  return (
    <section
      className={className ? `bt-card ${className}` : 'bt-card'}
      aria-label={t('evaluation.performance.weeklyCalendarTitle')}
      data-testid="weekly-calendar"
    >
      <div className="bt-weekly-cal__header">
        <h3 className="bt-chart-title" style={{ margin: 0 }}>
          {t('evaluation.performance.weeklyCalendarTitle')}
        </h3>
        <div className="bt-weekly-cal__streak">
          <svg
            width={16}
            height={16}
            viewBox="0 0 24 24"
            fill="var(--hud-warning)"
            aria-hidden="true"
          >
            <path d="M12 2c.4 3.4-2 5.4-2 8.2 0 1.4 1 2.4 2.3 2.4 1.5 0 2.7-1.2 2.7-3.2 2.2 1.7 3.5 4.2 3.5 6.8A6.5 6.5 0 0 1 5.5 16c0-4.3 3.2-7.8 6.5-14z" />
          </svg>
          <strong className="bt-tabular" data-testid="weekly-streak-count">
            {formatNumber(safeStreak)}
          </strong>
          <span>{streakLabel}</span>
        </div>
      </div>

      <div className="bt-weekly-cal__grid">
        {days.map((dayLabel, idx) => {
          const isActive = Boolean(activeDays[idx]);
          const isToday =
            idx === todayIndex && todayIndex >= 0 && todayIndex <= 6;

          return (
            <div
              key={idx}
              className="bt-weekly-cal__day"
              data-testid={`weekly-day-${idx}`}
              data-active={isActive ? 'true' : 'false'}
              data-today={isToday ? 'true' : 'false'}
              aria-current={isToday ? 'date' : undefined}
              aria-label={`${dayLabel}: ${
                isActive
                  ? t('evaluation.performance.activeDayLabel')
                  : t('evaluation.performance.restDayLabel')
              }`}
            >
              <span>{dayLabel}</span>
              <span className="bt-weekly-cal__mark" aria-hidden="true">
                {isActive ? '✓' : '·'}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
