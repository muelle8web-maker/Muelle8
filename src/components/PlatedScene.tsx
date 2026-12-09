"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "framer-motion";

/*
 * "The table sets itself."
 *
 * A pinned, scroll-scrubbed scene: an empty rustic table, then napkin and
 * fork slide into place, the stoneware bowl lands, the aguachile drops into
 * it (between the bowl's back wall and its front rim, so it reads as sitting
 * inside), the garnish falls on top, and the glass slides in. The scroll is
 * the only input; nothing autoplays.
 *
 * All four plate layers (bowl, aguachile, bowl-front, garnish) are exported
 * into one shared 392x265 box, so they stay physically aligned at any size
 * and only ever translate vertically into place.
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
  input: [number, number],
  output: [T, T],
) {
  return useTransform(p, input, output, { clamp: true });
}

export default function PlatedScene() {
  const reduce = useReducedMotion();
  return reduce ? <StaticScene /> : <AnimatedScene />;
}

function AnimatedScene() {
  const ref = useRef<HTMLElement>(null);
  const p = useSectionProgress(ref);

  // Background plane: a slow push-in, like leaning toward the table.
  const tableScale = useRange(p, [0, 1], [1.16, 1.06]);
  const tableY = useRange(p, [0, 1], ["-2%", "2%"]);

  // Opening line sits between the table and the plate, then gives way.
  const introOpacity = useRange(p, [0.12, 0.24], [1, 0]);
  const introY = useRange(p, [0, 0.24], ["0vh", "-6vh"]);

  // Napkin (foreground, bleeds off the bottom-right corner).
  const napkinX = useRange(p, [0.06, 0.26], ["70%", "0%"]);
  const napkinRotate = useRange(p, [0.06, 0.26], [10, 0]);
  const napkinOpacity = useRange(p, [0.06, 0.14], [0, 1]);

  // Fork, from the left.
  const forkX = useRange(p, [0.14, 0.32], ["-55vw", "0vw"]);
  const forkRotate = useRange(p, [0.14, 0.32], [-28, -8]);

  // Bowl lands; its contact shadow tightens as it gets close.
  const bowlY = useRange(p, [0.24, 0.42], ["-95vh", "0vh"]);
  const shadowScale = useRange(p, [0.24, 0.42], [0.35, 1]);
  const shadowOpacity = useRange(p, [0.24, 0.42], [0, 0.55]);

  // Peak: the aguachile drops into the bowl. Largest span on the page.
  const foodY = useRange(p, [0.44, 0.66], ["-110vh", "0vh"]);
  const foodScale = useRange(p, [0.44, 0.66], [1.08, 1]);

  // Garnish falls last, a little bigger then settling.
  const garnishY = useRange(p, [0.66, 0.78], ["-70vh", "0vh"]);
  const garnishScale = useRange(p, [0.66, 0.78], [1.25, 1]);

  // Glass slides in from the right, behind the plate.
  const glassX = useRange(p, [0.56, 0.74], ["45vw", "0vw"]);

  // Closing copy and CTA.
  const outroOpacity = useRange(p, [0.8, 0.9], [0, 1]);
  const outroY = useRange(p, [0.8, 0.9], ["4vh", "0vh"]);

  return (
    <section
      ref={ref}
      aria-labelledby="plated-scene-heading"
      className="relative w-full h-[260vh] md:h-[320vh] bg-primary"
    >
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        {/* Background plane */}
        <motion.div
          className="absolute inset-0 will-change-transform"
          style={{ scale: tableScale, y: tableY }}
        >
          <Image
            src="/images/plated/table.webp"
            alt=""
            fill
            sizes="100vw"
            loading="eager"
            className="object-cover object-[50%_70%]"
          />
        </motion.div>

        {/* Local scrims only where copy sits */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[45%] bg-gradient-to-b from-primary/75 via-primary/35 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-primary to-transparent z-[60]"
        />

        {/* Opening line: between table and plate planes */}
        <motion.p
          aria-hidden="true"
          className="absolute inset-x-0 top-[14%] md:top-[16%] z-10 px-6 text-center font-montserrat font-black uppercase text-white tracking-tighter leading-[0.9] text-5xl sm:text-6xl md:text-8xl lg:text-[120px] drop-shadow-xl"
          style={{ opacity: introOpacity, y: introY }}
        >
          Pull up
          <br />a chair.
        </motion.p>

        {/* Glass: behind the plate, upper right of it */}
        <motion.div
          className="absolute z-20 right-[6%] bottom-[38%] w-[26vw] max-w-[190px] sm:right-[12%] md:right-[17%] md:bottom-[34%] md:w-[12vw]"
          style={{ x: glassX }}
        >
          <Image
            src="/images/plated/glass.webp"
            alt=""
            width={129}
            height={116}
            loading="eager"
            className="w-full h-auto drop-shadow-[0_18px_18px_rgba(0,0,0,0.45)]"
          />
        </motion.div>

        {/* Fork: left of the plate */}
        <motion.div
          className="absolute z-30 left-[4%] bottom-[9%] w-[16vw] max-w-[110px] sm:left-[10%] md:left-[22%] md:bottom-[10%] md:w-[6.5vw]"
          style={{ x: forkX, rotate: forkRotate }}
        >
          <Image
            src="/images/plated/fork.webp"
            alt=""
            width={69}
            height={156}
            loading="eager"
            className="w-full h-auto drop-shadow-[0_10px_8px_rgba(0,0,0,0.5)]"
          />
        </motion.div>

        {/* Plate stack: all layers share one box so they stay aligned */}
        <div
          className="absolute z-40 left-1/2 -translate-x-1/2 bottom-[13%] w-[86vw] max-w-[620px] md:bottom-[8%] md:w-[44vw]"
          style={{ aspectRatio: PLATE_ASPECT }}
        >
          {/* Contact shadow */}
          <motion.div
            aria-hidden="true"
            className="absolute left-[6%] right-[6%] bottom-[-4%] h-[22%] rounded-[50%] bg-black blur-xl"
            style={{ scale: shadowScale, opacity: shadowOpacity }}
          />
          <motion.div className="absolute inset-0" style={{ y: bowlY }}>
            <PlateLayer src="/images/plated/bowl.webp" />
            <motion.div
              className="absolute inset-0 origin-bottom"
              style={{ y: foodY, scale: foodScale }}
            >
              <PlateLayer src="/images/plated/aguachile.webp" />
            </motion.div>
            <PlateLayer src="/images/plated/bowl-front.webp" />
            <motion.div
              className="absolute inset-0 origin-bottom"
              style={{ y: garnishY, scale: garnishScale }}
            >
              <PlateLayer src="/images/plated/garnish.webp" />
            </motion.div>
          </motion.div>
        </div>

        {/* Napkin: nearest plane, bleeds off the corner */}
        <motion.div
          className="absolute z-50 right-0 bottom-0 h-[24vh] md:h-[38vh]"
          style={{ x: napkinX, rotate: napkinRotate, opacity: napkinOpacity }}
        >
          <Image
            src="/images/plated/napkin.webp"
            alt=""
            width={136}
            height={204}
            loading="eager"
            className="h-full w-auto"
          />
        </motion.div>

        {/* Closing copy */}
        <motion.div
          className="absolute z-[70] inset-x-0 top-[9%] md:top-[12%] px-6 md:px-16 lg:px-24"
          style={{ opacity: outroOpacity, y: outroY }}
        >
          {/* If a keyboard user tabs to the CTA early, finish the scene so it is visible */}
          <Copy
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

function Copy({ onFocus }: { onFocus?: () => void }) {
  return (
    <div className="max-w-xl">
      <h2
        id="plated-scene-heading"
        className="font-montserrat font-black uppercase text-white tracking-tighter leading-[0.9] text-4xl sm:text-5xl md:text-6xl lg:text-7xl drop-shadow-xl"
      >
        Aguachile,
        <br />
        <span className="text-accent">made to order.</span>
      </h2>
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
      aria-labelledby="plated-scene-heading"
      className="relative w-full h-[100svh] min-h-[560px] overflow-hidden bg-primary"
    >
      <Image
        src="/images/plated/table.webp"
        alt=""
        fill
        sizes="100vw"
        className="object-cover object-[50%_70%]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[45%] bg-gradient-to-b from-primary/75 via-primary/35 to-transparent"
      />
      <div className="absolute z-20 right-[6%] bottom-[38%] w-[26vw] max-w-[190px] sm:right-[12%] md:right-[17%] md:bottom-[34%] md:w-[12vw]">
        <Image src="/images/plated/glass.webp" alt="" width={129} height={116} className="w-full h-auto" />
      </div>
      <div className="absolute z-30 left-[4%] bottom-[9%] w-[16vw] max-w-[110px] sm:left-[10%] md:left-[22%] md:bottom-[10%] md:w-[6.5vw] -rotate-[8deg]">
        <Image src="/images/plated/fork.webp" alt="" width={69} height={156} className="w-full h-auto" />
      </div>
      <div
        className="absolute z-40 left-1/2 -translate-x-1/2 bottom-[13%] w-[86vw] max-w-[620px] md:bottom-[8%] md:w-[44vw]"
        style={{ aspectRatio: PLATE_ASPECT }}
      >
        <div aria-hidden="true" className="absolute left-[6%] right-[6%] bottom-[-4%] h-[22%] rounded-[50%] bg-black/55 blur-xl" />
        <PlateLayer src="/images/plated/bowl.webp" />
        <PlateLayer src="/images/plated/aguachile.webp" />
        <PlateLayer src="/images/plated/bowl-front.webp" />
        <PlateLayer src="/images/plated/garnish.webp" />
      </div>
      <div className="absolute z-50 right-0 bottom-0 h-[24vh] md:h-[38vh]">
        <Image src="/images/plated/napkin.webp" alt="" width={136} height={204} className="h-full w-auto" />
      </div>
      <div className="absolute z-[70] inset-x-0 top-[9%] md:top-[12%] px-6 md:px-16 lg:px-24">
        <Copy />
      </div>
    </section>
  );
}
