/**
 * Single source of truth for every word on the site.
 * Edit here — components only handle layout and motion.
 */

export const profile = {
  name: "Muhammad Aakif",
  role: "Web Designer · App Developer · AI Builder",
  email: "aakifhabib8844@gmail.com",
  phoneDisplay: "+92 332 9938777",
  phoneHref: "tel:+923329938777",
  whatsapp: "https://wa.me/923329938777",
  github: "https://github.com/aakifhabib",
  location: "Rawalpindi, Punjab, Pakistan",
  locationShort: "Rawalpindi, PK",
  coordinates: "33.59° N · 73.05° E",
  age: "21",
  availability: "Open to freelance & full-time work",
} as const;

export const nav = [
  { id: "work", label: "Work", href: "#work", index: "01" },
  { id: "about", label: "About", href: "#about", index: "02" },
  { id: "services", label: "Services", href: "#services", index: "03" },
  { id: "journey", label: "Journey", href: "#journey", index: "04" },
  { id: "contact", label: "Contact", href: "#contact", index: "05" },
] as const;

export const tickerItems = [
  "Web design",
  "App development",
  "AI agents",
  "Excel & Google Sheets",
  "Digital marketing",
  "Customer support",
  "Next.js & React",
  "Automation",
  "UI / UX",
  "English & Urdu",
];

/* ------------------------------------------------------------------ */
/* About                                                               */
/* ------------------------------------------------------------------ */

export const facts = [
  { label: "Based in", value: "Rawalpindi, Pakistan" },
  { label: "Age", value: "21 · born 1 January" },
  { label: "Languages", value: "English · Urdu" },
  { label: "Experience", value: "5+ years, multi-field" },
  { label: "Focus", value: "Web · Apps · AI" },
  { label: "Status", value: "Open to projects", live: true },
];

export const principles = [
  {
    index: "01",
    title: "Clarity first",
    text: "If a visitor can't understand it in five seconds, it isn't finished.",
  },
  {
    index: "02",
    title: "Built to ship",
    text: "Deadlines are real. I scope honestly, communicate early and deliver working software.",
  },
  {
    index: "03",
    title: "Details compound",
    text: "Spacing, typography, edge cases and error states are where good becomes great.",
  },
];

/* ------------------------------------------------------------------ */
/* Services                                                            */
/* ------------------------------------------------------------------ */

export type Service = {
  index: string;
  title: string;
  description: string;
  tags: string[];
  outcome: string;
  /** Bioluminescent accent colour for the card's glow and spore. */
  glow: string;
};

export const services: Service[] = [
  {
    index: "01",
    title: "Website Design & Development",
    description:
      "Distinctive marketing sites, landing pages and portfolios — designed from a blank canvas, built on Next.js and tuned until they load fast and read beautifully on every screen.",
    tags: ["UI / UX design", "Next.js & React", "Responsive", "SEO-ready", "Performance"],
    outcome: "Fast, custom sites that turn visitors into enquiries.",
    glow: "#ff6a33",
  },
  {
    index: "02",
    title: "App Development",
    description:
      "Full web applications and installable PWAs with real accounts, dashboards, payments and data — the kind of product your customers open every day, not just once.",
    tags: ["Next.js App Router", "Supabase", "Firebase", "PWA", "REST APIs"],
    outcome: "Tools people actually use, not demos that gather dust.",
    glow: "#4fd6b5",
  },
  {
    index: "03",
    title: "AI Agents & Automation",
    description:
      "Custom assistants, LLM integrations and automated workflows that take the repetitive work off your plate — from a storefront help bot to a reputation monitor that never blinks.",
    tags: ["AI agents", "Gemini & OpenAI", "Chatbots", "Prompt design", "Workflow automation"],
    outcome: "Hours back every week, with answers that stay on-script.",
    glow: "#9d7bff",
  },
  {
    index: "04",
    title: "Excel & Google Sheets Systems",
    description:
      "Expert spreadsheet work: clean data, advanced formulas, pivot tables and live dashboards that update themselves and show you the truth at a glance.",
    tags: ["Microsoft Excel", "Google Sheets", "Advanced formulas", "Pivot tables", "Dashboards", "Data cleanup"],
    outcome: "Numbers you can trust — without manual copy-paste.",
    glow: "#ffb347",
  },
  {
    index: "05",
    title: "Digital Marketing",
    description:
      "Search, content and social campaigns that put your product in front of the right people — measured honestly and refined constantly.",
    tags: ["SEO", "Social media", "Content", "Campaigns", "Analytics"],
    outcome: "More qualified traffic, tracked to what actually converts.",
    glow: "#ff4f7e",
  },
  {
    index: "06",
    title: "Customer Support Analysis",
    description:
      "Years on support desks taught me where journeys break. I turn tickets and feedback into patterns, fixes and smoother processes.",
    tags: ["CX workflows", "Ticket analysis", "CRM", "Documentation"],
    outcome: "Fewer tickets, calmer customers, a team that knows why.",
    glow: "#3aa6e0",
  },
];

