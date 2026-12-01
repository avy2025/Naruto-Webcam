import type { HandDetectionState, JutsuType } from '../types/jutsu';
import type {
  ChallengeDefinition,
  ChallengeFeedback,
  ChallengeProgress,
} from '../types/challenge';

/** Matches the confidence gate already used by the studio activation path. */
export const CHALLENGE_CONFIDENCE_THRESHOLD = 0.85;

/** Consecutive new camera frames required before a sign is accepted. */
export const CHALLENGE_STABLE_FRAMES = 6;

/** Consecutive wrong-sign frames required before counting one attempt. */
const INCORRECT_STABLE_FRAMES = 4;

export interface ChallengeAdvanceResult {
  state: ChallengeProgress;
  completedNow: boolean;
  signMatchedNow: boolean;
}

export function createChallengeProgress(
  startedAt: number | null = null
): ChallengeProgress {
  return {
    stepIndex: 0,
    feedback: 'waiting-for-hand',
    recognisedSign: 'No hand detected',
    confidence: 0,
    stableFrames: 0,
    attempts: 1,
    startedAt,
    completedAt: null,
    completed: false,
    awaitingRelease: false,
    lastIncorrectLabel: null,
  };
}

/**
 * Pure sequence state machine. It is fed from the existing detection loop and
 * never starts a camera stream, model, or Jutsu effect by itself.
 */
export function advanceChallenge(
  current: ChallengeProgress,
  detection: HandDetectionState | null,
  definition: ChallengeDefinition,
  timestampMs: number
): ChallengeAdvanceResult {
  const idle = (state: ChallengeProgress, completedNow = false): ChallengeAdvanceResult => ({
    state,
    completedNow,
    signMatchedNow: false,
  });

  if (current.completed) return idle(current);
  if (!definition.available || definition.steps.length === 0) return idle(current);

  const step = definition.steps[current.stepIndex];
  if (!step) return idle(current);

  const expected = step.expectedJutsu;

  if (!detection || detection.hands.length === 0) {
    return idle({
      ...current,
      feedback: 'waiting-for-hand',
      recognisedSign: 'No hand detected',
      confidence: 0,
      stableFrames: 0,
      awaitingRelease: false,
      lastIncorrectLabel: null,
    });
  }

  const detected = detection.detectedJutsu;
  const label = detection.signLabel || 'Unlabelled sign';
  const confidence = detection.confidence;
  const startedAt = current.startedAt ?? timestampMs;

  // Neutral / intermediate poses mean the hand is tracked but no seal is formed.
  if (detected === 'none') {
    return idle({
      ...current,
      feedback: 'hand-detected',
      recognisedSign: label,
      confidence,
      stableFrames: 0,
      awaitingRelease: false,
      lastIncorrectLabel: null,
      startedAt,
    });
  }

  // Low-confidence samples are never counted towards a step.
  if (confidence < CHALLENGE_CONFIDENCE_THRESHOLD) {
    return idle({
      ...current,
      feedback: 'sign-not-clear',
      recognisedSign: label,
      confidence,
      stableFrames: 0,
      awaitingRelease: false,
      lastIncorrectLabel: null,
      startedAt,
    });
  }

  // A sign held after advancing must be released (or changed) before it can
  // validate another step. This prevents one noisy run from skipping steps.
  if (current.awaitingRelease) {
    if (detected === expected) {
      return idle({
        ...current,
        feedback: 'correct-sign',
        recognisedSign: label,
        confidence,
        stableFrames: 0,
        startedAt,
      });
    }
    current = { ...current, awaitingRelease: false, stableFrames: 0 };
  }

  if (detected === expected) {
    const stableFrames = current.stableFrames + 1;
    if (stableFrames < CHALLENGE_STABLE_FRAMES) {
      return idle({
        ...current,
        feedback: 'recognising',
        recognisedSign: label,
        confidence,
        stableFrames,
        awaitingRelease: false,
        lastIncorrectLabel: null,
        startedAt,
      });
    }

    const isLastStep = current.stepIndex === definition.steps.length - 1;
    const next: ChallengeProgress = {
      ...current,
      stepIndex: isLastStep ? current.stepIndex : current.stepIndex + 1,
      feedback: isLastStep ? 'sequence-completed' : 'correct-sign',
      recognisedSign: label,
      confidence,
      stableFrames: 0,
      awaitingRelease: !isLastStep,
      lastIncorrectLabel: null,
      completed: isLastStep,
      completedAt: isLastStep ? timestampMs : null,
      startedAt,
    };
    return {
      state: next,
      completedNow: isLastStep,
      signMatchedNow: true,
    };
  }

  const isSameIncorrectSign = current.lastIncorrectLabel === label;
  const stableFrames = isSameIncorrectSign ? current.stableFrames + 1 : 1;
  const attempts =
    stableFrames === INCORRECT_STABLE_FRAMES
      ? current.attempts + 1
      : current.attempts;

  const feedback: ChallengeFeedback = 'incorrect-sign';
  return idle({
    ...current,
    feedback,
    recognisedSign: label,
    confidence,
    stableFrames,
    attempts,
    awaitingRelease: false,
    lastIncorrectLabel: label,
    startedAt,
  });
}

/** Prevents a 60fps render loop from re-rendering React for every tiny change. */
export function shouldPublishChallengeProgress(
  previous: ChallengeProgress,
  next: ChallengeProgress
): boolean {
  return (
    previous.stepIndex !== next.stepIndex ||
    previous.feedback !== next.feedback ||
    previous.stableFrames !== next.stableFrames ||
    previous.attempts !== next.attempts ||
    previous.completed !== next.completed ||
    previous.recognisedSign !== next.recognisedSign ||
    Math.round(previous.confidence * 10) !== Math.round(next.confidence * 10)
  );
}

export function completedSequenceLabels(definition: ChallengeDefinition): string[] {
  return definition.steps.map((step) => step.title);
}

export function isChallengeJutsu(jutsu: JutsuType): jutsu is ChallengeDefinition['id'] {
  return jutsu !== 'none';
}
