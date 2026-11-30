import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { ThemeScript } from "@/components/theme-script";
import "./globals.css";

export const metadata: Metadata = {
  title: "JobEngine",
  description:
    "Open-source job search OS. Aggregates 43 job and freelance sources and scores them against your profile.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <head>
        <ThemeScript />
      </head>
      <body className="bg-zinc-950 text-zinc-100 antialiased font-sans light:bg-zinc-50 light:text-zinc-900">
        {children}
      </body>
    </html>
  );
}
