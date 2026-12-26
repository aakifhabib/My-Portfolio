import { profile } from "@/lib/content";
import { ArrowDown, ArrowUpRight, Asterisk, Mail } from "@/components/icons";
import HoloCard from "@/components/HoloCard";
import HeroBackdrop from "@/components/HeroBackdrop";
import type { CSSProperties } from "react";

/* Drifting light particles over the portrait — positions are fixed so the
   layout stays deterministic and nothing needs JavaScript. */
const SPARKS: CSSProperties[] = [
  { ["--x" as string]: "14%", ["--y" as string]: "22%", ["--s" as string]: "5px", ["--c" as string]: "#f4d799", ["--t" as string]: "7.2s", ["--dl" as string]: "0s", ["--dx" as string]: "8px", ["--dy" as string]: "-18px" },
  { ["--x" as string]: "82%", ["--y" as string]: "16%", ["--s" as string]: "4px", ["--c" as string]: "#cfc6e6", ["--t" as string]: "8.4s", ["--dl" as string]: "-2.2s", ["--dx" as string]: "-8px", ["--dy" as string]: "-14px" },
  { ["--x" as string]: "72%", ["--y" as string]: "44%", ["--s" as string]: "6px", ["--c" as string]: "#b6c6cf", ["--t" as string]: "6.6s", ["--dl" as string]: "-3.4s", ["--dx" as string]: "6px", ["--dy" as string]: "-20px" },
  { ["--x" as string]: "24%", ["--y" as string]: "58%", ["--s" as string]: "4px", ["--c" as string]: "#e3b6b8", ["--t" as string]: "9.2s", ["--dl" as string]: "-1.4s", ["--dx" as string]: "-6px", ["--dy" as string]: "-16px" },
  { ["--x" as string]: "88%", ["--y" as string]: "70%", ["--s" as string]: "5px", ["--c" as string]: "#f4d799", ["--t" as string]: "7.8s", ["--dl" as string]: "-4.6s", ["--dx" as string]: "-8px", ["--dy" as string]: "-18px" },
  { ["--x" as string]: "40%", ["--y" as string]: "10%", ["--s" as string]: "3px", ["--c" as string]: "#9fb4c9", ["--t" as string]: "6.2s", ["--dl" as string]: "-2.8s", ["--dx" as string]: "5px", ["--dy" as string]: "-12px" },
];

export default function Hero() {
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <HeroBackdrop />
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <p className="availability">
            <span className="dot" aria-hidden="true" />
            Available for new projects
          </p>

          <h1 id="hero-title" className="display">
            <span className="line" style={{ ["--i" as string]: 0 }}>I design &amp; build</span>
            <span className="line" style={{ ["--i" as string]: 1 }}>
              digital products <em>with AI.</em>
            </span>
          </h1>

          <p className="hero-lede">
            I&apos;m <strong>Muhammad Aakif</strong>, a web developer, designer and digital marketer from Rawalpindi,
            Pakistan. Five years in sales, customer service and team leadership shaped how I work: a 50%
            repeat-business rate on the phones, 40+ agents led as a manager, and a 25% productivity lift. Now that
            discipline goes into websites, apps, spreadsheets and AI agents people actually use.
          </p>

          <div className="hero-actions">
            <a href="#work" className="btn">
              See selected work
              <ArrowUpRight size={15} />
            </a>
            <a href="#contact" className="btn btn--ghost">
              <Mail size={15} />
              Start a project
            </a>
          </div>

          <div className="hero-meta">
            <div>
              <div className="k">Based in</div>
              <div className="v">{profile.locationShort}</div>
            </div>
            <div>
              <div className="k">Languages</div>
              <div className="v">English · اردو</div>
            </div>
            <div>
              <div className="k">Experience</div>
              <div className="v">5+ years, multi-field</div>
            </div>
          </div>
        </div>

        <div className="hero-visual">
          <div className="portrait-stage">
            <span className="portrait-grid" aria-hidden="true" />
            <span className="portrait-aurora" aria-hidden="true" />
            <HoloCard className="portrait-holo" tone="ember" auto>
              <figure className="portrait-frame">
                <picture>
                  <source srcSet="/aakif.avif" type="image/avif" />
                  <source srcSet="/aakif.webp" type="image/webp" />
                  <img
                    src="/aakif.jpg"
                    alt="Portrait of Muhammad Aakif in a dark suit against a light backdrop"
                    width={1100}
                    height={1100}
                    fetchPriority="high"
                  />
                </picture>
                <span className="portrait-sheen" aria-hidden="true" />
                <span className="portrait-sparks" aria-hidden="true">
                  {SPARKS.map((spark, i) => (
                    <i key={i} style={spark} />
                  ))}
                </span>
                <figcaption className="portrait-caption">
                  <div>
                    <span className="role">Designer · Developer · AI</span>
                    <span className="who">Muhammad Aakif</span>
                  </div>
                  <Asterisk size={30} className="asterisk" />
                </figcaption>
              </figure>
            </HoloCard>

            <div className="hero-note" aria-hidden="false">
              <b>Currently building</b>
              AI agents &amp; commerce tools for Pakistani businesses.
            </div>

            <a href="#work" className="orbit-badge" aria-label="Scroll to selected work">
              <svg className="ring" viewBox="0 0 120 120" aria-hidden="true">
                <defs>
                  <path id="orbit-path" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
                </defs>
                <text>
                  <textPath href="#orbit-path" startOffset="0">
                    OPEN TO WORK • LET&apos;S BUILD •
                  </textPath>
                </text>
              </svg>
              <span className="core" aria-hidden="true">
                <ArrowDown size={22} />
              </span>
            </a>
          </div>

          <div className="hero-foot">
            <span>
              <Asterisk size={11} /> Scroll to explore
            </span>
            <span>Portfolio — 2026</span>
          </div>
        </div>
      </div>
    </section>
  );
}
