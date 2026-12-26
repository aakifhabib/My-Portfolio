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
  location: "Muslimabad Town, Rawalpindi, Punjab, Pakistan",
  locationShort: "Rawalpindi, PK",
  coordinates: "33.59° N · 73.05° E",
  age: "21",
  availability: "Open to freelance & full-time work",
  cv: "/cv/muhammad-aakif-cv.pdf",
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
  "Team leadership",
  "Customer service",
  "English & Urdu",
];

/* ------------------------------------------------------------------ */
/* About                                                               */
/* ------------------------------------------------------------------ */

export const facts = [
  { label: "Based in", value: "Muslimabad Town, Rawalpindi" },
  { label: "Age", value: "21 · born 1 January" },
  { label: "Languages", value: "Urdu (native) · English (proficient)" },
  { label: "Experience", value: "5+ years, multi-field" },
  { label: "Focus", value: "Web · Apps · AI" },
  { label: "Education", value: "F.Sc 2021–23 · FIC, PAF Base Nur Khan" },
  { label: "Certifications", value: "Office 365 · Amazon (6 mo) · Google Sheets" },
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
    glow: "#e9c27c",
  },
  {
    index: "02",
    title: "App Development",
    description:
      "Full web applications and installable PWAs with real accounts, dashboards, payments and data — the kind of product your customers open every day, not just once.",
    tags: ["Next.js App Router", "Supabase", "Firebase", "PWA", "REST APIs"],
    outcome: "Tools people actually use, not demos that gather dust.",
    glow: "#9fb7c4",
  },
  {
    index: "03",
    title: "AI Agents & Automation",
    description:
      "Custom assistants, LLM integrations and automated workflows that take the repetitive work off your plate — from a storefront help bot to a reputation monitor that never blinks.",
    tags: ["AI agents", "Gemini & OpenAI", "Chatbots", "Prompt design", "Workflow automation"],
    outcome: "Hours back every week, with answers that stay on-script.",
    glow: "#b9a8e0",
  },
  {
    index: "04",
    title: "Excel & Google Sheets Systems",
    description:
      "Expert spreadsheet work: clean data, advanced formulas, pivot tables and live dashboards that update themselves and show you the truth at a glance.",
    tags: ["Microsoft Excel", "Google Sheets", "Advanced formulas", "Pivot tables", "Dashboards", "Data cleanup"],
    outcome: "Numbers you can trust — without manual copy-paste.",
    glow: "#e2b46b",
  },
  {
    index: "05",
    title: "Digital Marketing",
    description:
      "Search, content and social campaigns that put your product in front of the right people — measured honestly and refined constantly.",
    tags: ["SEO", "Social media", "Content", "Campaigns", "Analytics"],
    outcome: "More qualified traffic, tracked to what actually converts.",
    glow: "#d9a0a6",
  },
  {
    index: "06",
    title: "Customer Support Analysis",
    description:
      "Years on support desks taught me where journeys break. I turn tickets and feedback into patterns, fixes and smoother processes.",
    tags: ["CX workflows", "Ticket analysis", "CRM", "Documentation"],
    outcome: "Fewer tickets, calmer customers, a team that knows why.",
    glow: "#8aa9c9",
  },
];

/* ------------------------------------------------------------------ */
/* Selected work                                                       */
/* ------------------------------------------------------------------ */

export type PreviewKind = "dukaanwhats" | "kaamhogaya" | "financify";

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
  links: { live?: string };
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
    links: { live: "https://dukaan-whats.vercel.app" },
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
    links: { live: "https://kaamhogaya-pk.vercel.app" },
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
    links: { live: "https://financify-pro.web.app" },
  },
];

/* ------------------------------------------------------------------ */
/* Journey & toolkit                                                   */
/* ------------------------------------------------------------------ */

export type JourneyStep = {
  index: string;
  title: string;
  /** Employer + role, for the chapters that were jobs rather than practice. */
  org?: string;
  text: string;
};

