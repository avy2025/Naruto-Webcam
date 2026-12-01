/**
 * Standalone assertions for SHINOBI TRAINING CHALLENGE validation.
 * Run with: node --experimental-strip-types src/challengeValidator.test.ts
 *
 * These tests exercise the existing classifier plus the new sequence engine.
 * The two-step definition below is a synthetic fixture for the state machine;
 * it is not presented as a playable Jutsu mapping in the UI.
 */
import { classifyHandSigns } from './utils/handSignClassifier.ts';
import {
  advanceChallenge,
  CHALLENGE_CONFIDENCE_THRESHOLD,
  CHALLENGE_STABLE_FRAMES,
  createChallengeProgress,
} from './utils/challengeValidator.ts';
import type { ChallengeDefinition } from './types/challenge.ts';
import type { HandDetectionState, NormalizedPoint } from './types/jutsu.ts';

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(`TEST FAILED: ${message}`);
}

console.log('🧪 Starting Shinobi Training Challenge validation tests...\n');

function detection(
  jutsu: HandDetectionState['detectedJutsu'],
  label: string,
  confidence = 0.95,
  hands: NormalizedPoint[][] = [[{ x: 0.5, y: 0.5 }]]
): HandDetectionState {
  return { hands, detectedJutsu: jutsu, signLabel: label, confidence, anchor: null };
}

const rasenganStep = {
  stepNumber: 1,
  title: 'Open Palm Seal',
  instruction: 'Extend all four main fingers.',
  diagram: 'open-palm' as const,
  expectedJutsu: 'rasengan' as const,
};

const chidoriStep = {
  stepNumber: 2,
  title: 'Lightning Claw / Fist',
  instruction: 'Curl the fingers into a fist.',
  diagram: 'lightning-claw' as const,
  expectedJutsu: 'chidori' as const,
};

const singleStep: ChallengeDefinition = {
  id: 'rasengan',
  name: 'RASENGAN',
  japaneseName: '螺旋丸',
  classification: 'Test fixture',
  description: '',
  image: '',
  accentColor: '#38BDF8',
  steps: [rasenganStep],
  available: true,
};

const twoSteps: ChallengeDefinition = {
  ...singleStep,
  steps: [rasenganStep, chidoriStep],
};

function applyFrames(
  start: ReturnType<typeof createChallengeProgress>,
  definition: ChallengeDefinition,
  sample: HandDetectionState,
  frames: number,
  from = 1000
) {
  let state = start;
  let completedNow = false;
  for (let i = 0; i < frames; i += 1) {
    const result = advanceChallenge(state, sample, definition, from + i * 33);
    state = result.state;
    completedNow = result.completedNow || completedNow;
  }
  return { state, completedNow };
}

// 1. Camera-ready / no-hand state cannot activate a Jutsu.
{
  const result = advanceChallenge(
    createChallengeProgress(1000),
    detection('none', 'No hand detected', 0, []),
    singleStep,
    1000
  );
  assert(!result.completedNow, 'Camera readiness must not complete a challenge');
  assert(result.state.feedback === 'waiting-for-hand', 'No hand must report WAITING FOR HAND');
  console.log('✅ Test 1: No hand / camera-ready state never activates a Jutsu');
}

// 2. A single noisy frame never advances or completes the sequence.
{
  const result = advanceChallenge(
    createChallengeProgress(1000),
    detection('rasengan', 'Open Palm (Rasengan)'),
    singleStep,
    1000
  );
  assert(result.state.stepIndex === 0, 'One frame must not advance a step');
  assert(!result.completedNow, 'One frame must not complete the challenge');
  assert(result.state.feedback === 'recognising', 'A held sign must first be RECOGNISING');
  console.log('✅ Test 2: Single recognition frame does not advance');
}

// 3. Consecutive stable frames complete exactly once.
{
  const before = applyFrames(
    createChallengeProgress(1000),
    singleStep,
    detection('rasengan', 'Open Palm (Rasengan)'),
    CHALLENGE_STABLE_FRAMES - 1
  );
  assert(!before.completedNow, 'Fewer than stability threshold frames must not complete');
  const final = advanceChallenge(
    before.state,
    detection('rasengan', 'Open Palm (Rasengan)'),
    singleStep,
    1000 + CHALLENGE_STABLE_FRAMES * 33
  );
  assert(final.completedNow, 'Threshold number of stable frames must complete');
  assert(final.state.completed, 'Completed state must be recorded');
  const after = advanceChallenge(
    final.state,
    detection('rasengan', 'Open Palm (Rasengan)'),
    singleStep,
    2000
  );
  assert(!after.completedNow, 'Completion must not fire twice');
  console.log('✅ Test 3: Stable valid sequence completes once');
}

