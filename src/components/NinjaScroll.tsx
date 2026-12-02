import { useState, type ReactNode } from 'react';

export type NinjaScrollVariant = 'entrance' | 'explore' | 'mission';

interface NinjaScrollProps {
  title: string;
  subtitle: string;
  variant?: NinjaScrollVariant;
  icon?: ReactNode;
  onClick: () => void;
  className?: string;
}

/**
 * Physically inspired Japanese Makimono / Naruto mission scroll button.
 * Renders warm parchment, wooden cylindrical rollers, a restrained fabric tie,
 * and ink typography with subtle unroll-on-hover and open-on-click animations.
 */
export function NinjaScroll({
  title,
  subtitle,
  variant = 'entrance',
  icon,
  onClick,
  className = '',
}: NinjaScrollProps) {
  const [isOpening, setIsOpening] = useState(false);

  const isMission = variant === 'mission';
  const accentTieColor =
    variant === 'explore' ? 'bg-[#3F5E45]' : 'bg-[#C2591B]';
  const accentBorderColor =
    variant === 'explore' ? 'border-[#3F5E45]/35' : 'border-[#C2591B]/35';

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isOpening) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      onClick();
      return;
    }

    setIsOpening(true);
    window.setTimeout(() => {
      onClick();
      window.setTimeout(() => setIsOpening(false), 180);
    }, 160);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`ninja-scroll group relative inline-flex max-w-full items-stretch text-left select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B] rounded-md transition-transform duration-300 ease-out motion-reduce:transition-none ${
        isOpening
          ? 'scale-[1.02] -translate-y-0.5'
          : 'hover:-translate-y-0.5 active:scale-[0.98]'
      } ${className}`}
    >
      {/* Left Wooden Roller */}
      <span
        aria-hidden="true"
        className={`ninja-scroll-roller relative z-20 flex w-3.5 sm:w-4 shrink-0 flex-col items-center justify-between rounded-full border border-[#2D1A0E]/80 bg-gradient-to-r from-[#4A2E1A] via-[#8C5835] to-[#3B2313] py-1 shadow-[2px_3px_10px_rgba(0,0,0,0.65)] transition-transform duration-300 ease-out motion-reduce:transition-none ${
          isOpening
            ? '-translate-x-1 -rotate-6'
            : 'group-hover:-translate-x-0.5 group-hover:-rotate-3'
        }`}
      >
        <span className="h-1.5 w-2 rounded-full bg-[#241409]/80" />
        <span className="h-1.5 w-2 rounded-full bg-[#241409]/80" />
      </span>

      {/* Parchment Body */}
      <span
        className={`ninja-scroll-parchment relative z-10 -mx-1 flex min-w-0 flex-1 flex-col justify-center border-y border-[#8C6D46]/55 bg-gradient-to-b from-[#F5E9D0] via-[#EFE0BE] to-[#E4CFA3] shadow-[0_8px_24px_rgba(0,0,0,0.55),inset_0_0_18px_rgba(120,83,42,0.16)] transition-all duration-300 ease-out motion-reduce:transition-none ${
          isMission
            ? 'px-5 py-3 sm:px-8 sm:py-3.5'
            : 'px-4 py-2.5 sm:px-6 sm:py-3'
        } ${
          isOpening
            ? 'sm:px-9 shadow-[0_12px_28px_rgba(0,0,0,0.65),inset_0_0_12px_rgba(120,83,42,0.12)]'
            : 'group-hover:sm:px-7'
        }`}
      >
        {/* Subtle inner ruled ink frame */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-2 inset-y-1.5 border-y ${accentBorderColor}`}
        />

        {/* Restrained fabric tie accent on left edge */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-3 top-0 bottom-0 w-1 opacity-75 ${accentTieColor}`}
        />

        <span className="relative flex items-center gap-2.5 pl-2">
          {icon && (
            <span className="shrink-0 text-[#8B3A12] transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none">
              {icon}
            </span>
          )}
          <span
            className={`font-sub font-semibold tracking-[0.16em] text-[#1C1917] uppercase ${
              isMission ? 'text-xs sm:text-sm' : 'text-xs sm:text-[13px]'
            }`}
          >
            {title}
          </span>
        </span>

        {/* Supporting text: visible on mobile, smoothly emphasized on desktop hover/open */}
        <span
          className={`relative mt-0.5 block pl-2 font-sub text-[10px] sm:text-[11px] font-medium tracking-[0.12em] text-[#574938] uppercase transition-all duration-300 motion-reduce:transition-none ${
            isOpening
              ? 'opacity-100 max-h-10'
              : 'opacity-90 sm:opacity-75 sm:group-hover:opacity-100'
          }`}
        >
          {subtitle}
        </span>
      </span>

      {/* Right Wooden Roller */}
      <span
        aria-hidden="true"
        className={`ninja-scroll-roller relative z-20 flex w-3.5 sm:w-4 shrink-0 flex-col items-center justify-between rounded-full border border-[#2D1A0E]/80 bg-gradient-to-r from-[#3B2313] via-[#8C5835] to-[#4A2E1A] py-1 shadow-[-2px_3px_10px_rgba(0,0,0,0.65)] transition-transform duration-300 ease-out motion-reduce:transition-none ${
          isOpening
            ? 'translate-x-1 rotate-6'
            : 'group-hover:translate-x-0.5 group-hover:rotate-3'
        }`}
      >
        <span className="h-1.5 w-2 rounded-full bg-[#241409]/80" />
        <span className="h-1.5 w-2 rounded-full bg-[#241409]/80" />
      </span>
    </button>
  );
}
