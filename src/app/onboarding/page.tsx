import { redirect } from "next/navigation";
import { requireAuthenticatedContext } from "@/lib/auth/server";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { OnboardingForm } from "@/components/onboarding/OnboardingForm";

export default async function OnboardingPage() {
  const ctx = await requireAuthenticatedContext();
  if (ctx.profile?.onboarding_completed) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)]">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <BrandLogo href="/" />
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <OnboardingForm
          username={ctx.profile?.username ?? "aspirant"}
          initialDisplayName={ctx.profile?.display_name ?? ""}
          initialTheme={ctx.profile?.preferred_theme ?? "dark"}
        />
      </main>
    </div>
  );
}
