import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function OnboardingWelcomePage() {
  return (
    <div className="text-center">
      <h1 className="text-2xl font-bold tracking-tight">Let&apos;s set up your profile</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500">
        Five short steps so JobEngine knows what you want, what you&apos;re good at, and has
        real work to reference in cover letters. Takes about five minutes. You can change
        anything later in Settings.
      </p>
      <Link href="/onboarding/profile" className={buttonVariants({ className: "mt-6" })}>
        Get started <ArrowRight size={15} />
      </Link>
      <p className="mt-4 text-xs text-zinc-600 light:text-zinc-400">
        In a hurry?{" "}
        <Link href="/" className="text-zinc-400 underline-offset-2 hover:underline light:text-zinc-600">
          Skip to the dashboard
        </Link>{" "}
        and fill this in from Settings whenever you want.
      </p>
    </div>
  );
}
