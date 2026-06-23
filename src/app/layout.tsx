import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "./sidebar";

export const metadata: Metadata = {
  title: "JobEngine",
  description:
    "Open-source job search OS — aggregates 39+ job boards, AI-scores them against your profile, generates tailored cover letters.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-zinc-950 text-zinc-100 antialiased">
        <div className="flex min-h-screen">
          <Sidebar />
          <main className="flex-1 lg:ml-[220px]">{children}</main>
        </div>
      </body>
    </html>
  );
}