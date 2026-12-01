import rasenganGuideImg from '../assets/images/jutsu_rasengan_guide_1795781420830.jpg';
import chidoriGuideImg from '../assets/images/jutsu_chidori_guide_1795781421952.jpg';
import shadowCloneGuideImg from '../assets/images/jutsu_shadow_clone_guide_1795781421426.jpg';
import rasenshurikenGuideImg from '../assets/images/jutsu_rasenshuriken_guide.svg';
import { JutsuType } from '../types/jutsu';

interface JutsuGuideSectionProps {
  onTryJutsu: (jutsu: JutsuType) => void;
}

const GUIDE_CARDS: {
  id: JutsuType;
  title: string;
  sign: string;
  description: string;
  image: string;
}[] = [
  {
    id: 'rasengan',
    title: 'Rasengan',
    sign: 'Open Palm · Key 1',
    description:
      'Hold an open palm toward the camera to condense spinning azure chakra spirals directly over your hand.',
    image: rasenganGuideImg,
  },
  {
    id: 'chidori',
    title: 'Chidori',
    sign: 'Lightning Claw or Fist · Key 2',
    description:
      'Form a tense claw or closed fist to unleash branching high-voltage plasma arcs and crackling sparks.',
    image: chidoriGuideImg,
  },
  {
    id: 'shadow-clone',
    title: 'Multi Shadow Clone',
    sign: 'Two-Finger Cross Seal · Key 3',
    description:
      'Raise two fingers—or cross both hands in the signature seal—to burst smoke clouds and summon mirrored clones.',
    image: shadowCloneGuideImg,
  },
  {
    id: 'rasenshuriken',
    title: 'Rasenshuriken',
    sign: 'Wind Blade Seal · Key 4',
    description:
      'Extend index, middle, and ring fingers while curling thumb and pinky to forge a spinning wind-style chakra shuriken.',
    image: rasenshurikenGuideImg,
  },
];

export function JutsuGuideSection({ onTryJutsu }: JutsuGuideSectionProps) {
  return (
    <section
      id="jutsu-guide"
      className="mx-auto max-w-[1440px] border-t border-zinc-800/80 px-6 py-16"
    >
      <div className="max-w-2xl">
        <p className="font-sub text-xs font-semibold tracking-[0.22em] text-[#EA580C] uppercase">
          SHINOBI CODEX
        </p>
        <h2 className="mt-1 font-serif-hero text-3xl font-semibold tracking-wide text-[#FDFBF7] uppercase sm:text-4xl">
          HAND SIGN REFERENCE
        </h2>
        <p className="mt-2 text-xs sm:text-sm leading-relaxed text-zinc-300 font-normal">
          Show any of these hand seals to your webcam when Auto Detection
          is enabled, or click a technique below to test it right away.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        {GUIDE_CARDS.map((card) => (
          <article
            key={card.id}
            className="flex flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#121216] transition-all hover:border-[#F5E6C8]/30 shadow-xl"
          >
            <div className="aspect-[4/3] overflow-hidden bg-zinc-950">
              <img
                src={card.image}
                alt={`${card.title} hand sign illustration`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <p className="font-mono text-xs font-semibold tracking-wider text-[#F97316] uppercase">
                  {card.sign}
                </p>
                <h3 className="mt-1.5 font-display text-lg font-bold tracking-normal text-white uppercase">
                  {card.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300 font-sans">
                  {card.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  onTryJutsu(card.id);
                  document
                    .getElementById('studio')
                    ?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-6 w-full rounded-full border border-[#EA580C]/80 bg-black/60 px-5 py-2.5 font-sub text-xs font-medium tracking-[0.16em] uppercase text-[#FAFAF9] transition hover:bg-[#EA580C] hover:text-white shadow-sm"
              >
                Activate {card.title}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
