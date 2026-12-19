import type { PreviewKind } from "@/lib/content";

/**
 * Hand-built miniature UIs for each project — no screenshots, no external
 * requests. They hint at the real product without needing an image.
 */
export default function Preview({ kind }: { kind: PreviewKind }) {
  switch (kind) {
    case "dukaanwhats":
      return (
        <div className="pv-dukaan preview-chrome">
          <div className="pv-top">
            <span className="pv-brand">
              <i aria-hidden="true" /> DukaanWhats
            </span>
            <span className="pv-pill">Free plan</span>
          </div>
          <div className="pv-shop">
            <b>Ayesha Boutique</b>
            <span>dukaanwhats.pk/s/premiumstore</span>
          </div>
          <div className="pv-grid">
            <div className="pv-card">
              <div className="pv-img">
                <i>NEW</i>
              </div>
              <div className="pv-info">
                <b>Lawn Suit</b>
                <span>Rs. 2,500</span>
              </div>
            </div>
            <div className="pv-card">
              <div className="pv-img">
                <i>POPULAR</i>
              </div>
              <div className="pv-info">
                <b>Kurta Set</b>
                <span>Rs. 3,200</span>
              </div>
            </div>
            <div className="pv-card">
              <div className="pv-img">
                <i>SALE</i>
              </div>
              <div className="pv-info">
                <b>Dupatta</b>
                <span>Rs. 1,100</span>
              </div>
            </div>
          </div>
          <div className="pv-cta">
            <i aria-hidden="true" /> Order on WhatsApp
          </div>
        </div>
      );

    case "kaamhogaya":
      return (
        <div className="pv-kaam preview-chrome">
          <div className="pv-top">
            <span className="pv-logo">KaamHoGaya.pk</span>
            <span className="pv-lang">EN · اردو</span>
          </div>
          <div className="pv-search">
            <small>Search a process</small>
            <b>Passport renewal in Rawalpindi</b>
            <em>پاسپورٹ کی تجدید — راولپنڈی</em>
          </div>
          <div className="pv-rows">
            <div className="pv-row">
              <b>CNIC Renewal — Rawalpindi</b>
              <span>Rs. 750</span>
            </div>
            <div className="pv-row">
              <b>Driving Licence Renewal</b>
              <span>Rs. 1,830</span>
            </div>
            <div className="pv-row">
              <b>FBR NTN for Freelancers</b>
              <span>Free</span>
            </div>
          </div>
        </div>
      );

    case "financify":
      return (
        <div className="pv-fin preview-chrome">
          <div className="pv-top">
            <span className="pv-logo">
              <i aria-hidden="true" /> Financify Pro
            </span>
            <span className="pv-cur">PKR</span>
          </div>
          <div className="pv-balance">
            <small>Net balance</small>
            <b>
              Rs. 184,250 <span>+12.4%</span>
            </b>
          </div>
          <div className="pv-panels">
            <div className="pv-chart">
              <small>Spending this month</small>
              <div className="pv-bars" aria-hidden="true">
                <i style={{ height: "44%" }} />
                <i style={{ height: "68%" }} />
                <i style={{ height: "36%" }} />
                <i style={{ height: "82%" }} />
                <i style={{ height: "56%" }} />
                <i style={{ height: "94%" }} />
                <i style={{ height: "62%" }} />
              </div>
            </div>
            <div className="pv-score">
              <div className="pv-ring">
                <i>78</i>
              </div>
              <small>Health score</small>
            </div>
          </div>
          <div className="pv-txns">
            <div className="pv-txn">
              <i aria-hidden="true" /> Salary <b>+120,000</b>
            </div>
            <div className="pv-txn">
              <i aria-hidden="true" /> Groceries <b>−8,400</b>
            </div>
          </div>
        </div>
      );

    default:
      return null;
  }
}

/**
 * The "rest of the page" that scrolls into view when a project preview is
 * hovered or focused — the same mini UI, continued below its fold.
 */
export function PreviewBelow({ kind }: { kind: PreviewKind }) {
  const content: Record<PreviewKind, { title: string; rows: [string, string][]; more: string }> = {
    dukaanwhats: {
      title: "More from this store",
      rows: [
        ["Embroidered Lawn — 3 pieces", "Rs. 4,200"],
        ["Chiffon Dupatta — block print", "Rs. 1,900"],
        ["Stitched Kurta — ready to wear", "Rs. 3,600"],
        ["Silk Scarf — hand-finished", "Rs. 1,450"],
        ["Cotton Tunic — everyday", "Rs. 2,750"],
      ],
      more: "24 products · Cash on delivery",
    },
    kaamhogaya: {
      title: "More processes",
      rows: [
        ["Domicile Certificate", "Free"],
        ["Character Certificate", "Rs. 500"],
        ["Learner Driving Permit", "Rs. 900"],
        ["Police Verification Report", "Rs. 400"],
        ["Birth Certificate — union council", "Rs. 200"],
      ],
      more: "24 guides · 8 cities",
    },
    financify: {
      title: "Recent transactions",
      rows: [
        ["Rent", "−45,000"],
        ["Freelance invoice", "+82,000"],
        ["Savings challenge", "64%"],
        ["Utilities", "−9,300"],
        ["FIRE tracker", "71%"],
      ],
      more: "Budget on track this month",
    },
  };

  const { title, rows, more } = content[kind];

  return (
    <div className="preview-below" data-tone={kind} aria-hidden="true">
      <span className="preview-below-title">{title}</span>
      <div className="preview-below-rows">
        {rows.map(([name, value]) => (
          <div className="preview-below-row" key={name}>
            <i aria-hidden="true" />
            {name}
            <b>{value}</b>
          </div>
        ))}
      </div>
      <div className="preview-below-more">{more}</div>
    </div>
  );
}
