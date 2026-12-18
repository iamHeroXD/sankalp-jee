"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Target,
  Timer,
  Trophy,
  User,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { AvatarBadge } from "@/components/ui/clay";
import { cn } from "@/lib/utils";
import type { NotificationRecord, Profile } from "@/types/domain";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/focus", label: "Focus Arena", icon: Timer },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/challenges", label: "Challenges", icon: Target },
  { href: "/rooms", label: "Study Rooms", icon: Users },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/settings", label: "Settings", icon: Settings },
];

const MOBILE_TABS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/focus", label: "Focus", icon: Timer },
  { href: "/leaderboard", label: "Ranks", icon: Trophy },
  { href: "/rooms", label: "Rooms", icon: Users },
  { href: "/analytics", label: "Stats", icon: BarChart3 },
];

export function AppShell({
  profile,
  children,
}: {
  profile: Profile;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetch("/api/notifications")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (mounted && data?.notifications) {
          setNotifications(data.notifications);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [pathname]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markNotificationsRead = async () => {
    setNotifOpen((prev) => !prev);
    if (unreadCount > 0) {
      await fetch("/api/notifications", { method: "PATCH" }).catch(() => {});
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-[var(--clay-border)] bg-[var(--bg-primary)]/92 backdrop-blur-md">
        <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="clay-button flex h-9 w-9 items-center justify-center rounded-xl lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <BrandLogo href="/dashboard" />
          </div>

          <div className="flex items-center gap-3">
            <div className="clay-inset hidden items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold sm:flex">
              <Flame className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>{profile.current_streak}d streak</span>
              <span className="text-[var(--text-secondary)]">•</span>
              <span className="font-mono text-[var(--accent)]">{profile.total_xp} XP</span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={markNotificationsRead}
                aria-label="Notifications"
                className="clay-button relative flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-[var(--accent-contrast)]">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="clay-elevated absolute right-0 mt-2 w-80 p-4 z-50">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      Notifications
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)] py-4 text-center">
                      No recent alerts. Complete a focus session or challenge to earn XP.
                    </p>
                  ) : (
                    <ul className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {notifications.slice(0, 8).map((n) => (
                        <li key={n.id} className="clay-inset rounded-xl p-2.5 text-xs">
                          <div className="font-semibold text-[var(--text-primary)]">{n.title}</div>
                          <div className="mt-0.5 text-[var(--text-secondary)]">{n.body}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <ThemeToggle />

            <Link
              href="/profile"
              className="flex items-center gap-2 rounded-xl p-1 transition-opacity hover:opacity-90"
              title={profile.display_name || profile.username}
            >
              <AvatarBadge name={profile.display_name || profile.username} size="sm" />
              <span className="hidden text-sm font-medium text-[var(--text-primary)] md:inline">
                @{profile.username}
              </span>
            </Link>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-[var(--clay-border)] bg-[var(--bg-secondary)]/55 p-4 lg:flex lg:flex-col lg:justify-between">
          <nav className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
                    active
                      ? "clay-elevated text-[var(--accent)] font-semibold"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface)]/70 hover:text-[var(--text-primary)]"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="space-y-3 pt-4 border-t border-[var(--clay-border)]">
            <div className="clay-inset rounded-xl p-3">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                Rank Tier
              </div>
              <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                {profile.level}
              </div>
              <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Daily goal: {profile.daily_target_minutes} min
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="clay-button flex w-full items-center justify-center gap-2 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--error)] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
            </button>
          </div>
        </aside>

        {/* Mobile/Tablet Slide-over Drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              onClick={() => setDrawerOpen(false)}
            />
            <div className="clay-elevated relative z-10 flex h-full w-72 flex-col justify-between rounded-none rounded-r-3xl p-5">
              <div>
                <div className="mb-6 flex items-center justify-between">
                  <BrandLogo href="/dashboard" />
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="clay-button flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer"
                    aria-label="Close navigation menu"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <nav className="space-y-1.5">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setDrawerOpen(false)}
                        className={cn(
                          "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium",
                          active
                            ? "clay-surface text-[var(--accent)] font-semibold"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="clay-button flex w-full items-center justify-center gap-2 py-2.5 text-xs font-semibold cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--clay-border)] bg-[var(--surface)]/95 backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-5 gap-1 px-2 py-2">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors",
                  active
                    ? "text-[var(--accent)] font-semibold bg-[var(--bg-secondary)]"
                    : "text-[var(--text-secondary)]"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
