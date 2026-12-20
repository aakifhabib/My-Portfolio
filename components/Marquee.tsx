import { tickerItems } from "@/lib/content";
import { Asterisk } from "@/components/icons";

export default function Marquee() {
  const group = (key: string) => (
    <div className="marquee-group" key={key} aria-hidden={key === "b" ? "true" : undefined}>
      {tickerItems.map((item, i) => (
        <span key={`${key}-${item}`} style={{ display: "inline-flex", alignItems: "center" }}>
          {i % 3 === 1 ? <em>{item}</em> : item}
          <Asterisk size={16} style={{ margin: "0 18px", flex: "none" }} />
        </span>
      ))}
    </div>
  );

  return (
    <div className="marquee" role="marquee" aria-label="Skills: web design, app development, AI agents, spreadsheets, marketing and support">
      <div className="marquee-stage">
        <div className="marquee-track">
          {group("a")}
          {group("b")}
        </div>
      </div>
    </div>
  );
}