// 4. Incorrect signs never advance the sequence and are counted once per stable run.
{
  const result = applyFrames(
    createChallengeProgress(1000),
    singleStep,
    detection('chidori', 'Lightning Claw / Fist (Chidori)'),
    20
  );
  assert(result.state.stepIndex === 0, 'Incorrect sign must not advance');
  assert(!result.completedNow, 'Incorrect sign must not complete');
  assert(result.state.feedback === 'incorrect-sign', 'Incorrect sign must report INCORRECT SIGN');
  assert(result.state.attempts === 2, 'A 20-frame wrong sign must count as one attempt');
  console.log('✅ Test 4: Incorrect sign does not advance and is counted once');
}

// 5. Low-confidence signs never advance.
{
  const low = detection(
    'rasengan',
    'Open Palm (Rasengan)',
    CHALLENGE_CONFIDENCE_THRESHOLD - 0.01
  );
  const result = applyFrames(createChallengeProgress(1000), singleStep, low, 20);
  assert(result.state.stepIndex === 0, 'Low confidence must not advance');
  assert(result.state.feedback === 'sign-not-clear', 'Low confidence must report SIGN NOT CLEAR');
  assert(!result.completedNow, 'Low confidence must not activate');
  console.log('✅ Test 5: Low-confidence sign does not advance');
}

// 6. Held sign cannot skip a second step; incomplete sequences do not activate.
{
  const first = applyFrames(
    createChallengeProgress(1000),
    twoSteps,
    detection('rasengan', 'Open Palm (Rasengan)'),
    CHALLENGE_STABLE_FRAMES
  );
  assert(first.state.stepIndex === 1, 'First valid sign must advance exactly one step');
  assert(!first.completedNow, 'First sign alone must not complete a two-step sequence');

  const held = applyFrames(
    first.state,
    twoSteps,
    detection('rasengan', 'Open Palm (Rasengan)'),
    20,
    1200
  );
  assert(held.state.stepIndex === 1, 'Held sign must not validate the next step');
  assert(!held.completedNow, 'Held sign must not complete the challenge');

  const released = advanceChallenge(
    held.state,
    detection('none', 'Hand Centered · Awaiting Seal', 0.72),
    twoSteps,
    1600
  );
  const completed = applyFrames(
    released.state,
    twoSteps,
    detection('chidori', 'Lightning Claw / Fist (Chidori)'),
    CHALLENGE_STABLE_FRAMES,
    1700
  );
  assert(completed.completedNow, 'Second distinct sign must complete the sequence');
  console.log('✅ Test 6: Held signs cannot skip steps; incomplete sequences stay inactive');
}

// 7. Tracking interruptions reset the stability streak.
{
  const partial = applyFrames(
    createChallengeProgress(1000),
    singleStep,
    detection('rasengan', 'Open Palm (Rasengan)'),
    CHALLENGE_STABLE_FRAMES - 2
  );
  const missing = advanceChallenge(
    partial.state,
    detection('none', 'No hand detected', 0, []),
    singleStep,
    1200
  );
  assert(missing.state.stableFrames === 0, 'Missing hand must reset stability');
  const again = applyFrames(
    missing.state,
    singleStep,
    detection('rasengan', 'Open Palm (Rasengan)'),
    CHALLENGE_STABLE_FRAMES - 2,
    1300
  );
  assert(!again.completedNow, 'Interrupted detection must not complete early');
  console.log('✅ Test 7: Missing hand resets validation streak');
}

// 8. Restart clears progress and activation eligibility.
{
  const completed = applyFrames(
    createChallengeProgress(1000),
    singleStep,
    detection('rasengan', 'Open Palm (Rasengan)'),
    CHALLENGE_STABLE_FRAMES
  ).state;
  const restarted = createChallengeProgress(Date.now());
  assert(completed.completed && !restarted.completed, 'Restart must clear completion');
  assert(restarted.stepIndex === 0, 'Restart must reset step index');
  assert(restarted.attempts === 1, 'Restart must reset attempts');
  console.log('✅ Test 8: Restart resets challenge progress');
}

