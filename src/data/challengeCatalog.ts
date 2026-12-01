import { JUTSU_CATALOG, HandSignDiagramKind } from './jutsuCatalog';
import {
  ChallengeDefinition,
  ChallengeJutsuId,
  ChallengeSignStep,
} from '../types/challenge';

/**
 * The only diagrams in the project that map directly to a rule in
 * `classifyHandSigns`. "hand-focus" is positioning guidance (not a sign) and
 * "cross-seal" is an alternative trigger for the same two-finger mapping, so
 * neither is added as an extra required step.
 */
const VERIFIED_SIGN_JUTSU: Partial<Record<HandSignDiagramKind, ChallengeJutsuId>> = {
  'open-palm': 'rasengan',
  'lightning-claw': 'chidori',
  'two-finger-seal': 'shadow-clone',
  'wind-blade-seal': 'rasenshuriken',
};

const ACTIVATION_SUPPORTED: ChallengeJutsuId[] = [
  'rasengan',
  'chidori',
  'shadow-clone',
  'rasenshuriken',
];

const STEP_NOTES: Partial<Record<ChallengeJutsuId, string>> = {
  'shadow-clone':
    'The existing tracker also accepts the two-hand Cross Seal as an alternative to this sign.',
  'rasenshuriken':
    'Keep your pinky and thumb curled; extending four fingers will trigger Rasengan instead.',
};

function verifiedStepsFor(entry: (typeof JUTSU_CATALOG)[number]): ChallengeSignStep[] {
  return entry.steps
    .map((step) => ({
      ...step,
      expectedJutsu: VERIFIED_SIGN_JUTSU[step.diagram],
    }))
    .filter(
      (step): step is ChallengeSignStep & { expectedJutsu: ChallengeJutsuId } =>
        step.expectedJutsu === entry.id
    )
    .map((step, index) => ({
      stepNumber: index + 1,
      title: step.title,
      instruction: step.instruction,
      diagram: step.diagram,
      expectedJutsu: step.expectedJutsu,
      note: STEP_NOTES[step.expectedJutsu],
    }));
}

export const CHALLENGE_CATALOG: ChallengeDefinition[] = JUTSU_CATALOG.map((entry) => {
  const steps = verifiedStepsFor(entry);
  return {
    id: entry.id,
    name: entry.name,
    japaneseName: entry.japaneseName,
    classification: entry.classification,
    description: entry.description,
    image: entry.image,
    accentColor: entry.accentColor,
    steps,
    available: steps.length > 0 && ACTIVATION_SUPPORTED.includes(entry.id),
  };
});

/** Only techniques with a verified sign mapping and a working effect are playable. */
export const PLAYABLE_CHALLENGES: ChallengeDefinition[] = CHALLENGE_CATALOG.filter(
  (challenge) => challenge.available
);

export function getChallengeDefinition(
  id: ChallengeJutsuId
): ChallengeDefinition {
  return PLAYABLE_CHALLENGES.find((challenge) => challenge.id === id) ?? PLAYABLE_CHALLENGES[0];
}
