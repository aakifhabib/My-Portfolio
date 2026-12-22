"use client";

import { useEffect, useRef, useState } from "react";
import { nav, profile } from "@/lib/content";
import { Asterisk, Mail } from "@/components/icons";

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string>("");
  const panelRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Only re-render when the header crosses its sticky threshold, and at most
    // once per frame, instead of on every scroll event.
    let frame = 0;
    let last = window.scrollY > 24;
    const measure = () => {
      frame = 0;
      const next = window.scrollY > 24;
      if (next !== last) {
        last = next;
        setScrolled(next);
      }
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    const sections = nav
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (!sections.length || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id);
        });
      },
      { rootMargin: "-38% 0px -55% 0px", threshold: 0 },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;

    // Lock the page while the sheet is up, move focus into it, and keep Tab
    // cycling inside it until it closes (WAI-ARIA dialog behaviour).
    const panel = panelRef.current;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";

    const focusables = () =>
      panel
        ? Array.from(
            panel.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => el.offsetParent !== null)
        : [];

    // Wait one frame so the sheet is visible (and its links are focusable)
    // before moving focus into it.
    const focusFrame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => focusables()[0]?.focus());
    });

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (!items.length) return;
      const edge = event.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge) {
        event.preventDefault();
        (event.shiftKey ? items[items.length - 1] : items[0]).focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.documentElement.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <header className={`site-header${scrolled ? " is-scrolled" : ""}`}>
        <div className="wrap header-inner">
          <a href="#top" className="brand" aria-label={`${profile.name} — back to top`} onClick={() => setOpen(false)}>
            <span className="brand-mark" aria-hidden="true">
              <Asterisk size={17} />
            </span>
            <span>
              Muhammad Aakif
              <small>Design · Code · AI</small>
            </span>
          </a>

          <nav className="main-nav" aria-label="Primary">
            {nav.map((item) => (
              <a
                key={item.id}
                href={item.href}
                className={active === item.id ? "is-active" : undefined}
                aria-current={active === item.id ? "true" : undefined}
              >
                <span>{item.index}</span>
                {item.label}
              </a>
            ))}
          </nav>

          <a href="#contact" className="header-cta">
            <span className="dot" aria-hidden="true" />
            Let&apos;s talk
          </a>

          <button
            type="button"
            className="menu-toggle"
            ref={toggleRef}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M4 8h16M4 16h16" />
              </svg>
            )}
          </button>
        </div>
        <span className="scroll-progress" aria-hidden="true" />
      </header>

      <div
        id="mobile-menu"
        ref={panelRef}
        className={`mobile-panel${open ? " is-open" : ""}`}
        aria-hidden={!open}
        inert={!open}
      >
        <nav aria-label="Mobile">
          {nav.map((item) => (
            <a key={item.id} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
              <span>{item.index}</span>
            </a>
          ))}
        </nav>
        <div className="mobile-meta">
          <a href={`mailto:${profile.email}`} onClick={() => setOpen(false)}>
            {profile.email}
          </a>
          <a href={profile.phoneHref} onClick={() => setOpen(false)}>
            {profile.phoneDisplay}
          </a>
          <span>{profile.location}</span>
          <a href="#contact" className="btn btn--ember" style={{ alignSelf: "flex-start", marginTop: 14 }} onClick={() => setOpen(false)}>
            <Mail size={15} />
            Start a project
          </a>
        </div>
      </div>
    </>
  );
}
