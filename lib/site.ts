/**
 * Canonical site URL used for metadata, sitemap, robots and JSON-LD.
 * Override with NEXT_PUBLIC_SITE_URL at build time (e.g. on Vercel).
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://muhammad-aakif-portfolio.vercel.app"
).replace(/\/+$/, "");
