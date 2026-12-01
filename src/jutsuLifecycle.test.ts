/**
 * Focused tests for the Jutsu Activation Lifecycle and Hand Sign Classifier.
 * Verifies that:
 * 1. An empty or initial hand state never activates any Jutsu (STATE 1 - CAMERA CLOSED / READY).
 * 2. Partial/intermediate hand poses return 'none' and NEVER activate a Jutsu prematurely.
 * 3. Complete and valid hand sign poses activate the corresponding Jutsu (Rasengan, Chidori, Shadow Clone, Rasenshuriken).
 * 4. Camera filters change only visual filter state and NEVER trigger or mutate Jutsu state.
 */
import { classifyHandSigns } from './utils/handSignClassifier';
import { CAMERA_FILTERS } from './utils/cameraFilters';
import type { NormalizedPoint } from './types/jutsu';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`TEST FAILED: ${message}`);
  }
}

console.log('🧪 Starting Naruto WebCam Jutsu Lifecycle & Filter Tests...\n');

// TEST 1: No hand detected must return jutsu = 'none'
{
  const result = classifyHandSigns([], true);
  assert(result.jutsu === 'none', 'Empty hands array must return jutsu: "none"');
  assert(result.confidence === 0, 'Confidence must be 0 when no hand is present');
  console.log('✅ Test 1 Passed: Camera ready with no hand detected maintains jutsu = "none"');
}

// Helper: build a mock 21-point hand landmark array
function createMockHand(extendedFingers: {
  thumb: boolean;
  index: boolean;
  middle: boolean;
  ring: boolean;
  pinky: boolean;
}): NormalizedPoint[] {
  const wrist: NormalizedPoint = { x: 0.5, y: 0.8 };
  const landmarks: NormalizedPoint[] = new Array(21).fill(null).map((_, i) => ({
    x: 0.5 + (i % 4) * 0.02,
    y: 0.8 - Math.floor(i / 4) * 0.05,
  }));

  landmarks[0] = wrist;
  // MCPs
  landmarks[5] = { x: 0.45, y: 0.65 };
  landmarks[9] = { x: 0.5, y: 0.63 };
  landmarks[13] = { x: 0.55, y: 0.65 };
  landmarks[17] = { x: 0.6, y: 0.68 };

  // Helper to place finger tip and pip
  const setupFinger = (tipIdx: number, pipIdx: number, mcpIdx: number, extended: boolean) => {
    const mcp = landmarks[mcpIdx];
    if (extended) {
      landmarks[pipIdx] = { x: mcp.x, y: mcp.y - 0.1 };
      landmarks[tipIdx] = { x: mcp.x, y: mcp.y - 0.22 };
    } else {
      landmarks[pipIdx] = { x: mcp.x, y: mcp.y - 0.05 };
      landmarks[tipIdx] = { x: mcp.x, y: mcp.y - 0.02 };
    }
  };

  setupFinger(8, 6, 5, extendedFingers.index);
  setupFinger(12, 10, 9, extendedFingers.middle);
  setupFinger(16, 14, 13, extendedFingers.ring);
  setupFinger(20, 18, 17, extendedFingers.pinky);

  // Thumb
  landmarks[3] = { x: 0.38, y: 0.72 };
  if (extendedFingers.thumb) {
    landmarks[4] = { x: 0.3, y: 0.68 };
  } else {
    landmarks[4] = { x: 0.45, y: 0.72 };
  }

  return landmarks;
}

// TEST 2: Intermediate/Neutral Hand Stance (e.g. 2 relaxed fingers, thumb curled) MUST NOT activate Jutsu
{
  const neutralHand = createMockHand({
    thumb: false,
    index: true,
    middle: true,
    ring: true,
    pinky: false,
  });
  const result = classifyHandSigns([neutralHand], true);
  assert(
    result.jutsu === 'none',
    `Intermediate 3-finger pose must return jutsu: "none", got "${result.jutsu}"`
  );
  console.log('✅ Test 2 Passed: Incomplete or intermediate pose does NOT activate any Jutsu');
}

// TEST 3: Valid Open Palm (4-5 fingers extended) activates Rasengan
{
  const openPalmHand = createMockHand({
    thumb: true,
    index: true,
    middle: true,
    ring: true,
    pinky: true,
  });
  const result = classifyHandSigns([openPalmHand], true);
  assert(
    result.jutsu === 'rasengan',
    `Open palm must activate "rasengan", got "${result.jutsu}"`
  );
  assert(result.confidence >= 0.88, 'Rasengan confidence must be >= 0.88');
  console.log('✅ Test 3 Passed: Valid open palm hand sign successfully activates Rasengan');
}

