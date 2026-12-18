import Link from "next/link";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

export function PublicNav({ isAuthenticated = false }: { isAuthenticated?: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--clay-border)] bg-[var(--bg-primary)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <BrandLogo href="/" />

        <nav className="hidden items-center gap-6 md:flex">
          <Link
            href="/#how-it-works"
            className="text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            How it works
          </Link>
          <Link
            href="/#focus-preview"
            className="text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            Focus Arena
          </Link>
          <Link
            href="/leaderboard"
            className="text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            Leaderboard
          </Link>
          <Link
            href="/#analytics-preview"
            className="text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            Analytics
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          {isAuthenticated ? (
            <Link href="/dashboard" className="clay-button-accent px-4 py-2 text-sm font-semibold">
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="clay-button hidden px-4 py-2 text-sm font-semibold sm:inline-flex"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="clay-button-accent px-4 py-2 text-sm font-semibold"
              >
                Start journey
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
