import type { ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { TrackerStatus } from '../hooks/useHandTracker';
import {
  ChallengeDefinition,
  ChallengeFeedback,
  ChallengeProgress,
} from '../types/challenge';
import { HandSignDiagram, KonohaLeafSymbol } from './HandSignDiagram';
import {
  CHALLENGE_CONFIDENCE_THRESHOLD,
  CHALLENGE_STABLE_FRAMES,
  completedSequenceLabels,
} from '../utils/challengeValidator';

export type ActiveChallengePhase = 'select' | 'learn' | 'live' | 'complete';

interface ShinobiChallengeProps {
  phase: ActiveChallengePhase;
  challenges: ChallengeDefinition[];
  challenge: ChallengeDefinition;
  progress: ChallengeProgress;
  cameraActive: boolean;
  trackerStatus: TrackerStatus;
  autoDetect: boolean;
  onSelectChallenge: (id: ChallengeDefinition['id']) => void;
  onStart: () => void;
  onRestart: () => void;
  onExit: () => void;
  onChooseAnother: () => void;
  onRetry: () => void;
  onEnableCamera: () => void;
  onEnableAutoDetect: () => void;
}

const FEEDBACK_COPY: Record<ChallengeFeedback, { label: string; hint: string }> = {
  'waiting-for-hand': {
    label: 'WAITING FOR HAND',
    hint: 'Place one hand clearly inside the camera frame.',
  },
  'hand-detected': {
    label: 'HAND DETECTED',
    hint: 'Tracking is active. Form the sign shown below.',
  },
  recognising: {
    label: 'RECOGNISING SIGN',
    hint: 'Hold steady while the sign is validated.',
  },
  'correct-sign': {
    label: 'CORRECT SIGN',
    hint: 'Seal accepted. Release your hand for the next sign.',
  },
  'incorrect-sign': {
    label: 'INCORRECT SIGN',
    hint: 'That sign does not match. Reset your hand and try again.',
  },
  'sign-not-clear': {
    label: 'SIGN NOT CLEAR',
    hint: 'Move into better light and position the hand fully in frame.',
  },
  'sequence-completed': {
    label: 'SEQUENCE COMPLETED',
    hint: 'Jutsu executed.',
  },
};

const FEEDBACK_TONE: Record<ChallengeFeedback, string> = {
  'waiting-for-hand': 'bg-zinc-500',
  'hand-detected': 'bg-[#84CC16]',
  recognising: 'bg-[#EA580C] animate-pulse',
  'correct-sign': 'bg-[#84CC16]',
  'incorrect-sign': 'bg-red-400',
  'sign-not-clear': 'bg-amber-400',
  'sequence-completed': 'bg-sky-400',
};

function screenClass() {
  return 'absolute inset-0 z-30 overflow-y-auto bg-[#09090B]/93 px-5 py-6 backdrop-blur-sm sm:px-9 sm:py-9';
}

function PillButton({
  children,
  onClick,
  variant = 'quiet',
  disabled = false,
  type = 'button',
}: {
  children: ReactNode;
  onClick: () => void;
  variant?: 'primary' | 'quiet';
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-full border px-5 py-2.5 font-sub text-[11px] font-medium tracking-[0.18em] uppercase transition active:scale-95 disabled:opacity-40 ${
        variant === 'primary'
          ? 'border-[#EA580C] bg-[#EA580C] text-white hover:bg-[#C2410C]'
          : 'border-white/15 bg-black/30 text-zinc-300 hover:border-[#EA580C]/70 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

function ChallengeHeader({
  eyebrow,
  title,
  onBack,
  backLabel = 'Back',
}: {
  eyebrow: string;
  title: string;
  onBack?: () => void;
  backLabel?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <KonohaLeafSymbol className="h-4 w-4 shrink-0 text-[#EA580C]" />
          <p className="font-sub text-[10px] font-medium tracking-[0.24em] text-[#F97316] uppercase sm:text-[11px]">
            {eyebrow}
          </p>
        </div>
        <h2 className="mt-2 font-serif-hero text-2xl font-semibold tracking-wide text-[#FDFBF7] uppercase sm:text-4xl">
          {title}
        </h2>
      </div>
      {onBack && (
        <PillButton onClick={onBack}>
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{backLabel}</span>
        </PillButton>
      )}
    </div>
  );
}

function SelectionScreen({
  challenges,
  onSelectChallenge,
  onExit,
}: {
  challenges: ChallengeDefinition[];
  onSelectChallenge: (id: ChallengeDefinition['id']) => void;
  onExit: () => void;
}) {
  return (
    <div className={screenClass()}>
      <div className="animate-shinobi-enter mx-auto flex min-h-full max-w-4xl flex-col justify-center">
        <ChallengeHeader
          eyebrow="Konohagakure · Training Grounds"
          title="Shinobi Training Challenge"
          onBack={onExit}
          backLabel="Studio"
        />
        <p className="mt-3 max-w-2xl text-xs leading-relaxed text-zinc-400 sm:text-[13px]">
          Choose a technique. Learn its verified seal, then perform it in front of
          the camera to execute the Jutsu.
        </p>

        <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {challenges.map((challenge) => (
            <button
              key={challenge.id}
              type="button"
              onClick={() => onSelectChallenge(challenge.id)}
              className="group flex flex-col items-start rounded-2xl border border-white/10 bg-white/[0.02] p-3 text-left transition hover:border-[#EA580C]/60 hover:bg-white/[0.045]"
            >
              <img
                src={challenge.image}
                alt={`${challenge.name} effect preview`}
                className="aspect-[16/10] w-full rounded-xl object-cover"
              />
              <div className="mt-3 flex w-full items-baseline justify-between gap-2">
                <h3 className="font-sub text-xs font-semibold tracking-[0.12em] text-[#FDFBF7] uppercase">
                  {challenge.name}
                </h3>
                <span className="text-[10px] text-zinc-500">
                  {challenge.japaneseName}
                </span>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-zinc-400">
                {challenge.classification}
              </p>
              <div className="mt-3 flex w-full items-center justify-between border-t border-white/10 pt-2.5">
                <span className="font-mono text-[10px] tracking-wide text-zinc-400 uppercase">
                  {challenge.steps.length} hand sign
                  {challenge.steps.length === 1 ? '' : 's'}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-medium tracking-wider text-[#A3E635] uppercase">
                  <Check className="h-3 w-3" aria-hidden="true" />
                  Available
                </span>
              </div>
              <span className="mt-3 inline-flex items-center gap-1.5 font-sub text-[10px] font-medium tracking-[0.16em] text-[#F97316] uppercase">
                Start Challenge
                <ArrowRight
                  className="h-3 w-3 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </button>
          ))}
        </div>

        <p className="mt-6 text-[11px] leading-relaxed text-zinc-500">
          Only techniques with a verified recognition mapping and a working
          effect are listed.
        </p>
      </div>
    </div>
  );
}

function LearnScreen({
  challenge,
  onStart,
  onChooseAnother,
}: {
  challenge: ChallengeDefinition;
  onStart: () => void;
  onChooseAnother: () => void;
}) {
  return (
    <div className={screenClass()}>
      <div className="animate-shinobi-enter mx-auto flex min-h-full max-w-3xl flex-col justify-center">
        <ChallengeHeader
          eyebrow="Preparation · Learn the Seal"
          title={challenge.name}
          onBack={onChooseAnother}
          backLabel="Jutsu list"
        />

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-xs leading-relaxed text-zinc-300 sm:text-[13px]">
            {challenge.description}
          </p>
          <img
            src={challenge.image}
            alt={`${challenge.name} effect preview`}
            className="h-20 w-32 shrink-0 rounded-xl object-cover"
          />
        </div>

        <div className="mt-7 flex items-baseline justify-between border-b border-white/10 pb-2.5">
          <h3 className="font-sub text-[11px] font-semibold tracking-[0.2em] text-[#F5E6C8] uppercase">
            Required hand-sign sequence
          </h3>
          <span className="font-mono text-[10px] text-zinc-500 uppercase">
            {challenge.steps.length} sign · perform in order
          </span>
        </div>

        <ol className="mt-4 space-y-3">
          {challenge.steps.map((step) => (
            <li key={step.stepNumber} className="flex items-start gap-4">
              <div className="flex flex-col items-center gap-1">
                <span className="font-mono text-[11px] font-semibold text-[#F97316]">
                  {String(step.stepNumber).padStart(2, '0')}
                </span>
                <span className="h-7 w-px bg-white/10" aria-hidden="true" />
              </div>
              <div className="flex flex-1 items-start gap-4">
                <HandSignDiagram
                  kind={step.diagram}
                  accentColor={challenge.accentColor}
                />
                <div className="min-w-0">
                  <h4 className="font-sub text-sm font-semibold text-white">
                    {step.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    {step.instruction}
                  </p>
                  {step.note && (
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#F5E6C8]/60">
                      {step.note}
                    </p>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>

        <p className="mt-5 text-[11px] leading-relaxed text-zinc-500">
          Position your hand in the centre of the frame, keep it fully visible,
          and avoid backlighting. The tracker needs a clear view of all five
          fingers to validate the seal.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <PillButton onClick={onStart} variant="primary">
            Start Challenge
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </PillButton>
          <PillButton onClick={onChooseAnother}>Choose Another Jutsu</PillButton>
        </div>
      </div>
    </div>
  );
}

function LiveHud({
  challenge,
  progress,
  cameraActive,
  trackerStatus,
  autoDetect,
  onRestart,
  onExit,
  onEnableCamera,
  onEnableAutoDetect,
}: {
  challenge: ChallengeDefinition;
  progress: ChallengeProgress;
  cameraActive: boolean;
  trackerStatus: TrackerStatus;
  autoDetect: boolean;
  onRestart: () => void;
  onExit: () => void;
  onEnableCamera: () => void;
  onEnableAutoDetect: () => void;
}) {
  const step = challenge.steps[progress.stepIndex] ?? challenge.steps[0];
  const feedback = FEEDBACK_COPY[progress.feedback];
  const ready = cameraActive && autoDetect && trackerStatus === 'ready';

  return (
    <div className="pointer-events-none absolute inset-0 z-30 select-none">
      {/* Status + challenge controls */}
      <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2 sm:inset-x-4 sm:top-4">
        <div className="max-w-[62%] rounded-full border border-white/10 bg-black/75 px-3.5 py-2 backdrop-blur-md sm:max-w-md sm:px-4">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${FEEDBACK_TONE[progress.feedback]}`}
              aria-hidden="true"
            />
            <span className="font-sub text-[10px] font-semibold tracking-[0.16em] text-[#FDFBF7] uppercase sm:text-[11px]">
              {feedback.label}
            </span>
          </div>
          <p className="mt-0.5 hidden truncate text-[11px] text-zinc-300 sm:block">
            {feedback.hint}
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onRestart}
            title="Restart challenge"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/75 px-3 py-2 font-sub text-[10px] font-medium tracking-wider text-zinc-300 backdrop-blur-md transition hover:border-[#EA580C]/70 hover:text-white uppercase sm:px-4"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Restart</span>
          </button>
          <button
            type="button"
            onClick={onExit}
            title="Exit challenge"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#EA580C]/70 bg-black/75 px-3 py-2 font-sub text-[10px] font-medium tracking-wider text-white backdrop-blur-md transition hover:bg-[#EA580C] uppercase sm:px-4"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
      </div>

      {/* Camera / tracking blockers reuse the existing camera lifecycle. */}
      {!cameraActive && (
        <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center bg-[#09090B]/88 px-6 text-center backdrop-blur-sm">
          <Camera className="h-7 w-7 text-[#EA580C]" aria-hidden="true" />
          <p className="mt-3 font-sub text-xs font-semibold tracking-[0.18em] text-[#FDFBF7] uppercase">
            Camera required
          </p>
          <p className="mt-1.5 max-w-sm text-[11px] leading-relaxed text-zinc-400">
            Enable the existing webcam stream to perform the hand-sign challenge.
          </p>
          <div className="mt-5">
            <PillButton onClick={onEnableCamera} variant="primary">
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              Enable Camera
            </PillButton>
          </div>
        </div>
      )}

      {cameraActive && trackerStatus === 'unavailable' && (
        <div className="absolute inset-x-4 bottom-28 rounded-xl border border-amber-400/25 bg-black/85 px-4 py-2.5 text-center text-[11px] text-amber-200 backdrop-blur-md">
          Hand tracking model is unavailable. Challenge validation cannot run.
        </div>
      )}

      {cameraActive && !autoDetect && (
        <div className="pointer-events-auto absolute inset-x-4 bottom-28 flex justify-center">
          <PillButton onClick={onEnableAutoDetect} variant="primary">
            Enable Hand Detection
          </PillButton>
        </div>
      )}

      {/* Current sign reference + sequence progress */}
      <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-3 sm:inset-x-4 sm:bottom-4">
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/75 px-3 py-2.5 backdrop-blur-md">
          <div className="scale-75 origin-left">
            <HandSignDiagram
              kind={step.diagram}
              accentColor={challenge.accentColor}
            />
          </div>
          <div className="min-w-0">
            <p className="font-sub text-[9px] font-medium tracking-[0.18em] text-zinc-500 uppercase">
              Sign {String(step.stepNumber).padStart(2, '0')} of{' '}
              {String(challenge.steps.length).padStart(2, '0')}
            </p>
            <p className="truncate font-sub text-[11px] font-semibold text-white sm:text-xs">
              {step.title}
            </p>
            <p className="mt-0.5 hidden max-w-[20rem] truncate text-[10px] text-zinc-400 sm:block">
              {step.instruction}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/75 px-3 py-2.5 text-right backdrop-blur-md">
          <div className="flex items-center justify-end gap-1.5">
            {challenge.steps.map((item, index) => (
              <span
                key={item.stepNumber}
                className={`flex h-5 w-5 items-center justify-center rounded-full border font-mono text-[9px] transition ${
                  index < progress.stepIndex
                    ? 'border-[#84CC16]/70 bg-[#84CC16]/20 text-[#D9F99D]'
                    : index === progress.stepIndex
                    ? 'border-[#EA580C] bg-[#EA580C]/20 text-[#FED7AA]'
                    : 'border-white/15 text-zinc-500'
                }`}
              >
                {index < progress.stepIndex ? (
                  <Check className="h-3 w-3" aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
            ))}
          </div>
          <p className="mt-1 max-w-[11rem] truncate font-sub text-[10px] text-zinc-300 sm:max-w-xs">
            {progress.recognisedSign}
          </p>
          <p className="font-mono text-[9px] text-zinc-500 tabular-nums">
            {ready && progress.confidence > 0
              ? `${Math.round(progress.confidence * 100)}% · hold ${
                  Math.min(
                    CHALLENGE_STABLE_FRAMES,
                    progress.stableFrames + 1
                  )
                }/${CHALLENGE_STABLE_FRAMES}`
              : `min ${Math.round(CHALLENGE_CONFIDENCE_THRESHOLD * 100)}% confidence`}
          </p>
        </div>
      </div>
    </div>
  );
}

function CompleteScreen({
  challenge,
  progress,
  onRetry,
  onChooseAnother,
  onExit,
}: {
  challenge: ChallengeDefinition;
  progress: ChallengeProgress;
  onRetry: () => void;
  onChooseAnother: () => void;
  onExit: () => void;
}) {
  const elapsed =
    progress.completedAt && progress.startedAt
      ? Math.max(0, (progress.completedAt - progress.startedAt) / 1000)
      : 0;

  return (
    <div className={screenClass()}>
      <div className="animate-shinobi-enter mx-auto flex min-h-full max-w-2xl flex-col justify-center text-center">
        <Sparkles className="mx-auto h-7 w-7 text-sky-300" aria-hidden="true" />
        <p className="mt-3 font-sub text-[10px] font-semibold tracking-[0.28em] text-[#F97316] uppercase">
          Challenge Clear
        </p>
        <h2 className="mt-2 font-serif-hero text-3xl font-semibold tracking-wide text-[#FDFBF7] uppercase sm:text-5xl">
          Jutsu Successfully Executed
        </h2>
        <p className="mt-2 font-sub text-sm font-semibold tracking-[0.2em] text-sky-300 uppercase">
          {challenge.name}
        </p>

        <div className="mt-7 border-y border-white/10 py-4 text-left">
          <p className="font-sub text-[10px] font-medium tracking-[0.2em] text-zinc-500 uppercase">
            Completed sequence
          </p>
          <ol className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {completedSequenceLabels(challenge).map((label, index) => (
              <li
                key={label}
                className="inline-flex items-center gap-1.5 text-xs text-[#F5E6C8]"
              >
                <span className="font-mono text-[10px] text-[#F97316]">
                  {String(index + 1).padStart(2, '0')}
                </span>
                {label}
                {index < challenge.steps.length - 1 && (
                  <ArrowRight className="h-3 w-3 text-zinc-600" aria-hidden="true" />
                )}
              </li>
            ))}
          </ol>
          <div className="mt-3 flex items-center gap-5 font-mono text-[10px] text-zinc-400 uppercase">
            <span>Attempts: {progress.attempts}</span>
            <span>Time: {elapsed.toFixed(1)}s</span>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <PillButton onClick={onRetry} variant="primary">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry Challenge
          </PillButton>
          <PillButton onClick={onChooseAnother}>Choose Another Jutsu</PillButton>
          <PillButton onClick={onExit}>Return to Camera</PillButton>
        </div>
      </div>
    </div>
  );
}

export function ShinobiChallenge(props: ShinobiChallengeProps) {
  if (props.phase === 'select') {
    return (
      <SelectionScreen
        challenges={props.challenges}
        onSelectChallenge={props.onSelectChallenge}
        onExit={props.onExit}
      />
    );
  }

  if (props.phase === 'learn') {
    return (
      <LearnScreen
        challenge={props.challenge}
        onStart={props.onStart}
        onChooseAnother={props.onChooseAnother}
      />
    );
  }

  if (props.phase === 'live') {
    return (
      <LiveHud
        challenge={props.challenge}
        progress={props.progress}
        cameraActive={props.cameraActive}
        trackerStatus={props.trackerStatus}
        autoDetect={props.autoDetect}
        onRestart={props.onRestart}
        onExit={props.onExit}
        onEnableCamera={props.onEnableCamera}
        onEnableAutoDetect={props.onEnableAutoDetect}
      />
    );
  }

  return (
    <CompleteScreen
      challenge={props.challenge}
      progress={props.progress}
      onRetry={props.onRetry}
      onChooseAnother={props.onChooseAnother}
      onExit={props.onExit}
    />
  );
}
