import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/index.ts';
import type {
  ExerciseTier,
  PendingTierFollowup,
} from '../../persistence/types.ts';
import type { TierEvaluationResult } from '../../personalization/models.ts';
import type { AutoTierSwitchUndoInfo } from '../state/AppStateContext.tsx';

export interface ReviewWorkoutCardProps {
  groupId: number;
  tierEvaluation?: TierEvaluationResult | null;
  autoSwitchInfo?: AutoTierSwitchUndoInfo | null;
  pendingFollowup?: PendingTierFollowup | null;
  onAcceptTierSwitch?: (groupId: number) => void | Promise<void>;
  onKeepTier?: (groupId: number) => void | Promise<void>;
  onUndoTierSwitch?: (groupId: number) => void | Promise<void>;
  onDismissFollowup?: (groupId: number) => void | Promise<void>;
  className?: string;
}

type ReviewResolution = null | 'accepted' | 'kept' | 'reverted' | 'keptNew';

export function ReviewWorkoutCard({
  groupId,
  tierEvaluation,
  autoSwitchInfo,
  pendingFollowup,
  onAcceptTierSwitch,
  onKeepTier,
  onUndoTierSwitch,
  onDismissFollowup,
  className,
}: ReviewWorkoutCardProps) {
  const { t } = useI18n();
  const [resolution, setResolution] = useState<ReviewResolution>(null);

  useEffect(() => {
    setResolution(null);
  }, [
    groupId,
    tierEvaluation?.delta,
    tierEvaluation?.nextTier,
    autoSwitchInfo?.toTier,
    pendingFollowup?.proposedAt,
    pendingFollowup?.accepted,
  ]);

  const tierLabel = (tier: ExerciseTier): string =>
    t(`training.tiers.${tier}`);

  const hasAutoSwitch = Boolean(
    autoSwitchInfo && autoSwitchInfo.groupId === groupId,
  );
  const hasAcceptedFollowup = Boolean(
    pendingFollowup && pendingFollowup.accepted,
  );
  const hasAskEval = Boolean(
    tierEvaluation &&
      tierEvaluation.delta !== 0 &&
      tierEvaluation.requiresConfirmation,
  );
  const hasUnacceptedFollowup = Boolean(
    !hasAskEval && pendingFollowup && !pendingFollowup.accepted,
  );

  if (
    !hasAskEval &&
    !hasAutoSwitch &&
    !hasAcceptedFollowup &&
    !hasUnacceptedFollowup
  ) {
    return null;
  }

  // Mode B: Auto-switch undo OR accepted Followup undo
  if (hasAutoSwitch || hasAcceptedFollowup) {
    const prevTier = hasAutoSwitch
      ? autoSwitchInfo!.fromTier
      : pendingFollowup!.fromTier;
    const nextTier = hasAutoSwitch
      ? autoSwitchInfo!.toTier
      : pendingFollowup!.toTier;

    return (
      <section
        className={
          className ? `bt-card bt-review-card ${className}` : 'bt-card bt-review-card'
        }
        data-testid="review-workout-card"
        data-review-mode="followup"
      >
        {hasAutoSwitch ? (
          <p className="bt-review-card__notice" data-testid="review-auto-notice">
            {t('workout.post.reviewCard.appliedNotice', {
              tier: tierLabel(nextTier),
            })}
          </p>
        ) : null}

        <h3 className="bt-review-card__title">
          {t('workout.post.reviewCard.followupTitle', {
            tier: tierLabel(nextTier),
          })}
        </h3>

        {resolution === 'reverted' ? (
          <div
            className="bt-notice-banner bt-notice-banner--success"
            data-testid="review-resolution-notice"
          >
            {t('workout.post.reviewCard.tierRevertedNotice', {
              tier: tierLabel(prevTier),
            })}
          </div>
        ) : resolution === 'keptNew' ? (
          <div
            className="bt-notice-banner bt-notice-banner--success"
            data-testid="review-resolution-notice"
          >
            {t('workout.post.reviewCard.keptCurrentNotice', {
              tier: tierLabel(nextTier),
            })}
          </div>
        ) : (
          <div className="bt-review-actions">
            <button
              type="button"
              className="bt-btn-secondary"
              data-testid="review-undo-tier-btn"
              onClick={() => {
                setResolution('reverted');
                void onUndoTierSwitch?.(groupId);
              }}
            >
              {t('workout.post.reviewCard.undoBtn', {
                prevTier: tierLabel(prevTier),
              })}
            </button>
            <button
              type="button"
              className="bt-btn-primary"
              data-testid="review-keep-new-tier-btn"
              onClick={() => {
                setResolution('keptNew');
                void onDismissFollowup?.(groupId);
              }}
            >
              {t('workout.post.reviewCard.keepNewBtn')}
            </button>
          </div>
        )}
      </section>
    );
  }

  // Mode A: 'ask' confirmation (or unaccepted pendingFollowup fallback)
  const prevTier: ExerciseTier = hasAskEval
    ? tierEvaluation!.previousTier
    : pendingFollowup!.fromTier;
  const nextTier: ExerciseTier = hasAskEval
    ? tierEvaluation!.nextTier
    : pendingFollowup!.toTier;
  const isUpgrade = hasAskEval
    ? tierEvaluation!.delta > 0
    : nextTier === 'hard' || (nextTier === 'medium' && prevTier === 'easy');

  return (
    <section
      className={
        className ? `bt-card bt-review-card ${className}` : 'bt-card bt-review-card'
      }
      data-testid="review-workout-card"
      data-review-mode="ask"
    >
      <h3 className="bt-review-card__title">
        {isUpgrade
          ? t('workout.post.reviewCard.upgradeTitle', {
              nextTier: tierLabel(nextTier),
            })
          : t('workout.post.reviewCard.downgradeTitle', {
              nextTier: tierLabel(nextTier),
            })}
      </h3>

      {resolution === 'accepted' ? (
        <div
          className="bt-notice-banner bt-notice-banner--success"
          data-testid="review-resolution-notice"
        >
          {t('workout.post.reviewCard.appliedNotice', {
            tier: tierLabel(nextTier),
          })}
        </div>
      ) : resolution === 'kept' ? (
        <div
          className="bt-notice-banner"
          data-testid="review-resolution-notice"
        >
          {t('workout.post.reviewCard.keptCurrentNotice', {
            tier: tierLabel(prevTier),
          })}
        </div>
      ) : (
        <div className="bt-review-actions">
          <button
            type="button"
            className="bt-btn-primary"
            data-testid="review-accept-tier-btn"
            onClick={() => {
              setResolution('accepted');
              void onAcceptTierSwitch?.(groupId);
            }}
          >
            {t('workout.post.reviewCard.acceptBtn')}
          </button>
          <button
            type="button"
            className="bt-btn-secondary"
            data-testid="review-keep-tier-btn"
            onClick={() => {
              setResolution('kept');
              void onKeepTier?.(groupId);
            }}
          >
            {t('workout.post.reviewCard.keepBtn')}
          </button>
        </div>
      )}
    </section>
  );
}
