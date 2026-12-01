import type { CameraFilterId, CameraFilterOption } from '../types/jutsu';

export const CAMERA_FILTERS: CameraFilterOption[] = [
  {
    id: 'normal',
    name: 'Normal',
    badge: 'NOR',
    color: '#E4E4E7',
  },
  {
    id: 'sharingan',
    name: 'Sharingan',
    badge: '写輪',
    color: '#EF4444',
  },
  {
    id: 'byakugan',
    name: 'Byakugan',
    badge: '白眼',
    color: '#A5B4FC',
  },
  {
    id: 'sage-mode',
    name: 'Sage Mode',
    badge: '仙人',
    color: '#F59E0B',
  },
  {
    id: 'chakra-vision',
    name: 'Chakra',
    badge: 'チャクラ',
    color: '#38BDF8',
  },
  {
    id: 'naruto-aura',
    name: 'Kurama',
    badge: '九尾',
    color: '#F97316',
  },
];

/**
 * Applies purely visual, non-destructive camera filter shaders/overlays onto the given 2D canvas context.
 * This changes ONLY the visual aesthetic of the camera feed and does NOT activate any Jutsu.
 */
export function applyCameraFilter(
  ctx: CanvasRenderingContext2D,
  filterId: CameraFilterId,
  width: number,
  height: number,
  timeSec: number
) {
  if (filterId === 'normal') return;

  ctx.save();

  if (filterId === 'sharingan') {
    // Crimson blood-red vignette + high contrast chromatic atmosphere
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      width * 0.28,
      width * 0.5,
      height * 0.5,
      width * 0.72
    );
    grad.addColorStop(0, 'rgba(239, 68, 68, 0.05)');
    grad.addColorStop(0.55, 'rgba(185, 28, 28, 0.32)');
    grad.addColorStop(1, 'rgba(69, 10, 10, 0.85)');

    ctx.fillStyle = grad;
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillRect(0, 0, width, height);

    // Subtle pulsing Sharingan red eye-flash ambient wash
    const pulse = Math.sin(timeSec * 2.8) * 0.05 + 0.12;
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
    ctx.fillRect(0, 0, width, height);
  } else if (filterId === 'byakugan') {
    // Vein-tinted high-key ethereal lavender wash + inverted soft contrast
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      width * 0.2,
      width * 0.5,
      height * 0.5,
      width * 0.75
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
    grad.addColorStop(0.6, 'rgba(199, 210, 254, 0.28)');
    grad.addColorStop(1, 'rgba(99, 102, 241, 0.45)');

    ctx.fillStyle = grad;
    ctx.globalCompositeOperation = 'color-dodge';
    ctx.fillRect(0, 0, width, height);

    // Ethereal silver-white edge glow
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = 'rgba(245, 247, 255, 0.12)';
    ctx.fillRect(0, 0, width, height);
  } else if (filterId === 'sage-mode') {
    // Warm toad sage golden-amber tones + reddish-orange eye shadow grading
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      width * 0.25,
      width * 0.5,
      height * 0.5,
      width * 0.72
    );
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.1)');
    grad.addColorStop(0.65, 'rgba(245, 158, 11, 0.25)');
    grad.addColorStop(1, 'rgba(180, 83, 9, 0.55)');

    ctx.fillStyle = grad;
    ctx.globalCompositeOperation = 'color-burn';
    ctx.fillRect(0, 0, width, height);

    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = 'rgba(251, 146, 60, 0.14)';
    ctx.fillRect(0, 0, width, height);
  } else if (filterId === 'chakra-vision') {
    // Deep twilight blue ambient + electric cyan spectral heat map
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      width * 0.2,
      width * 0.5,
      height * 0.5,
      width * 0.8
    );
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.15)');
    grad.addColorStop(0.5, 'rgba(14, 165, 233, 0.32)');
    grad.addColorStop(1, 'rgba(3, 105, 161, 0.7)');

    ctx.fillStyle = grad;
    ctx.globalCompositeOperation = 'screen';
    ctx.fillRect(0, 0, width, height);

    // Cyan scanning waves
    const scanY = ((timeSec * 80) % height);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.fillRect(0, scanY, width, 12);
  } else if (filterId === 'naruto-aura') {
    // Fiery nine-tails cloak vermilion glow + rising heat waves
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      width * 0.3,
      width * 0.5,
      height * 0.5,
      width * 0.8
    );
    grad.addColorStop(0, 'rgba(254, 215, 170, 0.1)');
    grad.addColorStop(0.5, 'rgba(249, 115, 22, 0.35)');
    grad.addColorStop(1, 'rgba(194, 65, 12, 0.78)');

    ctx.fillStyle = grad;
    ctx.globalCompositeOperation = 'color-dodge';
    ctx.fillRect(0, 0, width, height);

    // Pulsing demonic fox fire ambient
    const pulse = Math.sin(timeSec * 4.5) * 0.06 + 0.15;
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = `rgba(234, 88, 12, ${pulse})`;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}
