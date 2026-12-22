import type { CSSProperties } from "react";
import { services } from "@/lib/content";
import { ArrowUpRight } from "@/components/icons";
import Faq from "@/components/Faq";

export default function Services() {
  return (
    <section id="services" className="section services on-dark" aria-labelledby="services-title">
      <div className="wrap">
        <div className="section-head" data-reveal data-num="03">
          <span className="idx">
            <i>03</i> Services
          </span>
          <span className="tag">What I can do for you</span>
        </div>

        <div className="services-lead">
          <h2 id="services-title" className="display" data-reveal="left">
            One person,
            <br />
            <em>six useful skills.</em>
          </h2>
          <p data-reveal style={{ ["--d" as string]: "100ms" }}>
            Hire me for one lane or all of them. Usually, the best work happens when they overlap — a site that
            talks to a sheet, a dashboard with an assistant inside it, an app with a brain.
          </p>
        </div>

        <div className="service-grid">
          {services.map((service, i) => (
            <article
              key={service.index}
              className="service-card tilt tilt-3d"
              data-tilt
              data-reveal
              style={
                {
                  "--d": `${(i % 3) * 80}ms`,
                  "--glow": service.glow,
                  "--gd": `${(i % 3) * 0.9}s`,
                  "--sd": `${i * 0.45}s`,
                } as CSSProperties
              }
            >
              <div className="service-top">
                <span className="service-id">
                  <span className="service-spore" aria-hidden="true" />
                  <span className="num">{service.index}</span>
                </span>
                <span className="service-arrow" aria-hidden="true">
                  <ArrowUpRight size={15} />
                </span>
              </div>
              <a
                href="#contact"
                className="service-cover"
                aria-labelledby={`service-title-${service.index}`}
              />
              <h3 id={`service-title-${service.index}`}>{service.title}</h3>
              <p>{service.description}</p>
              <p className="service-outcome">{service.outcome}</p>
              <div className="service-tags" aria-label="Capabilities">
                {service.tags.map((tag) => (
                  <span className="tag-pill" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>

        <Faq />
      </div>
    </section>
  );
}
