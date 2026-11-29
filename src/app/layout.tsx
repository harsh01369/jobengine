import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "JobEngine",
  description:
    "Open-source job search OS. Aggregates 39+ job boards and scores them against your profile.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const profile = await prisma.userProfile
    .findFirst({ orderBy: { createdAt: "asc" } })
    .catch(() => null);
  const repoUrl = process.env.NEXT_PUBLIC_REPO_URL;

  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="bg-zinc-950 text-zinc-100 antialiased font-sans">
        <div className="flex min-h-screen">
          <Sidebar
            userName={profile ? `${profile.firstName} ${profile.lastName}` : undefined}
            userEmail={profile?.email}
          />
          <div className="flex min-h-screen flex-1 flex-col lg:ml-[220px]">
            <Topbar repoUrl={repoUrl} />
            <main className="flex-1">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}