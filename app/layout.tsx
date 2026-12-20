import type { Metadata, Viewport } from "next";
export const metadata: Metadata = { title: "KYNE AERO.VISION", description: "See it before it happens. Discover KYNE AERO.VISION." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#000000" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body style={{ margin: 0, background: "#000" }}>{children}</body></html>; }
