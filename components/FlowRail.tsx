"use client";

import { useEffect, useRef, useState } from "react";
import { nav } from "@/lib/content";

/**
 * A slim vertical progress rail pinned to the right edge (wide desktop only).
 *
 * It turns the five slabs into a visible route: one node per nav item, the
 * node for the section at the reading line lit in gold, and a gold fill that
 * tracks the whole page's scroll progress. Every node is a real anchor to its
 * section, so the rail doubles as a quick jump menu. Hidden below 1180px
 * where the slabs fill the width.
 */
export default function FlowRail() {
  const railRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState<string>("");

  useEffect(() => {
    const ids = nav.map((item) => item.id);
    let frame = 0;
    let lastActive = "";

    const measure = () => {
      frame = 0;
      const vh = window.innerHeight || 1;
      const y = window.scrollY;
      const max = Math.max(1, document.documentElement.scrollHeight - vh);
      const rail = railRef.current;
      if (rail) {
        rail.style.setProperty("--flow", Math.min(1, Math.max(0, y / max)).toFixed(4));
        // The rail only appears once the reader has left the hero, so it never
        // sits over the opening composition.
        rail.toggleAttribute("data-on", y > vh * 0.6);
      }

      const line = vh * 0.42;
      let next = "";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= line && rect.bottom > line) next = id;
      }
      if (next !== lastActive) {
        lastActive = next;
        setActive(next);
      }
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <nav className="flow-rail" aria-label="Section progress" ref={railRef}>
      <span className="flow-rail-track" aria-hidden="true">
        <i />
      </span>
      <ul>
        {nav.map((item) => (
          <li key={item.id} data-active={active === item.id ? "" : undefined}>
            <a href={item.href} aria-current={active === item.id ? "location" : undefined}>
              <span className="flow-rail-tag" aria-hidden="true">
                <b>{item.index}</b>
                {item.label}
              </span>
              <span className="flow-rail-dot" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
