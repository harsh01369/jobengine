import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { Sidebar } from "./sidebar";

export const metadata: Metadata = {
  title: "JobEngine",
  description:
    "Open-source job search OS. Aggregates 39+ job boards and scores them against your profile.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="relative bg-zinc-950 text-zinc-100 antialiased font-sans">
        <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute -top-56 left-1/4 h-[560px] w-[760px] rounded-full bg-emerald-500/[0.07] blur-[140px]" />
          <div className="absolute top-1/3 -right-40 h-[480px] w-[640px] rounded-full bg-emerald-400/[0.04] blur-[160px]" />
          <div className="absolute inset-0 opacity-[0.025] [background-image:url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22120%22 height=%22120%22><filter id=%22n%22><feTurbulence type=%22fractalNoise%22 baseFrequency=%220.9%22 numOctaves=%222%22 stitchTiles=%22stitch%22/></filter><rect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23n)%22/></svg>')]" />
        </div>
        <div className="relative flex min-h-screen">
          <Sidebar />
          <main className="flex-1 lg:ml-[220px]">{children}</main>
        </div>
      </body>
    </html>
  );
}