import type { Metadata, Viewport } from "next";
import "@fontsource-variable/instrument-sans/wght.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource-variable/geist-mono/wght.css";
import "@fontsource/noto-nastaliq-urdu/arabic-400.css";
import "./globals.css";
import { profile, projects } from "@/lib/content";
import { SITE_URL } from "@/lib/site";
import MotionProvider from "@/components/MotionProvider";
import ScrollFX from "@/components/ScrollFX";
import CursorBubble from "@/components/CursorBubble";

const title = `${profile.name} — Website Designer, App Developer & AI Builder`;
const description =
  "Muhammad Aakif is a website designer, app developer and AI builder from Rawalpindi, Pakistan — five years of experience across web, apps, AI agents, Excel and Google Sheets, digital marketing and customer support.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: title,
    template: `%s · ${profile.name}`,
  },
  description,
  applicationName: `${profile.name} — Portfolio`,
  authors: [{ name: profile.name, url: profile.github }],
  creator: profile.name,
  keywords: [
    "Muhammad Aakif",
    "website designer Pakistan",
    "app developer Rawalpindi",
    "AI agent developer",
    "Excel expert",
    "Google Sheets expert",
    "Next.js developer",
    "freelance web designer Pakistan",
    "Muhammad Aakif portfolio",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: `${profile.name} — Portfolio`,
    title,
    description,
    locale: "en_PK",
    images: [
      {
        url: "/aakif.jpg",
        width: 1100,
        height: 1100,
        alt: `${profile.name} — website designer, app developer and AI builder`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/aakif.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
  category: "technology",
};

export const viewport: Viewport = {
  themeColor: "#f3efe5",
  width: "device-width",
  initialScale: 1,
  colorScheme: "light",
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${SITE_URL}/#person`,
      name: profile.name,
      url: SITE_URL,
      image: `${SITE_URL}/aakif.jpg`,
      email: `mailto:${profile.email}`,
      telephone: "+923329938777",
      jobTitle: "Website Designer, App Developer & AI Builder",
      description,
      nationality: { "@type": "Country", name: "Pakistan" },
      address: {
        "@type": "PostalAddress",
        addressLocality: "Rawalpindi",
        addressRegion: "Punjab",
        addressCountry: "PK",
      },
      knowsLanguage: [
        { "@type": "Language", name: "English" },
        { "@type": "Language", name: "Urdu" },
      ],
      knowsAbout: [
        "Website design",
        "App development",
        "Artificial intelligence",
        "AI agents",
        "Microsoft Excel",
        "Google Sheets",
        "Digital marketing",
        "Customer support",
      ],
      sameAs: [profile.github],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: `${profile.name} — Portfolio`,
      description,
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#person` },
    },
    {
      "@type": "ProfilePage",
      "@id": `${SITE_URL}/#profile`,
      url: SITE_URL,
      name: title,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#person` },
      mainEntity: { "@id": `${SITE_URL}/#person` },
    },
    ...projects.map((project) => ({
      "@type": "CreativeWork",
      name: project.title,
      description: project.summary,
      url: project.links.live ?? project.links.source,
      creator: { "@id": `${SITE_URL}/#person` },
      keywords: project.stack.join(", "),
      ...(project.links.source ? { sameAs: project.links.source } : {}),
    })),
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="js" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </head>
      <body>
        {children}
        <MotionProvider />
        <ScrollFX />
        <CursorBubble />
      </body>
    </html>
  );
}
