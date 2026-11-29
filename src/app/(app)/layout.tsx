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
      <div className="flex min-h-screen flex-1 flex-col lg:ml-[220px]">
        <Topbar repoUrl={repoUrl} />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
