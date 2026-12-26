import { nav, profile } from "@/lib/content";
import { ArrowUp, Asterisk, Download, Mail, Phone, WhatsApp } from "@/components/icons";

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <span className="footer-ghost" aria-hidden="true">
        Muhammad Aakif
      </span>
      <div className="wrap">
        <div className="footer-top" data-reveal>
          <a href="#top" className="brand" aria-label={`${profile.name} — back to top`}>
            <span className="brand-mark" aria-hidden="true">
              <Asterisk size={17} />
            </span>
            <span>
              Muhammad Aakif
              <small>Design · Code · AI</small>
            </span>
          </a>

          <nav className="footer-nav" aria-label="Footer">
            {nav.map((item) => (
              <a key={item.id} href={item.href}>
                {item.label}
              </a>
            ))}
          </nav>

          <div className="footer-socials">
            <a href={`mailto:${profile.email}`} aria-label="Email">
              <Mail size={16} />
            </a>
            <a href={profile.phoneHref} aria-label="Phone">
              <Phone size={16} />
            </a>
            <a href={profile.whatsapp} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
              <WhatsApp size={16} />
            </a>
          </div>
        </div>

        <div className="footer-bottom" data-reveal style={{ ["--d" as string]: "120ms" }}>
          <span>© {year} Muhammad Aakif — Rawalpindi, Pakistan</span>
          <span>Designed &amp; built from scratch · Next.js</span>
          <a href={profile.cv} download>
            Download CV <Download size={13} />
          </a>
          <a href="#top">
            Back to top <ArrowUp size={13} />
          </a>
        </div>
      </div>
    </footer>
  );
}