/* ------------------------------------------------------------------ */
/* Selected work                                                       */
/* ------------------------------------------------------------------ */

export type PreviewKind = "dukaanwhats" | "kaamhogaya" | "financify" | "brandguardian" | "asmain";

export type Project = {
  slug: string;
  index: string;
  title: string;
  tagline: string;
  category: string;
  year: string;
  summary: string;
  highlights: string[];
  stack: string[];
  preview: PreviewKind;
  links: { live?: string; source?: string };
  featured: boolean;
};

export const projects: Project[] = [
  {
    slug: "dukaanwhats",
    index: "01",
    title: "DukaanWhats",
    tagline: "WhatsApp storefronts for Pakistani sellers",
    category: "Product · Commerce",
    year: "2026",
    preview: "dukaanwhats",
    featured: true,
    summary:
      "A store builder that gives any small business a shareable storefront in minutes. Sellers add products, share one link and take orders straight in WhatsApp — no code, no commission, and a free plan to start.",
    highlights: [
      "Storefront builder with six premium themes, multi-photo galleries and one-tap link sharing.",
      "Orders land in WhatsApp while sellers track a full lifecycle — New, Confirmed, Preparing, Ready, Out for delivery, Completed.",
      "Accounts, data and images on Supabase Postgres with row-level security; the admin panel is locked behind TOTP multi-factor auth.",
      "A help assistant with a guided five-step setup — local FAQ matching by default, with optional Gemini or OpenAI answers.",
      "JazzCash plan payments validated server-side and reviewed manually before activation.",
    ],
    stack: ["Next.js 15", "React", "TypeScript", "Tailwind CSS", "Supabase", "Vercel"],
    links: {
      live: "https://dukaan-whats.vercel.app",
      source: "https://github.com/aakifhabib/DukaanWhats",
    },
  },
  {
    slug: "kaamhogaya",
    index: "02",
    title: "KaamHoGaya.pk",
    tagline: "Pakistan's citizen process library",
    category: "Platform · Civic tech",
    year: "2026",
    preview: "kaamhogaya",
    featured: true,
    summary:
      "A bilingual, mobile-first guide to Pakistan's government paperwork — 24 step-by-step processes across 8 cities, from CNIC renewal to an FBR NTN. Built so nobody loses a day at a counter over a missing photocopy.",
    highlights: [
      "24 in-depth guides with fee tables, document checklists, office timings and the three mistakes that waste your day.",
      "Interactive checklists that save offline, export to a clean PDF and share over WhatsApp.",
      "Crowd-sourced wait-time reports with moderation, plus a per-city fee calculator.",
      "English and Urdu side by side, with a link to the official source on every page.",
      "Supabase-protected admin dashboard, dynamic OpenGraph images and full SEO with HowTo and FAQ schema.",
    ],
    stack: ["Next.js 16", "TypeScript", "Tailwind CSS", "Supabase", "jsPDF", "PWA"],
    links: {
      live: "https://kaamhogaya-pk.vercel.app",
      source: "https://github.com/aakifhabib/KaamHogya",
    },
  },
  {
    slug: "financify-pro",
    index: "03",
    title: "Financify Pro",
    tagline: "A personal-finance cockpit for households and small businesses",
    category: "Web app · Fintech",
    year: "2026",
    preview: "financify",
    featured: false,
    summary:
      "A single-page finance dashboard that makes money feel legible: log transactions, watch spending charts update live, and get a clear health score with practical advice.",
    highlights: [
      "Google and email sign-in with a no-signup guest mode, powered by Firebase Auth.",
      "Ten-plus currencies including PKR, a transaction ledger, spending charts and monthly snapshots.",
      "Financial health score, savings challenges and achievements that keep you consistent.",
      "Retirement, SIP and EMI calculators, a FIRE number tracker and an asset portfolio.",
      "A built-in advice assistant for quick answers on saving, budgeting and debt.",
    ],
    stack: ["HTML", "CSS", "JavaScript", "Firebase Auth", "Chart.js"],
    links: { source: "https://github.com/aakifhabib/nexusdeals.github.io" },
  },
  {
    slug: "brandguardian-ai",
    index: "04",
    title: "BrandGuardian AI",
    tagline: "An AI watchdog for brand reputation",
    category: "AI · Python",
    year: "2025",
    preview: "brandguardian",
    featured: false,
    summary:
      "A Streamlit command centre that watches what the internet says about a brand, scores the sentiment behind every mention and raises the alarm before a spike becomes a crisis.",
    highlights: [
      "Threat analysis across X/Twitter, Instagram, Facebook, Reddit, TikTok, LinkedIn and Google Analytics.",
      "Sentiment scoring on every mention with a seven-day threat timeline and platform distribution charts.",
      "Alert feed, crisis protocol and prioritised recommendations.",
      "Per-user API keys stored in a Fernet-encrypted vault, with subscription tiers and an admin console.",
      "OpenAI-powered analysis layer, enabled with your own key.",
    ],
    stack: ["Python", "Streamlit", "Plotly", "TextBlob", "OpenAI API", "Cryptography"],
    links: { source: "https://github.com/aakifhabib/brand-guardian-ai" },
  },
  {
    slug: "asmain-collection",
    index: "05",
    title: "Asmain Collection",
    tagline: "A jewellery storefront with WhatsApp checkout",
    category: "Storefront · Front-end",
    year: "2026",
    preview: "asmain",
    featured: false,
    summary:
      "A boutique shop window for a jewellery label — dark and gold, quick to browse, and ending every visit in a ready-to-send WhatsApp order.",
    highlights: [
      "Product catalogue with category filters, sale badges and a quick-view modal.",
      "Cart saved in the browser that survives a refresh, with quantity controls and running totals.",
      "Checkout builds an itemised WhatsApp message — the customer just hits send.",
      "Toast feedback, mobile drawer navigation and a newsletter capture.",
    ],
    stack: ["HTML", "CSS", "JavaScript", "localStorage", "WhatsApp deep links"],
    links: { source: "https://github.com/aakifhabib/asmain-collection" },
  },
];

