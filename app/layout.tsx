import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/inter";
import "@fontsource-variable/caveat";
import "./globals.css";
import { EVENT } from "@/lib/config";

export const metadata: Metadata = {
  title: `${EVENT.title} ${EVENT.year} – ${EVENT.org}`,
  description: "Open your Secret Santa name. One try per person.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0b211d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
