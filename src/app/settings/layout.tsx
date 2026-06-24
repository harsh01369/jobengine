import { SettingsNav } from "./_components/settings-nav";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="p-6 lg:p-10 max-w-4xl mx-auto">
      <SettingsNav />
      {children}
    </div>
  );
}