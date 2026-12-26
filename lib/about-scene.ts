import { facts, principles } from "@/lib/content";

/**
 * Content for the About scene.
 *
 * Every string here is lifted from the site's existing About copy (the
 * `facts` and `principles` lists in lib/content.ts plus the profile) — the
 * scene only re-arranges it, it never invents a new claim.
 */

/** The opening sentence of the About copy, verbatim. */
export const ABOUT_SENTENCE =
  "I'm 21, born on New Year's Day — which probably explains the urge to start fresh every January. I grew up taking things apart to see how they work. Five years ago I started on a customer support desk, where I learned that good products are mostly about listening. I went on to run a 40-person team at Hackta Connect — training agents, tracking KPIs, and lifting productivity 25%. That took me into digital marketing, then into design and development, and now into artificial intelligence — building agents and automations that quietly do the boring parts.";

/** Four notes that surface while the sentence scatters. */
export type AboutNote = {
  index: string;
  title: string;
  text: string;
  /** resting position, in percent of the pinned viewport */
  x: number;
  y: number;
};

export const ABOUT_NOTES: AboutNote[] = [
  { index: principles[0].index, title: principles[0].title, text: principles[0].text, x: 20, y: 22 },
  { index: principles[1].index, title: principles[1].title, text: principles[1].text, x: 80, y: 20 },
  { index: principles[2].index, title: principles[2].title, text: principles[2].text, x: 18, y: 76 },
  {
    index: "04",
    title: "English · Urdu",
    text: "Urdu native, English proficient — which helps when the brief is half English and half اردو.",
    x: 82,
    y: 74,
  },
];

export const ABOUT_CTA = {
  label: "Open to new opportunities.",
  href: "#contact",
};

/** The portrait the words reassemble into. */
export const ABOUT_PORTRAIT = "/aakif.webp";

/** Short facts that end the scene, in the same order as the About slab. */
export const ABOUT_FACTS = facts;