/* ------------------------------------------------------------------ */
/* Journey & toolkit                                                   */
/* ------------------------------------------------------------------ */

export const journey = [
  {
    index: "01",
    title: "Support desks",
    text: "Five years ago I started where every business meets its customers: support. Answering tickets taught me to listen closely, stay calm and spot the pattern behind every complaint.",
  },
  {
    index: "02",
    title: "Growth & marketing",
    text: "I moved into digital marketing — campaigns, content and SEO — and learned what makes people click, trust and come back.",
  },
  {
    index: "03",
    title: "Design & code",
    text: "Then I started building the things I'd been promoting: websites first, then full applications with accounts, data and payments.",
  },
  {
    index: "04",
    title: "AI & automation",
    text: "Today I build AI agents and automations — storefront assistants, finance advisors, reputation monitors — and I'm just getting started.",
  },
];

export const stack = [
  {
    index: "01",
    title: "Design",
    items: ["Web design", "UI / UX", "Responsive layouts", "Typography", "Motion & interaction", "Accessibility"],
  },
  {
    index: "02",
    title: "Front-end",
    items: ["HTML5 & CSS3", "JavaScript", "TypeScript", "React", "Next.js", "Tailwind CSS"],
  },
  {
    index: "03",
    title: "Back-end & data",
    items: ["Supabase", "PostgreSQL", "Firebase Auth", "REST APIs", "Vercel", "Git & GitHub"],
  },
  {
    index: "04",
    title: "AI & automation",
    items: ["AI agents", "Gemini", "OpenAI API", "Chatbots", "Prompt design", "Python & Streamlit"],
  },
  {
    index: "05",
    title: "Spreadsheets",
    items: ["Microsoft Excel", "Google Sheets", "Advanced formulas", "Pivot tables", "Dashboards", "Data cleaning"],
  },
  {
    index: "06",
    title: "Growth & ops",
    items: ["SEO", "Digital marketing", "Content", "Analytics", "Customer support", "CRM workflows"],
  },
];

export const stats = [
  { value: "5+", label: "Years of experience" },
  { value: "5+", label: "Products designed & shipped" },
  { value: "2", label: "Languages — English & Urdu" },
  { value: "3", label: "Disciplines — design, code, AI" },
];
