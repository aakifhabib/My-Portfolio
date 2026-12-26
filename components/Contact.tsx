import { profile } from "@/lib/content";
import { ArrowUpRight, Download, Mail, MapPin, Phone, WhatsApp } from "@/components/icons";
import ContactForm from "@/components/ContactForm";
import CopyButton from "@/components/CopyButton";
import MatrixRain from "@/components/MatrixRain";

export default function Contact() {
  return (
    <section id="contact" className="section contact on-dark" aria-labelledby="contact-title">
      <MatrixRain />
      <div className="wrap">
        <div className="section-head" data-reveal data-num="05">
          <span className="idx">
            <i>05</i> Contact
          </span>
          <span className="tag">Usually replies within a working day</span>
        </div>

        <div className="contact-grid">
          <div className="contact-copy" data-reveal="left">
            <span className="eyebrow">Have an idea?</span>
            <h2 id="contact-title" className="display">
              Let&apos;s turn it into
              <br />
              <em>something real.</em>
            </h2>
            <p>
              Whether it&apos;s a website, an app, an AI agent or a spreadsheet that needs rescuing — tell me what
              you&apos;re working on. I&apos;ll reply with honest thoughts and a clear next step.
            </p>

            <div className="contact-lines">
              <div className="contact-line">
                <div>
                  <span className="k">Email</span>
                  <span className="v">{profile.email}</span>
                </div>
                <CopyButton value={profile.email} label="Copy" />
                <a href={`mailto:${profile.email}`} className="go" aria-label="Email Muhammad Aakif" style={{ marginLeft: 10 }}>
                  <Mail size={15} />
                </a>
              </div>

              <div className="contact-line">
                <div>
                  <span className="k">Phone · WhatsApp</span>
                  <span className="v">{profile.phoneDisplay}</span>
                </div>
                <CopyButton value="+923329938777" label="Copy" />
                <a href={profile.phoneHref} className="go" aria-label="Call Muhammad Aakif" style={{ marginLeft: 10 }}>
                  <Phone size={15} />
                </a>
              </div>

              <div className="contact-line" style={{ pointerEvents: "none" }}>
                <div>
                  <span className="k">Location</span>
                  <span className="v">{profile.location}</span>
                </div>
                <span className="go" aria-hidden="true">
                  <MapPin size={15} />
                </span>
              </div>
            </div>

            <div className="contact-actions">
              <a href={profile.whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn--light">
                <WhatsApp size={15} />
                WhatsApp me
              </a>
              <a href={`mailto:${profile.email}`} className="btn btn--ghost">
                <Mail size={15} />
                Email me
              </a>
              <a href="#work" className="btn btn--ghost">
                Revisit work
                <ArrowUpRight size={15} />
              </a>
              <a href={profile.cv} download className="btn btn--ghost">
                <Download size={15} />
                Download CV
              </a>
            </div>
          </div>

          <div data-reveal="right" data-tilt style={{ ["--d" as string]: "120ms" }}>
            <ContactForm />
          </div>
        </div>
      </div>
    </section>
  );
}
