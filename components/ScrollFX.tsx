"use client";

import { useEffect } from "react";

/**
 * Lightweight, dependency-free motion layer:
 *  - header hides while reading down, returns on scroll-up and exposes a scroll-progress hairline
 *  - pointer spotlight on the service cards (via --mx / --my)
 *  - counts the stat figures up the first time they scroll into view
 * Everything is skipped for visitors who prefer reduced motion.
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

    // Service-card spotlight
    const cards = Array.from(document.querySelectorAll<HTMLElement>(".service-card"));
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const card = event.currentTarget as HTMLElement;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${((event.clientX - rect.left) / rect.width) * 100}%`);
      card.style.setProperty("--my", `${((event.clientY - rect.top) / rect.height) * 100}%`);
    };
    cards.forEach((card) => card.addEventListener("pointermove", onPointerMove));

    // Stat counters
    const counters = Array.from(document.querySelectorAll<HTMLElement>("[data-count]"));
    let counterObserver: IntersectionObserver | null = null;

    if (!reduceMotion && "IntersectionObserver" in window && counters.length) {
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

    const onVisibility = () => {
      if (document.hidden) return;
      lastY = window.scrollY;
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      cards.forEach((card) => card.removeEventListener("pointermove", onPointerMove));
      counterObserver?.disconnect();
    };
  }, []);

  return null;
}
