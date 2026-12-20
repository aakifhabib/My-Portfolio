import { projects } from "@/lib/content";
import { ArrowUpRight, Mail, Plus } from "@/components/icons";
import Preview, { PreviewBelow } from "@/components/Previews";
import HoloCard from "@/components/HoloCard";
import WorkScene from "@/components/WorkScene";

const previewUrls: Record<string, string> = {
  dukaanwhats: "dukaanwhats.pk/s/premiumstore",
  kaamhogaya: "kaamhogaya-pk.vercel.app",
  financify: "financify-pro.web.app",
};

export default function Work() {
  return (
    <section id="work" className="section" aria-labelledby="work-title">
      {/* Canvas film (aurora lights per project, drifting dust, comet track,
          pointer physics). Desktop + motion only; the DOM never depends on it. */}
      <WorkScene />

      <div className="wrap">
        <div className="section-head" data-reveal data-num="01">
          <span className="idx">
            <i>01</i> Selected work
          </span>
          <span className="tag">Products designed &amp; shipped end-to-end</span>
        </div>

        <div className="work-lead">
          <h2 id="work-title" className="display" data-reveal="left">
            Projects that solve a
            <br />
            <em>real problem.</em>
          </h2>
          <p data-reveal style={{ ["--d" as string]: "100ms" }}>
            A few things I&apos;ve designed, built and shipped — from storefronts for Pakistani sellers to a
            citizen&apos;s guide to government paperwork. Each one is live in production.
          </p>
        </div>

        {projects.map((project, i) => (
          <article
            className="project"
            key={project.slug}
            data-reveal
            data-tilt
            data-num={project.index}
            data-tone={i === 0 ? "ember" : i === 1 ? "gold" : "steel"}
            style={{ ["--d" as string]: `${Math.min(i, 2) * 70}ms` }}
          >
            <span className="project-spot" aria-hidden="true" />
            <span className="project-ghost" aria-hidden="true">
              {project.index}
            </span>

            <div className="project-body">
              <div className="project-meta">
                <span className="num">{project.index}</span>
                <span className="sep" aria-hidden="true" />
                <span>{project.category}</span>
                <span className="sep" aria-hidden="true" />
                <span>{project.year}</span>
              </div>

              <h3>
                {project.title}
                {project.featured ? <span className="badge">Featured</span> : null}
              </h3>

              <p className="project-tagline">{project.tagline}</p>
              <p className="project-summary">{project.summary}</p>

              <details className="project-details">
                <summary>
                  What&apos;s inside
                  <span className="plus" aria-hidden="true">
                    <Plus size={13} />
                  </span>
                </summary>
                <ul>
                  {project.highlights.map((highlight) => (
                    <li key={highlight}>{highlight}</li>
                  ))}
                </ul>
              </details>

              <div className="project-tags" aria-label="Tech stack">
                {project.stack.map((tech) => (
                  <span className="tag-pill" key={tech}>
                    {tech}
                  </span>
                ))}
              </div>

              <div className="project-links">
                {project.links.live ? (
                  <a
                    href={project.links.live}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn"
                    aria-label={`${project.title} — live site (opens in a new tab)`}
                  >
                    View live
                    <ArrowUpRight size={15} />
                  </a>
                ) : null}
              </div>
            </div>

            <div className="project-visual" data-reveal="scale" data-tilt style={{ ["--d" as string]: "140ms" }}>
              <span className="visual-glow" aria-hidden="true" />
              <HoloCard className="preview-holo" tone={project.featured ? "ember" : "gold"} auto={project.featured}>
                <div className="preview">
                  <div className="preview-shell">
                    <div className="preview-bar" aria-hidden="true">
                      <div className="preview-dots">
                        <i />
                        <i />
                        <i />
                      </div>
                      <div className="preview-url">{previewUrls[project.preview]}</div>
                    </div>
                    <div className="preview-screen">
                      <div className="preview-scroll">
                        <Preview kind={project.preview} />
                        <PreviewBelow kind={project.preview} />
                      </div>
                    </div>
                  </div>
                  <div className="preview-caption" aria-hidden="true">
                    <i />
                    {project.category}
                  </div>
                </div>
              </HoloCard>
            </div>
          </article>
        ))}

        <div className="more-work" data-reveal>
          <p>Every product here is live in production — built, shipped and maintained end-to-end.</p>
          <a href="#contact" className="link-arrow">
            <Mail size={15} />
            Ask about a build like this
            <ArrowUpRight size={14} />
          </a>
        </div>
      </div>
    </section>
  );
}
