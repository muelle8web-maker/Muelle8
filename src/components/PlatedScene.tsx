"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionStyle,
  type MotionValue,
} from "framer-motion";

/*
 * Homepage hero: "the plate comes together."
 *
 * A pinned, scroll-scrubbed scene. The table is already set (napkin, fork,
 * glass, empty stoneware bowl) under "Pull up a chair." As the visitor
 * scrolls, the aguachile lowers into the bowl (between the bowl's back wall
 * and its front rim, so it reads as sitting inside), the garnish lands on
 * top, and the closing copy and Order Now CTA come in. The other planes
 * drift at different rates for depth. Nothing autoplays.
 *
 * All four plate layers (bowl, aguachile, bowl-front, garnish) are exported
 * into one shared 392x265 box, so they stay aligned at any size.
 *
 * Reduced motion: no pinning, no extra scroll room. The finished plate and
 * the closing copy render statically.
 */

const PLATE_ASPECT = "392 / 265";

/**
 * 0 when the section's top reaches the viewport top, 1 when its bottom
 * reaches the viewport bottom. Read once per frame, written to a motion value
 * so nothing re-renders on scroll. (framer-motion's useScroll hands opacity
 * to a native ScrollTimeline, which mis-mapped this pinned range in testing.)
 */
function useSectionProgress(ref: React.RefObject<HTMLElement | null>) {
  const progress = useMotionValue(0);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const span = rect.height - window.innerHeight;
      const value = span > 0 ? -rect.top / span : 0;
      progress.set(Math.min(1, Math.max(0, value)));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref, progress]);
  return progress;
}

/** Clamp-mapped transform helper so every layer reads off one progress value. */
function useRange<T extends string | number>(
  p: MotionValue<number>,
  input: number[],
  output: T[],
  ease?: (t: number) => number,
) {
  return useTransform(p, input, output, { clamp: true, ease });
}

export default function PlatedScene() {
  const reduce = useReducedMotion();
  return reduce ? <StaticScene /> : <AnimatedScene />;
}

