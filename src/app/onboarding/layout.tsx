import { Logo } from "@/components/logo";
import { OnboardingStepper } from "./stepper";

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-zinc-950 light:bg-zinc-50">
      <header className="border-b border-zinc-800 px-6 py-4 light:border-zinc-200">
        <div className="mx-auto flex max-w-2xl items-center gap-2.5">
          <Logo size={20} />
          <span className="text-sm font-semibold tracking-tight">JobEngine setup</span>
        </div>
      </header>
      <OnboardingStepper />
      <main className="mx-auto max-w-2xl px-6 py-10">{children}</main>
    </div>
  );
}
