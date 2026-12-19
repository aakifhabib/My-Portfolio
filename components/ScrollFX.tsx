"use client";

import { useEffect } from "react";

/**
 * Lightweight, dependency-free motion layer:
 *  - header hides while reading down, returns on scroll-up and exposes a scroll-progress hairline
 *  - pointer spotlight on the service cards (via --mx / --my)
 *  - 3D tilt + pointer-driven ratio vars on `[data-tilt]` surfaces
 *  - counts the stat figures up the first time they scroll into view
 * Everything below the progress hairline is skipped for visitors who prefer reduced motion.
 */
export default function ScrollFX() {
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const header = document.querySelector<HTMLElement>(".site-header");
    const hero = document.querySelector<HTMLElement>(".hero");
    const heroCopy = document.querySelector<HTMLElement>(".hero-copy");
    const heroStage = document.querySelector<HTMLElement>(".portrait-stage");
    let lastY = window.scrollY;
    let ticking = false;

    // Section slabs: toggle .is-inview when they enter (drives the ghost index
    // watermark) and feed --reveal-z for a parallax drift as you scroll past.
    const slabs = Array.from(document.querySelectorAll<HTMLElement>("main > .section, .section"));
    let slabObserver: IntersectionObserver | null = null;
    if ("IntersectionObserver" in window && slabs.length) {
      slabObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            entry.target.classList.toggle("is-inview", entry.isIntersecting);
          });
        },
        { rootMargin: "0px 0px -10% 0px", threshold: 0.04 },
      );
      slabs.forEach((slab) => slabObserver?.observe(slab));
    }

    const updateSlabs = () => {
      if (reduceMotion) return;
      const vh = window.innerHeight || 1;
      slabs.forEach((slab) => {
        const rect = slab.getBoundingClientRect();
        if (rect.bottom < -vh || rect.top > vh * 2) return;
        const center = rect.top + rect.height / 2;
        const z = Math.max(-1, Math.min(1, (center - vh / 2) / (vh * 0.9)));
        slab.style.setProperty("--reveal-z", z.toFixed(3));
      });
    };


    const update = () => {
      ticking = false;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;

      if (header) {
        const scrollable = max > 120;
        const goingDown = y > lastY + 4;
        const goingUp = y < lastY - 4;

        if (!reduceMotion) {
          if ((goingDown && y > 180) || y >= max - 8) {
            header.classList.add("is-hidden");
          } else if (goingUp || y < 80) {
            header.classList.remove("is-hidden");
          }
        }

        header.style.setProperty("--sp", scrollable ? Math.min(1, y / max).toFixed(4) : "0");
      }

      // Scroll depth on the hero: the copy drifts up and softens, the portrait
      // lags behind at a slower rate for a gentle parallax.
      if (!reduceMotion && hero && heroCopy) {
        const h = Math.max(1, hero.offsetHeight);
        if (y < h + 240) {
          const t = Math.min(1, Math.max(0, y / h));
          heroCopy.style.transform = `translate3d(0, ${(-t * 26).toFixed(1)}px, 0)`;
          heroCopy.style.opacity = (1 - t * 0.55).toFixed(3);
          if (heroStage) heroStage.style.transform = `translate3d(0, ${(t * 34).toFixed(1)}px, 0)`;
        }
      }

      updateSlabs();
      lastY = y;
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    const onVisibility = () => {
      if (document.hidden) return;
      lastY = window.scrollY;
    };
    document.addEventListener("visibilitychange", onVisibility);

    const cleanupScroll = () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
    };

    // For reduced-motion visitors the progress hairline above is all that runs.
    if (reduceMotion) return cleanupScroll;

    // Service-card spotlight (batched to one read/write per frame)
    const cards = Array.from(document.querySelectorAll<HTMLElement>(".service-card"));
    const moves = new Map<HTMLElement, PointerEvent>();
    let cardFrame = 0;
    const flushCards = () => {
      cardFrame = 0;
      moves.forEach((event, card) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${((event.clientX - rect.left) / rect.width) * 100}%`);
        card.style.setProperty("--my", `${((event.clientY - rect.top) / rect.height) * 100}%`);
      });
      moves.clear();
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      moves.set(event.currentTarget as HTMLElement, event);
      if (!cardFrame) cardFrame = window.requestAnimationFrame(flushCards);
    };
    cards.forEach((card) => card.addEventListener("pointermove", onPointerMove));

    // 3D tilt: any element with [data-tilt] leans toward the pointer and lifts
    // its inner plane in Z. Skipped for touch visitors.
    const tiltEls = Array.from(document.querySelectorAll<HTMLElement>("[data-tilt]"));
    const resetTilt = (el: HTMLElement) => {
      el.style.setProperty("--ratio-x", "0");
      el.style.setProperty("--ratio-y", "0");
      el.style.setProperty("--lift", "0px");
      el.classList.remove("is-tilting");
    };
    const onTiltMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const el = event.currentTarget as HTMLElement;
      const rect = el.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
      const y = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
      el.style.setProperty("--ratio-x", x.toFixed(3));
      el.style.setProperty("--ratio-y", y.toFixed(3));
      el.style.setProperty("--lift", "-6px");
      el.classList.add("is-tilting");
    };
    const onTiltLeave = (event: PointerEvent) => resetTilt(event.currentTarget as HTMLElement);
    tiltEls.forEach((el) => {
      el.addEventListener("pointermove", onTiltMove);
      el.addEventListener("pointerleave", onTiltLeave);
      el.addEventListener("pointercancel", onTiltLeave);
    });

    // Stat counters
    const counters = Array.from(document.querySelectorAll<HTMLElement>("[data-count]"));
    let counterObserver: IntersectionObserver | null = null;

    if ("IntersectionObserver" in window && counters.length) {
      counterObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const el = entry.target as HTMLElement;
            counterObserver?.unobserve(el);

            const target = Number(el.dataset.count ?? "0");
            if (!Number.isFinite(target) || target <= 0) return;

            const duration = 1100;
            const start = performance.now();
            const tick = (now: number) => {
              const t = Math.min(1, (now - start) / duration);
              const eased = 1 - Math.pow(1 - t, 3);
              el.textContent = String(Math.round(target * eased));
              if (t < 1) window.requestAnimationFrame(tick);
            };
            el.textContent = "0";
            window.requestAnimationFrame(tick);
          });
        },
        { threshold: 0.45 },
      );

      counters.forEach((el) => counterObserver?.observe(el));
    }

    return () => {
      cleanupScroll();
      if (cardFrame) window.cancelAnimationFrame(cardFrame);
      cards.forEach((card) => card.removeEventListener("pointermove", onPointerMove));
      tiltEls.forEach((el) => {
        el.removeEventListener("pointermove", onTiltMove);
        el.removeEventListener("pointerleave", onTiltLeave);
        el.removeEventListener("pointercancel", onTiltLeave);
      });
      counterObserver?.disconnect();
      slabObserver?.disconnect();
    };
  }, []);

  return null;
}
