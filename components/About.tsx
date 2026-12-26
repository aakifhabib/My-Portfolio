import { facts, profile } from "@/lib/content";
import { Download } from "@/components/icons";
import AboutScene from "@/components/AboutScene";

export default function About() {
  return (
    <section id="about" className="section about" aria-labelledby="about-title">
      <div className="wrap">
        <div className="section-head" data-reveal data-num="02">
          <span className="idx">
            <i>02</i> About
          </span>
          <span className="tag">The person behind the pixels</span>
        </div>
        <h2 id="about-title" className="sr-only">
          About Muhammad Aakif
        </h2>
      </div>

      {/* The scene runs full-bleed inside the slab: the sentence, then the
          notes, then the portrait. On phones / reduced motion it falls back to
          a plain stacked list of the same words. */}
      <AboutScene />

      <div className="wrap">
        <dl className="facts about-facts" data-tilt data-reveal>
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd className="v" style={{ margin: 0 }}>
                {fact.live ? <span className="live-dot" aria-hidden="true" /> : null}
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="about-actions" data-reveal>
          <a href={profile.cv} download className="btn btn--ghost">
            <Download size={15} />
            Download CV
          </a>
          <span className="about-actions-note">One page · PDF</span>
        </div>
      </div>
    </section>
  );
}
