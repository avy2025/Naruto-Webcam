import { useEffect, useState } from 'react';
import { ArrowRight, ChevronRight, X } from 'lucide-react';
import { JUTSU_CATALOG, JutsuManualEntry } from '../data/jutsuCatalog';
import { HandSignDiagram, KonohaLeafSymbol } from './HandSignDiagram';

interface JutsuExplorerModalProps {
  open: boolean;
  selectedId: JutsuManualEntry['id'];
  onSelectId: (id: JutsuManualEntry['id']) => void;
  onClose: () => void;
  onMeetTeam: () => void;
}

export function JutsuExplorerModal({
  open,
  selectedId,
  onSelectId,
  onClose,
  onMeetTeam,
}: JutsuExplorerModalProps) {
  const [activeTab, setActiveTab] = useState<JutsuManualEntry['id']>(selectedId);

  useEffect(() => {
    setActiveTab(selectedId);
  }, [selectedId]);

  // Lock background page scroll while modal is open so ScrollTrigger never scrubs
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const entry =
    JUTSU_CATALOG.find((item) => item.id === activeTab) ?? JUTSU_CATALOG[0];

  const handleSelect = (id: JutsuManualEntry['id']) => {
    setActiveTab(id);
    onSelectId(id);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Classified Shinobi Jutsu Training Manual"
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="scroll-parchment-panel relative flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#F5E6C8]/20 text-zinc-100"
      >
        {/* Top Scroll Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 bg-[#161412] px-5 py-4 sm:px-7">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EA580C]/40 bg-[#EA580C]/10 text-[#EA580C]">
              <KonohaLeafSymbol className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-sub text-[11px] font-medium tracking-[0.2em] text-zinc-400 uppercase">
                Konohagakure · Shinobi Training Scroll
              </p>
              <h2 className="font-serif-hero text-xl font-semibold tracking-wide text-[#FDFBF7] sm:text-2xl truncate uppercase">
                JUTSU &amp; HAND-SIGN MANUAL
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Jutsu Explorer"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-4 py-2 font-sub text-xs font-medium tracking-wider text-zinc-300 transition hover:border-[#EA580C] hover:text-white shrink-0 uppercase"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">CLOSE</span>
          </button>
        </div>

        {/* Technique Selector Mission Scrolls */}
        <div className="flex items-center gap-3 overflow-x-auto border-b border-white/10 bg-[#110F0D] px-5 py-3.5 sm:px-7 scrollbar-none">
          {JUTSU_CATALOG.map((item) => {
            const selected = item.id === entry.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`group relative inline-flex items-stretch shrink-0 transition-transform duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] rounded-sm ${
                  selected
                    ? '-translate-y-0.5'
                    : 'opacity-80 hover:opacity-100 hover:-translate-y-0.5'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2 shrink-0 rounded-full border border-[#2D1A0E]/80 bg-gradient-to-r from-[#4A2E1A] via-[#8C5835] to-[#3B2313] shadow-sm"
                />
                <span
                  className={`-mx-0.5 flex items-center gap-2 border-y px-3.5 py-1.5 font-sub text-xs font-semibold tracking-wider whitespace-nowrap transition-colors ${
                    selected
                      ? 'border-[#C2591B]/70 bg-gradient-to-b from-[#F5E9D0] to-[#E5D0A6] text-[#1C1917] shadow-[0_4px_12px_rgba(0,0,0,0.45)]'
                      : 'border-[#8C6D46]/40 bg-gradient-to-b from-[#2A231C] to-[#1E1914] text-[#E7D8BE] group-hover:from-[#362D24] group-hover:to-[#27201A]'
                  }`}
                >
                  <span className="text-xs tracking-wide">{item.name}</span>
                  <span
                    className={`text-[11px] ${
                      selected ? 'text-[#6B543D]' : 'opacity-65'
                    }`}
                  >
                    · {item.japaneseName}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="w-2 shrink-0 rounded-full border border-[#2D1A0E]/80 bg-gradient-to-r from-[#3B2313] via-[#8C5835] to-[#4A2E1A] shadow-sm"
                />
              </button>
            );
          })}
        </div>

        {/* Scrollable Content Body */}
        <div className="overflow-y-auto px-5 py-6 sm:px-7">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            {/* Left: Visual Effect Preview + Description */}
            <div className="md:col-span-5 flex flex-col gap-4">
              <div className="overflow-hidden rounded-xl border border-[#F5E6C8]/15 bg-black">
                <img
                  src={entry.image}
                  alt={`${entry.name} visual effect preview`}
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>

              <div>
                <p className="text-xs font-medium text-[#F97316]">
                  {entry.classification}
                </p>
                <h3 className="mt-1 font-display text-3xl font-bold tracking-wide text-[#F5E6C8]">
                  {entry.name}
                </h3>
                <p className="mt-1 text-xs font-medium text-[#F5E6C8]/75">
                  {entry.tagline}
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">
                  {entry.description}
                </p>
              </div>

              <div className="rounded-xl border border-[#F5E6C8]/12 bg-black/35 p-3.5">
                <p className="text-[11px] font-semibold tracking-wider text-[#F5E6C8]/70 uppercase">
                  Resulting Jutsu Effect
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                  {entry.effectSummary}
                </p>
              </div>
            </div>

            {/* Right: Numbered Sequential Hand-Sign Progression */}
            <div className="md:col-span-7 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between border-b border-[#F5E6C8]/15 pb-2.5">
                  <h4 className="font-display text-lg font-semibold tracking-wide text-[#F5E6C8]">
                    REQUIRED HAND-SIGN SEQUENCE
                  </h4>
                  <span className="font-mono text-xs text-zinc-400">
                    Perform in order · {entry.shortcut}
                  </span>
                </div>

                <ol className="mt-4 space-y-3.5">
                  {entry.steps.map((step, index) => (
                    <li key={step.stepNumber} className="relative">
                      <div className="flex items-start gap-4 rounded-xl border border-[#F5E6C8]/15 bg-[#1B1815]/90 p-4">
                        <HandSignDiagram
                          kind={step.diagram}
                          accentColor={entry.accentColor}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-[#F97316]">
                              STEP {String(step.stepNumber).padStart(2, '0')}
                            </span>
                            {index < entry.steps.length - 1 && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] text-zinc-400">
                                <span>Then</span>
                                <ChevronRight className="h-3 w-3" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                          <h5 className="mt-0.5 font-display text-lg font-semibold tracking-wide text-white">
                            {step.title}
                          </h5>
                          <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                            {step.instruction}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="mt-4 rounded-xl border border-[#65A30D]/30 bg-[#65A30D]/10 px-4 py-3 text-xs text-[#D9F99D]">
                  Training Note: Hand-sign diagrams above illustrate the exact
                  pose rules tracked by your webcam. Your camera remains off
                  until you begin training with your squad.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#141210] px-5 py-4 sm:px-7">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/20 bg-transparent px-5 py-2.5 font-sub text-xs font-medium tracking-wider text-zinc-300 transition hover:border-[#EA580C] hover:text-white uppercase"
          >
            Back to Village Street
          </button>

          <button
            type="button"
            onClick={onMeetTeam}
            className="inline-flex items-center gap-2.5 rounded-full border border-[#EA580C]/80 bg-[#EA580C] px-6 py-2.5 font-sub text-xs font-semibold tracking-wider text-white uppercase shadow-md transition hover:bg-[#C2410C]"
          >
            <span>Ready? Meet Your Team</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
