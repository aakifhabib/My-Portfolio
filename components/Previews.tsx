import type { PreviewKind } from "@/lib/content";

/**
 * Real product previews: each kind points at two screenshots captured from the
 * live app — the first screen, and what comes next below the fold. The project
 * card scrolls between the two on hover/focus.
 */
type PreviewShots = {
  top: { src: string; width: number; height: number; alt: string };
  below: { src: string; width: number; height: number; alt: string };
};

const SHOTS: Record<PreviewKind, PreviewShots> = {
  dukaanwhats: {
    top: {
      src: "/previews/dukaanwhats-top.webp",
      width: 1440,
      height: 990,
      alt: "DukaanWhats landing page: the headline “Your WhatsApp store, live in 30 seconds.” beside a preview of a demo storefront with two products and an Add to bag button.",
    },
    below: {
      src: "/previews/dukaanwhats-below.webp",
      width: 1440,
      height: 990,
      alt: "DukaanWhats “From product to first order.” section with three numbered steps, followed by feature cards for multi-photo galleries, WhatsApp orders and one-tap link sharing.",
    },
  },
  kaamhogaya: {
    top: {
      src: "/previews/kaamhogaya-top.webp",
      width: 1440,
      height: 990,
      alt: "KaamHoGaya.pk home page: the bilingual headline “Kaam Ho Gaya – Har Sarkari Kaam, Step by Step”, a search box and quick-guide chips above an eight-city office directory.",
    },
    below: {
      src: "/previews/kaamhogaya-below.webp",
      width: 1440,
      height: 990,
      alt: "KaamHoGaya.pk guide page for Passport Renewal in Rawalpindi: the fee and timing summary cards, an on-this-page menu and a link to the offline checklist and PDF.",
    },
  },
  financify: {
    top: {
      src: "/previews/financify-top.webp",
      width: 1440,
      height: 990,
      alt: "Financify Pro dashboard in the product's guest mode: balance, savings rate and net worth summary with a spending donut chart and monthly snapshot.",
    },
    below: {
      src: "/previews/financify-below.webp",
      width: 1440,
      height: 990,
      alt: "Financify Pro insights screen: a financial health score out of 100 with a progress bar, an achievements row and a FIRE number tracker.",
    },
  },
};

/** The first screen of the app. */
export default function Preview({ kind }: { kind: PreviewKind }) {
  const { top } = SHOTS[kind];
  return (
    <div className="preview-shot">
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, images are pre-sized WebP */}
      <img src={top.src} alt={top.alt} width={top.width} height={top.height} loading="lazy" decoding="async" />
    </div>
  );
}

/**
 * The "rest of the page" that scrolls into view when a project preview is
 * hovered or focused — a second real screenshot from further down the app.
 */
export function PreviewBelow({ kind }: { kind: PreviewKind }) {
  const { below } = SHOTS[kind];
  return (
    <div className="preview-shot" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, images are pre-sized WebP */}
      <img src={below.src} alt="" width={below.width} height={below.height} loading="lazy" decoding="async" />
    </div>
  );
}
