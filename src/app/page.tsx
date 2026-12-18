import { getOptionalAuthContext } from "@/lib/auth/server";
import { PublicNav } from "@/components/layout/PublicNav";
import { LandingContent } from "@/components/landing/LandingContent";

export default async function LandingPage() {
  const authCtx = await getOptionalAuthContext();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)]">
      <PublicNav isAuthenticated={Boolean(authCtx)} />
      <LandingContent isAuthenticated={Boolean(authCtx)} />
    </div>
  );
}