function AnimatedScene() {
  const ref = useRef<HTMLElement>(null);
  const p = useSectionProgress(ref);

  // Background plane: a slow push-in, like leaning toward the table.
  const tableScale = useRange(p, [0, 1], [1.14, 1.06]);
  const tableY = useRange(p, [0, 1], ["-2%", "2%"]);

  // Opening line gives way as the food starts to come down.
  const introOpacity = useRange(p, [0.02, 0.1], [1, 0]);
  const introY = useRange(p, [0, 0.1], ["0vh", "-5vh"]);

  // The table is already set. Each plane drifts at its own rate for depth:
  // far things move least, the napkin (nearest) moves most.
  const glassY = useRange(p, [0, 1], ["0vh", "-1.5vh"]);
  const forkY = useRange(p, [0, 1], ["0vh", "1.5vh"]);
  const napkinY = useRange(p, [0, 1], ["0vh", "4vh"]);

  // Peak: the aguachile lowers into the empty bowl. Largest span.
  const foodY = useRange(p, [0.08, 0.46], ["-48vh", "0vh"], easeOutCubic);
  const foodOpacity = useRange(p, [0.08, 0.16], [0, 1]);
  const foodScale = useRange(p, [0.08, 0.46], [1.06, 1], easeOutCubic);
  // The bowl gives a tiny settle as the food lands in it.
  const bowlY = useRange(p, [0.42, 0.46, 0.52], ["0%", "1.2%", "0%"]);

  // Garnish follows, a little bigger then settling.
  const garnishY = useRange(p, [0.46, 0.62], ["-26vh", "0vh"], easeOutCubic);
  const garnishOpacity = useRange(p, [0.46, 0.52], [0, 1]);
  const garnishScale = useRange(p, [0.46, 0.62], [1.15, 1], easeOutCubic);

  // Closing copy and CTA.
  const outroOpacity = useRange(p, [0.64, 0.76], [0, 1]);
  const outroY = useRange(p, [0.64, 0.76], ["3vh", "0vh"]);

  return (
    <section
      ref={ref}
      aria-labelledby="plated-scene-title"
      className="relative w-full h-[210vh] md:h-[240vh] bg-primary"
    >
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        <Table style={{ scale: tableScale, y: tableY }} />
        <Scrims />

        {/* Opening line: between table and plate planes */}
        <motion.div
          className="absolute inset-x-0 top-[10%] md:top-[12%] z-10 px-6 text-center"
          style={{ opacity: introOpacity, y: introY }}
        >
          <h1
            id="plated-scene-title"
            className="font-montserrat font-black uppercase text-white tracking-tighter leading-[0.9] text-5xl sm:text-6xl md:text-8xl lg:text-[110px] drop-shadow-xl"
          >
            Pull up
            <br />a chair.
          </h1>
          <p className="mt-4 font-inter text-white/90 text-base md:text-xl drop-shadow-md">
            Baja inspired seafood in National City.
          </p>
        </motion.div>

        <motion.div className={GLASS_POS} style={{ y: glassY }}>
          <Glass />
        </motion.div>
        <motion.div className={FORK_POS} style={{ y: forkY }}>
          <Fork />
        </motion.div>

        {/* Plate stack: all layers share one box so they stay aligned */}
        <div className={PLATE_POS} style={{ aspectRatio: PLATE_ASPECT }}>
          <PlateShadow />
          <motion.div className="absolute inset-0" style={{ y: bowlY }}>
            <PlateLayer src="/images/plated/bowl.webp" />
            <motion.div
              className="absolute inset-0 origin-bottom"
              style={{ y: foodY, scale: foodScale, opacity: foodOpacity }}
            >
              <PlateLayer src="/images/plated/aguachile.webp" />
            </motion.div>
            <PlateLayer src="/images/plated/bowl-front.webp" />
            <motion.div
              className="absolute inset-0 origin-bottom"
              style={{ y: garnishY, scale: garnishScale, opacity: garnishOpacity }}
            >
              <PlateLayer src="/images/plated/garnish.webp" />
            </motion.div>
          </motion.div>
        </div>

        <motion.div className={NAPKIN_POS} style={{ y: napkinY }}>
          <Napkin />
        </motion.div>

        {/* Closing copy */}
        <motion.div
          className={COPY_POS}
          style={{ opacity: outroOpacity, y: outroY }}
        >
          {/* If a keyboard user tabs to the CTA early, finish the scene so it is visible */}
          <Copy
            headingLevel="h2"
            onFocus={() => {
              const el = ref.current;
              if (!el) return;
              const end = el.getBoundingClientRect().bottom + window.scrollY - window.innerHeight;
              if (window.scrollY < end) window.scrollTo({ top: end });
            }}
          />
        </motion.div>
      </div>
    </section>
  );
}

// Shared layout so the animated and static scenes compose identically.
const GLASS_POS =
  "absolute z-20 right-[6%] bottom-[40%] w-[26vw] max-w-[190px] sm:right-[12%] md:right-[17%] md:bottom-[38%] md:w-[12vw]";
const FORK_POS =
  "absolute z-30 left-[4%] bottom-[11%] w-[16vw] max-w-[110px] sm:left-[10%] md:left-[22%] md:bottom-[14%] md:w-[6.5vw] -rotate-[8deg]";
const PLATE_POS =
  "absolute z-40 left-1/2 -translate-x-1/2 bottom-[14%] w-[86vw] max-w-[620px] md:bottom-[12%] md:w-[44vw]";
const NAPKIN_POS = "absolute z-50 right-0 bottom-0 h-[24vh] md:h-[38vh]";
const COPY_POS = "absolute z-[70] inset-x-0 top-[9%] md:top-[12%] px-6 md:px-16 lg:px-24";

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function Table({ style }: { style?: MotionStyle }) {
  return (
    <motion.div className="absolute inset-0 will-change-transform" style={style}>
      <Image
        src="/images/plated/table.webp"
        alt=""
        fill
        sizes="100vw"
        preload
        className="object-cover object-[50%_70%]"
      />
    </motion.div>
  );
}

