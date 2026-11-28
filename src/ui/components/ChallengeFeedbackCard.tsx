import { useI18n } from '../../i18n/index.ts';

export type ChallengeRating = 1 | 2 | 3 | 4;

export interface ChallengeFeedbackCardProps {
  selectedRating?: ChallengeRating | null;
  onSelect: (rating: ChallengeRating) => void | Promise<void>;
  saved?: boolean;
  disabled?: boolean;
  className?: string;
}

interface FaceOption {
  rating: ChallengeRating;
  labelKey:
    | 'workout.post.challengeCard.tooEasy'
    | 'workout.post.challengeCard.justRight'
    | 'workout.post.challengeCard.challenging'
    | 'workout.post.challengeCard.tooHard';
  mouthPath: string;
}

const FACE_OPTIONS: readonly FaceOption[] = [
  {
    rating: 1,
    labelKey: 'workout.post.challengeCard.tooEasy',
    mouthPath: 'M8 15 C10 18 14 18 16 15',
  },
  {
    rating: 2,
    labelKey: 'workout.post.challengeCard.justRight',
    mouthPath: 'M8 14.5 C10.5 16.5 13.5 16.5 16 14.5',
  },
  {
    rating: 3,
    labelKey: 'workout.post.challengeCard.challenging',
    mouthPath: 'M8 15 L16 15',
  },
  {
    rating: 4,
    labelKey: 'workout.post.challengeCard.tooHard',
    mouthPath: 'M8 16.5 C10 13.5 14 13.5 16 16.5',
  },
];

export function ChallengeFeedbackCard({
  selectedRating = null,
  onSelect,
  saved = false,
  disabled = false,
  className,
}: ChallengeFeedbackCardProps) {
  const { t } = useI18n();

  return (
    <section
      className={className ? `bt-card ${className}` : 'bt-card'}
      data-testid="challenge-feedback-card"
    >
      <h3 className="bt-chart-title">{t('workout.post.challengeCard.title')}</h3>
      <div className="bt-challenge-grid" role="group" aria-label={t('workout.post.challengeCard.title')}>
        {FACE_OPTIONS.map((opt) => {
          const isSelected = selectedRating === opt.rating;
          return (
            <button
              key={opt.rating}
              type="button"
              className="bt-challenge-face"
              data-testid={`challenge-face-${opt.rating}`}
              aria-pressed={isSelected}
              disabled={disabled}
              onClick={() => {
                if (!disabled) {
                  void onSelect(opt.rating);
                }
              }}
            >
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="9.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                <circle cx="9" cy="10" r="1.2" fill="currentColor" />
                <circle cx="15" cy="10" r="1.2" fill="currentColor" />
                <path
                  d={opt.mouthPath}
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
              <span className="bt-challenge-face__label">{t(opt.labelKey)}</span>
            </button>
          );
        })}
      </div>

      {saved ? (
        <div
          className="bt-notice-banner bt-notice-banner--success"
          style={{ marginTop: 10 }}
          data-testid="challenge-feedback-saved"
        >
          {t('workout.post.feedbackSavedNotice')}
        </div>
      ) : null}
    </section>
  );
}
