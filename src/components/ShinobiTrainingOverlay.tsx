import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  Circle,
  Download,
  Eye,
  RefreshCw,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CapturedMediaItem,
  HandDetectionState,
  JutsuType,
  NormalizedPoint,
  StudioSettings,
} from '../types/jutsu';
import { TrackerStatus, useHandTracker } from '../hooks/useHandTracker';
import { JUTSU_CATALOG } from '../data/jutsuCatalog';
import {
  getChallengeDefinition,
  PLAYABLE_CHALLENGES,
} from '../data/challengeCatalog';
import {
  ChallengeDefinition,
  ChallengeJutsuId,
  ChallengePhase,
  ChallengeProgress,
} from '../types/challenge';
import {
  advanceChallenge,
  createChallengeProgress,
  shouldPublishChallengeProgress,
} from '../utils/challengeValidator';
import { ShinobiChallenge } from './ShinobiChallenge';
import { KonohaLeafSymbol } from './HandSignDiagram';
import {
  createInitialRenderState,
  drawDemoScene,
  drawHandLandmarks,
  renderChidori,
  renderRasengan,
  renderRasenshuriken,
  renderShadowCloneLayer,
  renderSmokePuffs,
  spawnShadowCloneSmoke,
  updateAndDrawParticles,
} from '../utils/jutsuRenderer';
import { CAMERA_FILTERS, applyCameraFilter } from '../utils/cameraFilters';
import { soundEngine } from '../utils/soundEffects';

interface ShinobiTrainingOverlayProps {
  visible: boolean;
  cameraActive: boolean;
  onCameraActiveChange: (active: boolean) => void;
  activeJutsu: JutsuType;
  onSelectJutsu: (jutsu: JutsuType) => void;
  detectionInfo: HandDetectionState;
  onDetectionUpdate: (info: HandDetectionState) => void;
  trackerStatus: TrackerStatus;
  onTrackerStatusChange: (status: TrackerStatus) => void;
  settings: StudioSettings;
  onUpdateSettings: (patch: Partial<StudioSettings>) => void;
  gallery: CapturedMediaItem[];
  onCaptureMedia: (item: CapturedMediaItem) => void;
  onDeleteMedia: (id: string) => void;
  onReturnToVillage: () => void;
  onChallengeActiveChange: (active: boolean) => void;
}

const CANVAS_W = 1280;
const CANVAS_H = 720;