export const journey: JourneyStep[] = [
  {
    index: "01",
    title: "Support & sales floor",
    org: "RMS Global · Sales Executive",
    text: "I started behind a desk — data entry and office systems, with accuracy up 25% — then spent a year on the phones at RMS Global. Inbound and outbound calls, objections handled, sales closed against daily targets, and a 50% repeat-business rate built one honest conversation at a time.",
  },
  {
    index: "02",
    title: "Leading a team",
    org: "Hackta Connect · Trainer → Manager",
    text: "Promoted from Trainer to Manager in eight months, running daily operations for 40+ agents. I built the training programs that lifted performance 30%, coached the floor to a 25% productivity gain, and kept KPIs, quality checks and reports honest.",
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
  {
    index: "07",
    title: "People & ops",
    items: ["Customer relations", "Sales closing", "Team leadership", "Training & coaching", "Communication", "Time management"],
  },
];

export const stats = [
  { value: "5+", label: "Years of experience" },
  { value: "5+", label: "Products designed & shipped" },
  { value: "40+", label: "Agents led & coached" },
  { value: "50%", label: "Repeat business built" },
];

/* ------------------------------------------------------------------ */
/* FAQ — common questions before a project starts                      */
/* ------------------------------------------------------------------ */

export type FaqItem = {
  q: string;
  a: string;
};

export const faqs: FaqItem[] = [
  {
    q: "What does a typical project cost?",
    a: "It depends on scope, but every project gets a fixed quote up front — no hourly surprises. A focused landing page sits at the light end; a full web app or an AI agent with accounts and payments at the heavier end. Tell me what you need and you get an itemised number within a day, with what is and isn't included spelled out.",
  },
  {
    q: "How long does a build take?",
    a: "A one-page site usually ships in 1–2 weeks. A storefront or a multi-page marketing site takes 2–4 weeks, and a full application with authentication, dashboards and payments takes 4–8 weeks. You get a working staging link early, so progress is visible every week rather than only at the end.",
  },
  {
    q: "What do you need from me to start?",
    a: "A short brief is enough: what the product does, who it is for, and any brand assets or examples you like. If you do not have copy or a logo yet, I can help shape both. I will ask a few follow-up questions in a 20-minute call, then send the fixed quote and timeline.",
  },
  {
    q: "Do you write the copy and handle design too?",
    a: "Yes. Every project I ship is designed and written by me as well as built, so the layout, the words and the code agree with each other. If you already have copy or a designer, I work with what you have and refine it rather than starting from scratch.",
  },
  {
    q: "Can you take over or rescue an existing project?",
    a: "Often, yes. I regularly pick up half-finished or fragile codebases and get them to a shippable state — auditing what is there, fixing the worst breakage first, then improving structure. Send me the repository or a link and I will tell you honestly whether a rescue is worth it or a rebuild is cheaper.",
  },
  {
    q: "Who owns the code and the data?",
    a: "You do, completely. You get the source repository, the deployment setup and any accounts I created for you, handed over cleanly at the end. I keep no lock-in and no hidden dependencies — your project should be something you could hand to another developer and they would understand it.",
  },
  {
    q: "What happens after launch?",
    a: "Every project ships with a short handover document and a warranty window for anything that slips through in the first weeks. After that, an optional monthly retainer covers updates, monitoring, new features and the small improvements that always show up once real users arrive.",
  },
  {
    q: "What did you do before building products?",
    a: "I spent years in customer service and operations: data entry and office systems, a year as a call-centre sales executive at RMS Global where I built a 50% repeat-business rate, then Trainer to Manager at Hackta Connect — running daily operations for 40+ agents, building the training programs and lifting productivity 25%. That background is why I build products real people can actually use, and why I communicate clearly, hit deadlines and keep records straight.",
  },
  {
    q: "How do I start a project?",
    a: "Use the form on this page or message me directly on WhatsApp or email. I reply within one working day with honest thoughts on what you need, a rough range and the next available start date. No sales call required unless you want one.",
  },
];
