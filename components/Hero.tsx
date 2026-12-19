import { profile } from "@/lib/content";
import { ArrowDown, ArrowUpRight, Asterisk, Mail } from "@/components/icons";
import HoloCard from "@/components/HoloCard";

export default function Hero() {
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <p className="availability">
            <span className="dot" aria-hidden="true" />
            Available for new projects
          </p>

          <h1 id="hero-title" className="display">
            <span className="line" style={{ ["--i" as string]: 0 }}>I design websites,</span>
            <span className="line" style={{ ["--i" as string]: 1 }}>
              build apps &amp; <em>tame AI.</em>
            </span>
          </h1>

          <p className="hero-lede">
            I&apos;m <strong>Muhammad Aakif</strong> — a designer and developer from Rawalpindi, Pakistan. For five
            years I&apos;ve turned ideas into fast websites, useful apps, working AI agents and spreadsheets that
            actually behave.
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
            <HoloCard className="portrait-holo" tone="ember">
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

            <div className="orbit-badge" aria-hidden="true">
              <svg className="ring" viewBox="0 0 120 120">
                <defs>
                  <path id="orbit-path" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
                </defs>
                <text>
                  <textPath href="#orbit-path" startOffset="0">
                    OPEN TO WORK • LET&apos;S BUILD •
                  </textPath>
                </text>
              </svg>
              <span className="core">
                <ArrowDown size={22} />
              </span>
            </div>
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