export function ShinobiTrainingOverlay({
  visible,
  cameraActive,
  onCameraActiveChange,
  activeJutsu,
  onSelectJutsu,
  detectionInfo,
  onDetectionUpdate,
  trackerStatus,
  onTrackerStatusChange,
  settings,
  onUpdateSettings,
  gallery,
  onCaptureMedia,
  onDeleteMedia,
  onReturnToVillage,
  onChallengeActiveChange,
}: ShinobiTrainingOverlayProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const demoBufferRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const renderStateRef = useRef(createInitialRenderState());
  const demoAnchorRef = useRef<NormalizedPoint>({ x: 0.5, y: 0.56 });
  const isDraggingRef = useRef(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStartRef = useRef<number>(0);

  const [permissionState, setPermissionState] = useState<
    'idle' | 'requesting' | 'granted' | 'denied'
  >('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [useDemoPractice, setUseDemoPractice] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [flashActive, setFlashActive] = useState(false);
  const [showGalleryDrawer, setShowGalleryDrawer] = useState(false);

  // Target Jutsu being trained for (Rasengan, Chidori, or Shadow Clone)
  const [targetJutsuId, setTargetJutsuId] = useState<Exclude<JutsuType, 'none'>>('rasengan');

  // SHINOBI TRAINING CHALLENGE — selection / preparation / live / completion.
  // The challenge is driven by the existing detection loop and never owns a
  // camera stream, MediaPipe instance, or Jutsu effect of its own.
  const [challengePhase, setChallengePhase] = useState<ChallengePhase>('studio');
  const [challengeJutsuId, setChallengeJutsuId] =
    useState<ChallengeJutsuId>('rasengan');
  const [challengeProgress, setChallengeProgress] =
    useState<ChallengeProgress>(() => createChallengeProgress());
  const challengePhaseRef = useRef<ChallengePhase>('studio');
  const challengeProgressRef = useRef<ChallengeProgress>(challengeProgress);
  const challengeDefinitionRef = useRef<ChallengeDefinition>(
    getChallengeDefinition(challengeJutsuId)
  );
  const challengeCompletionRef = useRef(false);
  const restoreAutoDetectRef = useRef<boolean | null>(null);

  // Multi-frame stability counter for the existing studio activation path
  const stableSignStreakRef = useRef<{ jutsu: JutsuType; count: number }>({
    jutsu: 'none',
    count: 0,
  });

  // Effect expiration timer ref (so Jutsu stays active for a natural duration, then resets)
  const jutsuExpirationTimerRef = useRef<number | null>(null);

  const { status: currentTrackerStatus, detectFrame } = useHandTracker(
    cameraActive && settings.autoDetect,
    settings.mirrorFeed
  );

  useEffect(() => {
    onTrackerStatusChange(currentTrackerStatus);
  }, [currentTrackerStatus, onTrackerStatusChange]);

  // Lock background scroll while training overlay is visible
  useEffect(() => {
    if (!visible) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [visible]);

  // Single webcam stream lifecycle — reuses existing stream, never spawns duplicates
  useEffect(() => {
    let cancelled = false;

    const stopExistingStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    if (!cameraActive) {
      stopExistingStream();
      setPermissionState((prev) => (prev === 'denied' ? 'denied' : 'idle'));
      // Reset active Jutsu when camera closes
      onSelectJutsu('none');
      return;
    }

    if (streamRef.current && streamRef.current.active) {
      setPermissionState('granted');
      if (videoRef.current && !videoRef.current.srcObject) {
        videoRef.current.srcObject = streamRef.current;
        videoRef.current.play().catch(() => {});
      }
      return;
    }

    async function initCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Webcam API is unavailable in this environment.');
        setPermissionState('denied');
        onCameraActiveChange(false);
        return;
      }

      setPermissionState('requesting');
      setCameraError(null);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: 'user',
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play().catch(() => {});
          };
        }
        setPermissionState('granted');
        // Ensure when camera becomes ready, NO Jutsu is activated
        onSelectJutsu('none');
      } catch (err) {
        if (cancelled) return;
        console.error('Camera acquisition failed:', err);
        setPermissionState('denied');
        setCameraError(
          err instanceof Error
            ? err.message
            : 'Camera permission denied or camera device in use.'
        );
        onCameraActiveChange(false);
      }
    }

    initCamera();

    return () => {
      cancelled = true;
    };
  }, [cameraActive, onCameraActiveChange, onSelectJutsu]);

  // Clean up media streams and timers on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (jutsuExpirationTimerRef.current) {
        window.clearTimeout(jutsuExpirationTimerRef.current);
      }
    };
  }, []);

  // Recording timer
  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return;
    }
    const interval = window.setInterval(() => {
      setRecordSeconds(Math.floor((Date.now() - recordStartRef.current) / 1000));
    }, 250);
    return () => window.clearInterval(interval);
  }, [isRecording]);

  // Sync audio with active Jutsu
  useEffect(() => {
    soundEngine.setActiveJutsu(
      visible ? activeJutsu : 'none',
      visible && settings.soundEnabled
    );
  }, [visible, activeJutsu, settings.soundEnabled]);

  const latestPropsRef = useRef({
    visible,
    activeJutsu,
    settings,
    cameraActive,
    useDemoPractice,
    detectFrame,
    onSelectJutsu,
    onDetectionUpdate,
    targetJutsuId,
  });
  latestPropsRef.current = {
    visible,
    activeJutsu,
    settings,
    cameraActive,
    useDemoPractice,
    detectFrame,
    onSelectJutsu,
    onDetectionUpdate,
    targetJutsuId,
  };
  challengeDefinitionRef.current = getChallengeDefinition(challengeJutsuId);

  // Clears the existing activation state without touching the renderers or
  // creating another activation implementation.
  const clearJutsu = useCallback(() => {
    if (jutsuExpirationTimerRef.current) {
      window.clearTimeout(jutsuExpirationTimerRef.current);
      jutsuExpirationTimerRef.current = null;
    }
    stableSignStreakRef.current = { jutsu: 'none', count: 0 };
    onSelectJutsu('none');
  }, [onSelectJutsu]);

  const publishChallengePhase = useCallback(
    (phase: ChallengePhase) => {
      challengePhaseRef.current = phase;
      setChallengePhase(phase);
      onChallengeActiveChange(phase !== 'studio');
    },
    [onChallengeActiveChange]
  );

  const resetChallenge = useCallback((startedAt: number | null = null) => {
    const fresh = createChallengeProgress(startedAt);
    challengeProgressRef.current = fresh;
    setChallengeProgress(fresh);
    challengeCompletionRef.current = false;
    stableSignStreakRef.current = { jutsu: 'none', count: 0 };
  }, []);

  const restoreAutoDetect = useCallback(() => {
    if (restoreAutoDetectRef.current !== null) {
      onUpdateSettings({ autoDetect: restoreAutoDetectRef.current });
      restoreAutoDetectRef.current = null;
    }
  }, [onUpdateSettings]);

  const openChallenge = useCallback(() => {
    clearJutsu();
    resetChallenge();
    publishChallengePhase('select');
  }, [clearJutsu, publishChallengePhase, resetChallenge]);

  const selectChallenge = useCallback(
    (id: ChallengeJutsuId) => {
      const definition = getChallengeDefinition(id);
      if (!definition.available) return;
      clearJutsu();
      resetChallenge();
      setChallengeJutsuId(id);
      publishChallengePhase('learn');
    },
    [clearJutsu, publishChallengePhase, resetChallenge]
  );

  const startChallenge = useCallback(() => {
    const definition = getChallengeDefinition(challengeJutsuId);
    if (!definition.available || definition.steps.length === 0) return;
    clearJutsu();
    resetChallenge(Date.now());
    if (!latestPropsRef.current.settings.autoDetect) {
      restoreAutoDetectRef.current = false;
      onUpdateSettings({ autoDetect: true });
    }
    if (!latestPropsRef.current.cameraActive) onCameraActiveChange(true);
    publishChallengePhase('live');
  }, [
    challengeJutsuId,
    clearJutsu,
    onCameraActiveChange,
    onUpdateSettings,
    publishChallengePhase,
    resetChallenge,
  ]);

  const restartChallenge = useCallback(() => {
    clearJutsu();
    resetChallenge(Date.now());
    publishChallengePhase('live');
  }, [clearJutsu, publishChallengePhase, resetChallenge]);

  const exitChallenge = useCallback(() => {
    clearJutsu();
    resetChallenge();
    restoreAutoDetect();
    publishChallengePhase('studio');
  }, [clearJutsu, publishChallengePhase, resetChallenge, restoreAutoDetect]);

  const chooseAnotherChallenge = useCallback(() => {
    clearJutsu();
    resetChallenge();
    publishChallengePhase('select');
  }, [clearJutsu, publishChallengePhase, resetChallenge]);

  const handleReturn = useCallback(() => {
    if (challengePhaseRef.current !== 'studio') exitChallenge();
    onReturnToVillage();
  }, [exitChallenge, onReturnToVillage]);

  // Leaving the studio while a challenge is running ends its recognition
  // lifecycle and restores normal studio controls.
  useEffect(() => {
    if (!visible && challengePhaseRef.current !== 'studio') exitChallenge();
  }, [visible, exitChallenge]);

  // Composite Canvas loop
  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!demoBufferRef.current) {
      const offscreen = document.createElement('canvas');
      offscreen.width = CANVAS_W;
      offscreen.height = CANVAS_H;
      demoBufferRef.current = offscreen;
    }

    let rafId = 0;
    let lastDetectionPush = 0;

    const renderFrame = (now: number) => {
      const {
        activeJutsu: currentJutsu,
        settings: curSettings,
        cameraActive: camOn,
        useDemoPractice: demoOn,
        detectFrame: runDetect,
        onSelectJutsu: notifyJutsu,
        onDetectionUpdate: notifyDetection,
      } = latestPropsRef.current;

      const video = videoRef.current;
      const rState = renderStateRef.current;
      const timeSec = now * 0.001;
      const hasLiveVideo = Boolean(
        camOn && video && video.readyState >= 2
      );

      if (!hasLiveVideo && !demoOn) {
        ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      let detection: HandDetectionState | null = null;
      if (hasLiveVideo && curSettings.autoDetect) {
        detection = runDetect(video!, now);
        if (detection) {
          if (now - lastDetectionPush > 90) {
            lastDetectionPush = now;
            notifyDetection(detection);
          }

          const phase = challengePhaseRef.current;

          if (phase === 'live') {
            // Challenge lifecycle: the existing detection result is evaluated
            // by the sequence validator. The studio auto-activation path is
            // disabled while any challenge screen is open.
            const definition = challengeDefinitionRef.current;
            const result = advanceChallenge(
              challengeProgressRef.current,
              detection,
              definition,
              now
            );
            challengeProgressRef.current = result.state;
            setChallengeProgress((previous) =>
              shouldPublishChallengeProgress(previous, result.state)
                ? result.state
                : previous
            );

            if (result.completedNow && !challengeCompletionRef.current) {
              challengeCompletionRef.current = true;
              // Reuse the existing activation function; no second effect path.
              notifyJutsu(definition.id);
              setTargetJutsuId(definition.id);

              if (jutsuExpirationTimerRef.current) {
                window.clearTimeout(jutsuExpirationTimerRef.current);
              }
              jutsuExpirationTimerRef.current = window.setTimeout(() => {
                notifyJutsu('none');
              }, 7500);

              challengePhaseRef.current = 'complete';
              setChallengePhase('complete');
            }
          } else if (phase === 'studio') {
            // Strict lifecycle: Only activate Jutsu when the user actually performs the required hand-sign sequence
            const detected = detection.detectedJutsu;
            const confidence = detection.confidence;

            if (detected !== 'none' && confidence >= 0.85) {
              if (stableSignStreakRef.current.jutsu === detected) {
                stableSignStreakRef.current.count += 1;
              } else {
                stableSignStreakRef.current = { jutsu: detected, count: 1 };
              }

              // Requires 4 consecutive stable detection frames (preventing spurious triggers)
              if (stableSignStreakRef.current.count >= 4) {
                if (currentJutsu !== detected) {
                  notifyJutsu(detected);

                  // Auto-sync target to what was just summoned
                  setTargetJutsuId(detected);

                  // Auto reset Jutsu after 7.5 seconds of channel duration
                  if (jutsuExpirationTimerRef.current) {
                    window.clearTimeout(jutsuExpirationTimerRef.current);
                  }
                  jutsuExpirationTimerRef.current = window.setTimeout(() => {
                    notifyJutsu('none');
                  }, 7500);
                }
              }
            } else {
              stableSignStreakRef.current = { jutsu: 'none', count: 0 };
            }
          }
        }
      }

      const targetAnchor =
        detection?.anchor ??
        (hasLiveVideo ? { x: 0.5, y: 0.56 } : demoAnchorRef.current);

      rState.smoothAnchor.x += (targetAnchor.x - rState.smoothAnchor.x) * 0.32;
      rState.smoothAnchor.y += (targetAnchor.y - rState.smoothAnchor.y) * 0.32;

      if (currentJutsu !== rState.lastJutsu) {
        rState.lastJutsu = currentJutsu;
        rState.activationTime = now;
        if (currentJutsu === 'shadow-clone') {
          spawnShadowCloneSmoke(
            rState,
            CANVAS_W,
            CANVAS_H,
            curSettings.cloneCount
          );
        }
      }

      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      let cloneSource: HTMLVideoElement | HTMLCanvasElement;
      if (hasLiveVideo) {
        cloneSource = video!;
      } else {
        const demoCanvas = demoBufferRef.current!;
        const demoCtx = demoCanvas.getContext('2d')!;
        drawDemoScene(
          demoCtx,
          CANVAS_W,
          CANVAS_H,
          timeSec,
          rState.smoothAnchor
        );
        cloneSource = demoCanvas;
      }

      if (currentJutsu === 'shadow-clone') {
        renderShadowCloneLayer(
          ctx,
          cloneSource,
          CANVAS_W,
          CANVAS_H,
          hasLiveVideo ? curSettings.mirrorFeed : false,
          curSettings.cloneCount,
          curSettings.intensity,
          timeSec,
          rState
        );
      }

      // Draw mirrored / normal main camera layer
      ctx.save();
      if (hasLiveVideo && curSettings.mirrorFeed) {
        ctx.translate(CANVAS_W, 0);
        ctx.scale(-1, 1);
      }
      if (currentJutsu === 'shadow-clone') {
        ctx.drawImage(cloneSource, 0, 0, CANVAS_W, CANVAS_H);
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 0.72;
        renderShadowCloneLayer(
          ctx,
          cloneSource,
          CANVAS_W,
          CANVAS_H,
          hasLiveVideo ? curSettings.mirrorFeed : false,
          curSettings.cloneCount,
          curSettings.intensity,
          timeSec,
          rState
        );
        ctx.restore();
      } else {
        ctx.drawImage(cloneSource, 0, 0, CANVAS_W, CANVAS_H);
        ctx.restore();
      }

      // Apply selected camera aesthetic filter (changes ONLY camera visual styling, NEVER activates Jutsu)
      if (curSettings.filter && curSettings.filter !== 'normal') {
        applyCameraFilter(
          ctx,
          curSettings.filter,
          CANVAS_W,
          CANVAS_H,
          timeSec
        );
      }

      // Landmarks overlay
      if (curSettings.showLandmarks && detection?.hands?.length) {
        drawHandLandmarks(
          ctx,
          detection.hands,
          CANVAS_W,
          CANVAS_H,
          curSettings.mirrorFeed
        );
      }

      const ax = rState.smoothAnchor.x * CANVAS_W;
      const ay = rState.smoothAnchor.y * CANVAS_H;

      // Sizing upgraded: Rasengan radius increased from 56 to 110 (proportionate, prominent chakra sphere)
      if (currentJutsu === 'rasengan') {
        renderRasengan(
          ctx,
          ax,
          ay,
          110 * curSettings.intensity,
          curSettings.intensity,
          timeSec,
          rState
        );
      } else if (currentJutsu === 'chidori') {
        // Chidori radius increased from 62 to 120 (large electric plasma bolts anchored to hand)
        renderChidori(
          ctx,
          ax,
          ay,
          120 * curSettings.intensity,
          curSettings.intensity,
          rState
        );
      } else if (currentJutsu === 'rasenshuriken') {
        renderRasenshuriken(
          ctx,
          ax,
          ay,
          132 * curSettings.intensity,
          curSettings.intensity,
          timeSec,
          rState
        );
      }

      updateAndDrawParticles(ctx, rState);
      renderSmokePuffs(ctx, rState);

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [visible]);

  const updateDemoAnchorFromPointer = (
    e: React.PointerEvent<HTMLCanvasElement>
  ) => {
    if (cameraActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0.1, Math.min(0.9, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.12, Math.min(0.88, (e.clientY - rect.top) / rect.height));
    demoAnchorRef.current = { x: nx, y: ny };
  };

  const handleCapturePhoto = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    soundEngine.playShutter(settings.soundEnabled);
    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 160);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        onCaptureMedia({
          id: `photo-${Date.now()}`,
          kind: 'photo',
          url,
          blob,
          jutsu: activeJutsu,
          createdAt: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          width: CANVAS_W,
          height: CANVAS_H,
        });
      },
      'image/png',
      0.95
    );
  }, [activeJutsu, onCaptureMedia, settings.soundEnabled]);

  const handleToggleRecording = useCallback(() => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;

    const stream = canvas.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';

    const recorder = new MediaRecorder(stream, { mimeType });
    recordedChunksRef.current = [];
    recordStartRef.current = Date.now();

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const durationSec = Math.max(
        1,
        Math.round((Date.now() - recordStartRef.current) / 1000)
      );
      onCaptureMedia({
        id: `video-${Date.now()}`,
        kind: 'video',
        url,
        blob,
        jutsu: activeJutsu,
        createdAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        width: CANVAS_W,
        height: CANVAS_H,
        durationSec,
      });
    };

    recorder.start(250);
    mediaRecorderRef.current = recorder;
    setIsRecording(true);
  }, [activeJutsu, isRecording, onCaptureMedia]);

  const formatDuration = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60)
      .toString()
      .padStart(2, '0');
    const secs = (totalSec % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  const targetCatalog =
    JUTSU_CATALOG.find((j) => j.id === targetJutsuId) ?? JUTSU_CATALOG[0];

  const handDetected = detectionInfo.hands.length > 0;
  const isJutsuActive = activeJutsu !== 'none';

  const trainingFeedback = !cameraActive && !useDemoPractice
    ? permissionState === 'requesting'
      ? 'Waiting for browser webcam permission...'
      : permissionState === 'denied'
      ? 'Camera permission is needed for live hand-sign detection.'
      : 'Enable your camera to begin live shinobi training.'
    : trackerStatus === 'loading'
    ? 'Loading MediaPipe HandLandmarker model...'
    : !handDetected
    ? 'SHOW YOUR FIRST HAND SIGN — Position your hand clearly in frame'
    : isJutsuActive
    ? `✨ ${activeJutsu.toUpperCase()} ACTIVATED!`
    : detectionInfo.detectedJutsu !== 'none'
    ? `Recognised: ${detectionInfo.signLabel}. Hold pose to activate ${detectionInfo.detectedJutsu.toUpperCase()}!`
    : `Hand detected. Form the seal for ${targetCatalog.name} (${targetCatalog.steps[1].title})`;

  return (
    <div
      aria-hidden={!visible}
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      className={`fixed inset-0 z-40 flex flex-col justify-between overflow-y-auto p-2.5 transition-all duration-300 sm:p-5 md:p-6 ${
        visible
          ? 'pointer-events-auto opacity-100'
          : 'pointer-events-none opacity-0'
      }`}
      style={{
        background:
          'linear-gradient(to top, rgba(9, 9, 11, 0.88) 0%, rgba(9, 9, 11, 0.45) 55%, rgba(9, 9, 11, 0.22) 100%)',
      }}
    >
      {/* 1. TOP BAR — Compact title, camera status & return action */}
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-1 py-1">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-black/70 px-4 py-2 backdrop-blur-md shadow-lg">
          <KonohaLeafSymbol className="h-4 w-4 text-[#EA580C]" />
          <span className="font-sub text-xs font-semibold tracking-[0.2em] text-[#FAFAF9] uppercase">
            SHINOBI STUDIO
          </span>
          <span className="hidden sm:inline font-sub text-[11px] text-zinc-400 font-normal">
            · {cameraActive ? 'Webcam Live' : 'Standby'}
          </span>
        </div>

        {/* Live feedback pill */}
        <div className="hidden md:inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/60 px-4 py-2 text-xs font-normal text-zinc-300 backdrop-blur-md">
          <span
            className={`h-2 w-2 rounded-full ${
              isJutsuActive
                ? 'bg-[#38BDF8] animate-ping'
                : cameraActive
                ? 'bg-[#84CC16] animate-pulse'
                : 'bg-zinc-500'
            }`}
          />
          <span className="font-sub text-xs tracking-wider truncate max-w-sm">
            {challengePhase !== 'studio'
              ? `CHALLENGE · ${challengeProgress.feedback.replace(/-/g, ' ').toUpperCase()}`
              : trainingFeedback}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={
              challengePhase === 'studio' ? openChallenge : exitChallenge
            }
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 font-sub text-xs font-medium tracking-[0.18em] backdrop-blur-md transition uppercase active:scale-95 ${
              challengePhase === 'studio'
                ? 'border-white/15 bg-black/60 text-zinc-300 hover:border-[#EA580C] hover:text-white'
                : 'border-sky-400/50 bg-black/70 text-sky-200 hover:bg-sky-500/15'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{challengePhase === 'studio' ? 'Challenge' : 'Exit Challenge'}</span>
          </button>

          {gallery.length > 0 && (
            <button
              type="button"
              onClick={() => setShowGalleryDrawer((prev) => !prev)}
              className="rounded-full border border-white/15 bg-black/60 px-4 py-2 font-sub text-xs font-medium tracking-wider text-zinc-300 backdrop-blur-md transition hover:border-[#EA580C] hover:text-white uppercase"
            >
              {showGalleryDrawer
                ? 'Hide Captures'
                : `Captures (${gallery.length})`}
            </button>
          )}

          <button
            type="button"
            onClick={handleReturn}
            className="inline-flex items-center gap-2 rounded-full border border-[#EA580C]/80 bg-black/70 px-4 py-2 font-sub text-xs font-medium tracking-[0.18em] text-[#FAFAF9] backdrop-blur-md transition hover:bg-[#EA580C] hover:text-white uppercase shadow-md active:scale-95"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>RETURN</span>
          </button>
        </div>
      </div>

      {/* 2. CENTREPIECE — MASSIVE SNAPCHAT-STYLE CAMERA FRAME WITH INTEGRATED CAROUSEL */}
      <div className="mx-auto my-auto flex w-full max-w-5xl flex-col items-center justify-center py-2">
        <div className="relative aspect-video w-full overflow-hidden rounded-3xl border-2 border-[#F5E6C8]/25 bg-black shadow-[0_20px_70px_rgba(0,0,0,0.85)] ring-1 ring-white/10">
          <video
            ref={videoRef}
            playsInline
            muted
            className="hidden"
            aria-hidden="true"
          />

          {/* Master 1280x720 Canvas */}
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onPointerDown={(e) => {
              isDraggingRef.current = true;
              updateDemoAnchorFromPointer(e);
            }}
            onPointerMove={(e) => {
              if (isDraggingRef.current) updateDemoAnchorFromPointer(e);
            }}
            onPointerUp={() => {
              isDraggingRef.current = false;
            }}
            onPointerLeave={() => {
              isDraggingRef.current = false;
            }}
            className="h-full w-full object-cover"
          />

          {/* SHINOBI TRAINING CHALLENGE — reuses this same canvas and stream. */}
          {challengePhase !== 'studio' && (
            <ShinobiChallenge
              phase={challengePhase}
              challenges={PLAYABLE_CHALLENGES}
              challenge={challengeDefinitionRef.current}
              progress={challengeProgress}
              cameraActive={cameraActive}
              trackerStatus={trackerStatus}
              autoDetect={settings.autoDetect}
              onSelectChallenge={selectChallenge}
              onStart={startChallenge}
              onRestart={restartChallenge}
              onExit={exitChallenge}
              onChooseAnother={chooseAnotherChallenge}
              onRetry={restartChallenge}
              onEnableCamera={() => onCameraActiveChange(true)}
              onEnableAutoDetect={() => onUpdateSettings({ autoDetect: true })}
            />
          )}

          {/* Active Jutsu Banner Overlay */}
          {isJutsuActive && challengePhase === 'studio' && (
            <div className="pointer-events-none absolute left-4 top-4 z-20 flex items-center gap-2 rounded-full border border-sky-400/50 bg-black/75 px-4 py-1.5 backdrop-blur-md shadow-xl">
              <Sparkles className="h-3.5 w-3.5 text-sky-400 animate-spin" />
              <span className="font-sub text-xs font-medium tracking-[0.2em] text-sky-300 uppercase">
                {activeJutsu.replace('-', ' ')} ACTIVE
              </span>
            </div>
          )}

          {/* Recording Indicator */}
          {isRecording && challengePhase === 'studio' && (
            <div className="pointer-events-none absolute left-4 bottom-20 z-20 flex items-center gap-2 rounded-full bg-red-600/90 px-3 py-1 font-mono text-xs font-semibold tabular-nums text-white shadow-lg animate-pulse">
              <span className="h-2 w-2 rounded-full bg-white" />
              <span>REC {formatDuration(recordSeconds)}</span>
            </div>
          )}

          {/* Shutter Flash */}
          {flashActive && challengePhase === 'studio' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-30 bg-white/85"
            />
          )}

          {/* Pre-Permission / Camera Standby Card */}
          {challengePhase === 'studio' && !cameraActive && !useDemoPractice && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0D0C0B]/90 px-6 text-center backdrop-blur-sm">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#EA580C]/60 bg-[#EA580C]/15 text-[#EA580C] shadow-lg">
                <Camera className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-serif-hero text-2xl sm:text-3xl font-semibold tracking-wide text-[#FDFBF7] uppercase">
                {permissionState === 'requesting'
                  ? 'INITIALISING WEBCAM...'
                  : permissionState === 'denied'
                  ? 'CAMERA PERMISSION REQUIRED'
                  : 'ACTIVATE SHINOBI WEBCAM'}
              </h3>
              <p className="mt-2 max-w-md text-xs sm:text-[13px] leading-relaxed text-zinc-300 font-normal">
                {permissionState === 'denied'
                  ? cameraError ||
                    'Camera access was blocked. Please grant webcam permissions in your browser to practice Jutsu.'
                  : 'Step in front of the lens. MediaPipe tracks your hand signs live, allowing you to channel Rasengan, Chidori, and Shadow Clones.'}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onCameraActiveChange(true)}
                  disabled={permissionState === 'requesting'}
                  className="inline-flex items-center gap-2.5 rounded-full border border-[#EA580C]/80 bg-black/80 px-6 py-3 font-sub text-xs font-medium tracking-[0.2em] text-[#FAFAF9] uppercase shadow-lg transition hover:bg-[#EA580C] hover:text-white disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {permissionState === 'denied' ? 'Try Again' : 'Enable Camera'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setUseDemoPractice(true)}
                  className="rounded-full border border-white/20 bg-black/40 px-5 py-3 font-sub text-xs font-medium tracking-[0.18em] text-zinc-300 transition hover:border-[#EA580C] hover:text-white uppercase"
                >
                  Demo Without Camera
                </button>
              </div>
            </div>
          )}

          {/* Quick Floating Camera Controls (Top Right) */}
          {challengePhase === 'studio' && cameraActive && (
            <div className="absolute right-4 top-4 z-20 flex items-center gap-1.5 rounded-full border border-white/15 bg-black/60 p-1.5 backdrop-blur-md shadow-lg">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ showLandmarks: !settings.showLandmarks })
                }
                title={settings.showLandmarks ? 'Hide Landmarks' : 'Show Landmarks'}
                className={`rounded-full p-2 text-xs transition ${
                  settings.showLandmarks
                    ? 'bg-[#EA580C] text-white shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ soundEnabled: !settings.soundEnabled })
                }
                title={settings.soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
                className="rounded-full p-2 text-zinc-400 hover:text-white transition"
              >
                {settings.soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-[#EA580C]" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onCameraActiveChange(false)}
                title="Stop Camera"
                className="rounded-full p-2 text-zinc-400 hover:text-red-400 transition"
              >
                <CameraOff className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* SNAPCHAT-STYLE HORIZONTAL FILTER CAROUSEL (BOTTOM-CENTRE OF CAMERA) */}
          {challengePhase === 'studio' && (
          <div className="absolute inset-x-0 bottom-4 z-20 flex flex-col items-center justify-end pointer-events-none">
            <div className="pointer-events-auto flex items-center gap-3.5 overflow-x-auto rounded-full border border-white/20 bg-black/80 px-4 py-2 backdrop-blur-xl shadow-2xl max-w-[94%] scrollbar-none">
              {/* Shutter capture button on left of carousel */}
              <button
                type="button"
                onClick={handleCapturePhoto}
                disabled={!cameraActive && !useDemoPractice}
                aria-label="Take Photo Snapshot"
                className="group relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-white/80 bg-white/10 transition hover:scale-105 active:scale-95 disabled:opacity-40"
              >
                <span className="h-8 w-8 rounded-full bg-white transition group-hover:bg-[#EA580C]" />
              </button>

              <div className="h-6 w-px bg-white/20 shrink-0" aria-hidden="true" />

              {/* Snapchat circular filter bubbles */}
              <div className="flex items-center gap-2.5 sm:gap-3.5">
                {CAMERA_FILTERS.map((f) => {
                  const isSelected = settings.filter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onUpdateSettings({ filter: f.id })}
                      className={`group relative flex flex-col items-center shrink-0 transition-transform ${
                        isSelected ? 'scale-105' : 'hover:scale-105 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border-2 font-sub text-[11px] font-bold transition-all shadow-md ${
                          isSelected
                            ? 'border-[#EA580C] ring-2 ring-[#EA580C]/50 bg-black text-white'
                            : 'border-white/25 bg-zinc-900/90 text-zinc-300 group-hover:border-white/60'
                        }`}
                        style={{
                          borderColor: isSelected ? f.color : undefined,
                        }}
                      >
                        <span>{f.badge}</span>
                      </div>
                      <span
                        className={`mt-1 font-sub text-[9px] sm:text-[10px] font-medium tracking-wider uppercase whitespace-nowrap ${
                          isSelected ? 'text-[#F5E6C8]' : 'text-zinc-400'
                        }`}
                      >
                        {f.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="h-6 w-px bg-white/20 shrink-0" aria-hidden="true" />

              {/* Video record toggle button on right of carousel */}
              <button
                type="button"
                onClick={handleToggleRecording}
                disabled={!cameraActive && !useDemoPractice}
                aria-label={isRecording ? 'Stop Recording' : 'Record Video Clip'}
                className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition hover:scale-105 active:scale-95 disabled:opacity-40 ${
                  isRecording
                    ? 'border-red-500 bg-red-600/30'
                    : 'border-white/80 bg-white/10'
                }`}
              >
                {isRecording ? (
                  <Square className="h-4 w-4 fill-red-500 text-red-500" />
                ) : (
                  <Circle className="h-4 w-4 fill-red-500 text-red-500" />
                )}
              </button>
            </div>
          </div>
          )}
        </div>
      </div>

      {/* 3. BELOW CAMERA — CLEAN TELEMETRY & HAND-SIGN SEQUENCE PROGRESS */}
      {challengePhase === 'studio' && (
      <div className="mx-auto w-full max-w-5xl">
        <div className="rounded-2xl border border-white/10 bg-black/60 p-3 sm:p-3.5 backdrop-blur-md shadow-lg">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:items-center">
            {/* Step 1: Hand in Frame */}
            <div
              className={`flex items-center gap-3 rounded-xl border p-2.5 sm:p-3 transition ${
                handDetected
                  ? 'border-[#84CC16]/50 bg-[#84CC16]/10 text-[#D9F99D]'
                  : 'border-white/10 bg-black/40 text-zinc-400'
              }`}
            >
              <CheckCircle2
                className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 ${
                  handDetected ? 'text-[#84CC16]' : 'text-zinc-600'
                }`}
              />
              <div className="min-w-0">
                <p className="font-sub text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase">
                  Step 1: Hand Centered
                </p>
                <p className="text-xs truncate font-normal text-zinc-300">
                  {handDetected
                    ? `${detectionInfo.hands.length} Hand(s) Detected`
                    : 'Position hand in frame'}
                </p>
              </div>
            </div>

            {/* Step 2: Sign Recognition */}
            <div
              className={`flex items-center gap-3 rounded-xl border p-2.5 sm:p-3 transition ${
                detectionInfo.detectedJutsu !== 'none'
                  ? 'border-[#EA580C]/60 bg-[#EA580C]/15 text-[#FED7AA]'
                  : 'border-white/10 bg-black/40 text-zinc-400'
              }`}
            >
              <CheckCircle2
                className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 ${
                  detectionInfo.detectedJutsu !== 'none'
                    ? 'text-[#EA580C]'
                    : 'text-zinc-600'
                }`}
              />
              <div className="min-w-0">
                <p className="font-sub text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase">
                  Step 2: Form Hand Sign
                </p>
                <p className="text-xs truncate font-medium text-white">
                  {detectionInfo.signLabel}
                </p>
              </div>
            </div>

            {/* Step 3: Jutsu Activation */}
            <div
              className={`flex items-center gap-3 rounded-xl border p-2.5 sm:p-3 transition ${
                isJutsuActive
                  ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                  : 'border-white/10 bg-black/40 text-zinc-400'
              }`}
            >
              <Sparkles
                className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 ${
                  isJutsuActive ? 'text-sky-400 animate-spin' : 'text-zinc-600'
                }`}
              />
              <div className="min-w-0">
                <p className="font-sub text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase">
                  Step 3: Jutsu Channeling
                </p>
                <p className="text-xs truncate font-semibold text-white">
                  {isJutsuActive
                    ? `${activeJutsu.toUpperCase()} IGNITED`
                    : 'Hold valid seal to unleash'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Collapsible Session Captures Drawer */}
        {showGalleryDrawer && gallery.length > 0 && (
          <div className="mt-3 rounded-2xl border border-[#F5E6C8]/15 bg-black/90 p-4 backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <span className="font-title text-xs font-bold tracking-wider text-[#F5E6C8] uppercase">
                Captured Training Media ({gallery.length})
              </span>
              <button
                type="button"
                onClick={() => setShowGalleryDrawer(false)}
                className="text-xs text-zinc-400 hover:text-white"
              >
                Close
              </button>
            </div>
            <div className="mt-3 flex items-center gap-3 overflow-x-auto pb-2 scrollbar-none">
              {gallery.map((item) => (
                <div
                  key={item.id}
                  className="flex w-44 shrink-0 flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950"
                >
                  {item.kind === 'photo' ? (
                    <img
                      src={item.url}
                      alt={item.jutsu}
                      className="aspect-video w-full object-cover"
                    />
                  ) : (
                    <video
                      src={item.url}
                      controls
                      className="aspect-video w-full object-cover"
                    />
                  )}
                  <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] text-zinc-300">
                    <span className="truncate capitalize">{item.jutsu}</span>
                    <div className="flex items-center gap-1">
                      <a
                        href={item.url}
                        download={`naruto-webcam-${item.jutsu}.${
                          item.kind === 'photo' ? 'png' : 'webm'
                        }`}
                        aria-label="Download capture"
                        className="p-1 text-zinc-400 hover:text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onDeleteMedia(item.id)}
                        aria-label="Delete capture"
                        className="p-1 text-zinc-400 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
