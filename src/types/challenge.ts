import type { HandSignDiagramKind } from '../data/jutsuCatalog';
import type { JutsuType } from './jutsu';

export type ChallengeJutsuId = Exclude<JutsuType, 'none'>;

export type ChallengePhase = 'studio' | 'select' | 'learn' | 'live' | 'complete';

export type ChallengeFeedback =
  | 'waiting-for-hand'
  | 'hand-detected'
  | 'recognising'
  | 'correct-sign'
  | 'incorrect-sign'
  | 'sign-not-clear'
  | 'sequence-completed';

/**
 * A single validated step in a challenge. Only steps with a matching rule in
 * `classifyHandSigns` are included in the playable catalog.
 */
export interface ChallengeSignStep {
  stepNumber: number;
  title: string;
  instruction: string;
  diagram: HandSignDiagramKind;
  expectedJutsu: ChallengeJutsuId;
  note?: string;
}

export interface ChallengeDefinition {
  id: ChallengeJutsuId;
  name: string;
  japaneseName: string;
  classification: string;
  description: string;
  image: string;
  accentColor: string;
  steps: ChallengeSignStep[];
  available: boolean;
}

export interface ChallengeProgress {
  /** Index of the sign currently being validated. */
  stepIndex: number;
  feedback: ChallengeFeedback;
  recognisedSign: string;
  confidence: number;
  /** Consecutive frames matching the expected sign. */
  stableFrames: number;
  /** Stable incorrect-sign presentations evaluated so far. */
  attempts: number;
  startedAt: number | null;
  completedAt: number | null;
  completed: boolean;
  /** Blocks a held sign from validating the following step. */
  awaitingRelease: boolean;
  lastIncorrectLabel: string | null;
}