function Scrims() {
  return (
    <>
      {/* Local scrims only where copy sits */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[45%] bg-gradient-to-b from-primary/75 via-primary/35 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-primary to-transparent z-[60]"
      />
    </>
  );
}

function PlateShadow() {
  return (
    <div
      aria-hidden="true"
      className="absolute left-[6%] right-[6%] bottom-[-4%] h-[22%] rounded-[50%] bg-black/55 blur-xl"
    />
  );
}

function Glass() {
  return (
    <Image
      src="/images/plated/glass.webp"
      alt=""
      width={129}
      height={116}
      loading="eager"
      className="w-full h-auto drop-shadow-[0_18px_18px_rgba(0,0,0,0.45)]"
    />
  );
}

function Fork() {
  return (
    <Image
      src="/images/plated/fork.webp"
      alt=""
      width={69}
      height={156}
      loading="eager"
      className="w-full h-auto drop-shadow-[0_10px_8px_rgba(0,0,0,0.5)]"
    />
  );
}

function Napkin() {
  return (
    <Image
      src="/images/plated/napkin.webp"
      alt=""
      width={136}
      height={204}
      loading="eager"
      className="h-full w-auto"
    />
  );
}

function PlateLayer({ src }: { src: string }) {
  return (
    <Image
      src={src}
      alt=""
      fill
      sizes="(max-width: 768px) 86vw, 44vw"
      loading="eager"
      className="object-contain"
    />
  );
}

function Copy({
  headingLevel,
  onFocus,
}: {
  headingLevel: "h1" | "h2";
  onFocus?: () => void;
}) {
  const Heading = headingLevel;
  return (
    <div className="max-w-xl">
      <Heading
        id={headingLevel === "h1" ? "plated-scene-title" : undefined}
        className="font-montserrat font-black uppercase text-white tracking-tighter leading-[0.9] text-4xl sm:text-5xl md:text-6xl lg:text-7xl drop-shadow-xl"
      >
        Aguachile,
        <br />
        <span className="text-accent">made to order.</span>
      </Heading>
      <p className="mt-4 font-inter text-white/90 text-base md:text-lg leading-relaxed drop-shadow-md max-w-md">
        Shrimp and octopus, citrus marinade, red onions, serrano peppers and
        avocado.
      </p>
      <Link
        href="/order"
        onFocus={onFocus}
        className="mt-6 inline-block bg-accent text-accent-foreground px-8 py-3 md:px-10 md:py-4 font-montserrat font-black uppercase tracking-wider text-sm lg:text-base shadow-xl hover:bg-accent-dark transition-colors"
      >
        Order now
      </Link>
    </div>
  );
}

/** Reduced motion: the finished scene, no pinning, nothing hidden. */
function StaticScene() {
  return (
    <section
      aria-labelledby="plated-scene-title"
      className="relative w-full h-[100svh] min-h-[560px] overflow-hidden bg-primary"
    >
      <Table />
      <Scrims />
      <div className={GLASS_POS}>
        <Glass />
      </div>
      <div className={FORK_POS}>
        <Fork />
      </div>
      <div className={PLATE_POS} style={{ aspectRatio: PLATE_ASPECT }}>
        <PlateShadow />
        <PlateLayer src="/images/plated/bowl.webp" />
        <PlateLayer src="/images/plated/aguachile.webp" />
        <PlateLayer src="/images/plated/bowl-front.webp" />
        <PlateLayer src="/images/plated/garnish.webp" />
      </div>
      <div className={NAPKIN_POS}>
        <Napkin />
      </div>
      <div className={COPY_POS}>
        <Copy headingLevel="h1" />
      </div>
    </section>
  );
}