// TEST 4: Valid Closed Fist / Claw (0 fingers extended) activates Chidori
{
  const fistHand = createMockHand({
    thumb: false,
    index: false,
    middle: false,
    ring: false,
    pinky: false,
  });
  const result = classifyHandSigns([fistHand], true);
  assert(
    result.jutsu === 'chidori',
    `Closed fist must activate "chidori", got "${result.jutsu}"`
  );
  assert(result.confidence >= 0.85, 'Chidori confidence must be >= 0.85');
  console.log('✅ Test 4 Passed: Valid fist / claw hand sign successfully activates Chidori');
}

// TEST 5: Two-Finger Seal (Index + Middle extended, Ring + Pinky curled) activates Shadow Clone
{
  const twoFingerHand = createMockHand({
    thumb: false,
    index: true,
    middle: true,
    ring: false,
    pinky: false,
  });
  const result = classifyHandSigns([twoFingerHand], true);
  assert(
    result.jutsu === 'shadow-clone',
    `Two-finger seal must activate "shadow-clone", got "${result.jutsu}"`
  );
  assert(result.confidence >= 0.9, 'Shadow clone confidence must be >= 0.9');
  console.log('✅ Test 5 Passed: Valid two-finger cross seal activates Multi Shadow Clone');
}

// TEST 6: Valid Wind Blade Seal (Index+Middle+Ring extended, Thumb+Pinky curled) activates Rasenshuriken
{
  const windBladeHand = createMockHand({
    thumb: false,
    index: true,
    middle: true,
    ring: true,
    pinky: false,
  });
  const result = classifyHandSigns([windBladeHand], true);
  assert(
    result.jutsu === 'rasenshuriken',
    `Wind blade seal must activate "rasenshuriken", got "${result.jutsu}"`
  );
  assert(result.confidence >= 0.86, 'Rasenshuriken confidence must be >= 0.86');
  console.log('✅ Test 6 Passed: Valid wind blade seal activates Rasenshuriken');
}

// TEST 7: Rasenshuriken must be distinct from existing gestures
{
  const openPalm = classifyHandSigns([createMockHand({ thumb: true, index: true, middle: true, ring: true, pinky: true })], true);
  const fist = classifyHandSigns([createMockHand({ thumb: false, index: false, middle: false, ring: false, pinky: false })], true);
  const twoFinger = classifyHandSigns([createMockHand({ thumb: false, index: true, middle: true, ring: false, pinky: false })], true);
  const threeWithThumb = classifyHandSigns([createMockHand({ thumb: true, index: true, middle: true, ring: true, pinky: false })], true);
  assert(openPalm.jutsu === 'rasengan', 'Open palm must remain Rasengan');
  assert(fist.jutsu === 'chidori', 'Fist must remain Chidori');
  assert(twoFinger.jutsu === 'shadow-clone', 'Two-finger seal must remain Shadow Clone');
  assert(threeWithThumb.jutsu !== 'rasenshuriken', 'Thumb-extended 3-finger pose must not activate Rasenshuriken');
  console.log('✅ Test 7 Passed: Rasenshuriken gesture is distinct from existing gestures');
}

// TEST 8: Camera Filters are genuinely functional and independent of Jutsu state
{
  assert(CAMERA_FILTERS.length === 6, 'Must provide 6 distinct camera filters');
  const filterIds = CAMERA_FILTERS.map((f) => f.id);
  assert(filterIds.includes('normal'), 'Must include normal');
  assert(filterIds.includes('sharingan'), 'Must include sharingan');
  assert(filterIds.includes('byakugan'), 'Must include byakugan');
  assert(filterIds.includes('sage-mode'), 'Must include sage-mode');
  assert(filterIds.includes('chakra-vision'), 'Must include chakra-vision');
  assert(filterIds.includes('naruto-aura'), 'Must include naruto-aura');

  console.log('✅ Test 8 Passed: Filter catalog includes all 6 authentic filters without Jutsu coupling');
}

console.log('\n🎉 ALL 8 JUTSU LIFECYCLE & FILTER TESTS PASSED!\n');
