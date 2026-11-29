import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { prisma } from "@/lib/db";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await prisma.userProfile
    .findFirst({ orderBy: { createdAt: "asc" } })
    .catch(() => null);
  const repoUrl = process.env.NEXT_PUBLIC_REPO_URL;

  return (
    <div className="flex min-h-screen">
      <Sidebar
        userName={profile ? `${profile.firstName} ${profile.lastName}` : undefined}
        userEmail={profile?.email}
      />
      {/* min-w-0 on both flex items below: without it, a flex item's
          default min-width is its content's min-content size, so any
          descendant with long nowrap/truncate text (a long job title,
          a messy location string) silently stretches this whole column
          wider than the viewport instead of letting truncate clip it. */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:ml-[220px]">
        <Topbar repoUrl={repoUrl} />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