// 9. Playable mappings still match the existing classifier rules.
function createMockHand(extended: {
  thumb: boolean;
  index: boolean;
  middle: boolean;
  ring: boolean;
  pinky: boolean;
}): NormalizedPoint[] {
  const lm: NormalizedPoint[] = Array.from({ length: 21 }, (_, i) => ({
    x: 0.5 + (i % 4) * 0.02,
    y: 0.8 - Math.floor(i / 4) * 0.05,
  }));
  lm[0] = { x: 0.5, y: 0.8 };
  lm[5] = { x: 0.45, y: 0.65 };
  lm[9] = { x: 0.5, y: 0.63 };
  lm[13] = { x: 0.55, y: 0.65 };
  lm[17] = { x: 0.6, y: 0.68 };
  const setup = (tip: number, pip: number, mcp: number, isExtended: boolean) => {
    const base = lm[mcp];
    lm[pip] = { x: base.x, y: base.y - (isExtended ? 0.1 : 0.05) };
    lm[tip] = { x: base.x, y: base.y - (isExtended ? 0.22 : 0.02) };
  };
  setup(8, 6, 5, extended.index);
  setup(12, 10, 9, extended.middle);
  setup(16, 14, 13, extended.ring);
  setup(20, 18, 17, extended.pinky);
  lm[3] = { x: 0.38, y: 0.72 };
  lm[4] = extended.thumb ? { x: 0.3, y: 0.68 } : { x: 0.45, y: 0.72 };
  return lm;
}

{
  const openPalm = classifyHandSigns(
    [createMockHand({ thumb: true, index: true, middle: true, ring: true, pinky: true })],
    true
  );
  const fist = classifyHandSigns(
    [createMockHand({ thumb: false, index: false, middle: false, ring: false, pinky: false })],
    true
  );
  const twoFinger = classifyHandSigns(
    [createMockHand({ thumb: false, index: true, middle: true, ring: false, pinky: false })],
    true
  );
  assert(openPalm.jutsu === rasenganStep.expectedJutsu, 'Rasengan mapping must match classifier');
  assert(fist.jutsu === chidoriStep.expectedJutsu, 'Chidori mapping must match classifier');
  assert(twoFinger.jutsu === 'shadow-clone', 'Shadow Clone mapping must match classifier');
  assert(
    openPalm.confidence >= CHALLENGE_CONFIDENCE_THRESHOLD &&
      fist.confidence >= CHALLENGE_CONFIDENCE_THRESHOLD &&
      twoFinger.confidence >= CHALLENGE_CONFIDENCE_THRESHOLD,
    'Verified mappings must clear the challenge confidence threshold'
  );
  console.log('✅ Test 9: Challenge mappings match existing classifier rules');
}

// 10. Time taken is only derived from an actual completed sequence.
{
  const result = applyFrames(
    createChallengeProgress(1000),
    singleStep,
    detection('rasengan', 'Open Palm (Rasengan)'),
    CHALLENGE_STABLE_FRAMES
  );
  assert(
    result.state.completedAt !== null &&
      result.state.startedAt !== null &&
      result.state.completedAt >= result.state.startedAt,
    'Completion time must come from the validation window'
  );
  console.log('✅ Test 10: Completion time is derived from validated frames');
}

// 11. Rasenshuriken maps to a distinct classifier gesture and can complete a single-step challenge.
{
  const windBlade = classifyHandSigns(
    [createMockHand({ thumb: false, index: true, middle: true, ring: true, pinky: false })],
    true
  );
  assert(windBlade.jutsu === 'rasenshuriken', 'Wind blade seal must classify as rasenshuriken');
  assert(windBlade.confidence >= CHALLENGE_CONFIDENCE_THRESHOLD, 'Wind blade seal must clear challenge confidence threshold');

  const rasenshurikenDef: ChallengeDefinition = {
    id: 'rasenshuriken',
    name: 'RASENSHURIKEN',
    japaneseName: '風遁・螺旋手裏剣',
    classification: 'Test fixture',
    description: '',
    image: '',
    accentColor: '#22D3EE',
    steps: [
      {
        stepNumber: 1,
        title: 'Wind Blade Seal',
        instruction: 'Three fingers up, thumb and pinky curled.',
        diagram: 'wind-blade-seal',
        expectedJutsu: 'rasenshuriken',
      },
    ],
    available: true,
  };

  const completed = applyFrames(
    createChallengeProgress(1000),
    rasenshurikenDef,
    detection('rasenshuriken', 'Wind Blade Seal (Rasenshuriken)'),
    CHALLENGE_STABLE_FRAMES
  );
  assert(completed.completedNow, 'Stable Rasenshuriken sign must complete challenge');
  console.log('✅ Test 11: Rasenshuriken gesture is mapped and completes challenge validation');
}

console.log('\n🎉 ALL 11 SHINOBI TRAINING CHALLENGE TESTS PASSED!\n');
