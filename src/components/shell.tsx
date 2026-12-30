"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth, useRequireAuth } from "@/lib/auth";
import { Icon, type IconName } from "./icons";
import { Avatar, Loading, Logo } from "./ui";

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  match: (path: string) => boolean;
}

export function AppShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  const checking = useRequireAuth();
  const { user, logout } = useAuth();
  const pathname = usePathname() || "";
  const router = useRouter();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api
      .notifications()
      .then((list) => {
        if (!cancelled) setUnread(list.filter((n) => !n.read).length);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user, pathname]);

  if (checking || !user) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 py-10">
        <Loading label="Opening Kovimera…" />
      </main>
    );
  }

  const profileHref = `/profile/${user.username}`;
  const nav: NavItem[] = [
    { href: "/home", label: "Home", icon: "home", match: (p) => p.startsWith("/home") },
    {
      href: "/learn",
      label: "Learn",
      icon: "map",
      match: (p) => p.startsWith("/learn") || p.startsWith("/lesson"),
    },
    { href: "/explore", label: "Explore", icon: "compass", match: (p) => p.startsWith("/explore") },
    {
      href: "/notifications",
      label: "Notifications",
      icon: "bell",
      match: (p) => p.startsWith("/notifications"),
    },
    { href: profileHref, label: "Profile", icon: "user", match: (p) => p === profileHref },
    { href: "/settings", label: "Settings", icon: "settings", match: (p) => p.startsWith("/settings") },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line px-4 py-6 lg:flex">
        <Link href="/home" aria-label="Kovimera home" className="px-2">
          <Logo size={40} withWordmark />
        </Link>

        <nav className="mt-8 space-y-1" aria-label="Main">
          {nav.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex items-center gap-3 rounded-2xl px-3.5 py-3 text-[15px] font-bold transition ${
                  active ? "bg-teal/15 text-teal" : "text-muted hover:bg-card hover:text-ink"
                }`}
              >
                <Icon name={item.icon} size={23} />
                {item.label}
                {item.label === "Notifications" && unread > 0 && (
                  <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-rose px-1 text-[11px] font-extrabold text-white">
                    {unread}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <Link
          href="/create"
          className="mt-5 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-teal to-teal-dark px-4 py-3.5 text-[15px] font-extrabold text-[#03211c] shadow-[0_14px_30px_rgba(45,212,191,0.3)] transition active:scale-[0.98]"
        >
          <Icon name="plus" size={20} /> Share your proof
        </Link>

        <div className="mt-auto rounded-2xl border border-line bg-card p-3.5">
          <Link href={profileHref} className="flex items-center gap-3">
            <Avatar name={user.name} username={user.username} avatarUrl={user.avatarUrl} avatarColor={user.avatarColor} size={40} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-extrabold">{user.name}</span>
              <span className="block truncate text-xs text-faint">
                Level {user.level} · {user.xp.toLocaleString()} XP · {user.streak}d streak
              </span>
            </span>
          </Link>
          <button
            onClick={() => {
              logout();
              router.replace("/");
            }}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-line-2 px-3 py-2.5 text-sm font-bold text-muted transition hover:text-ink active:scale-[0.98]"
          >
            <Icon name="logout" size={17} /> Log out
          </button>
        </div>
      </aside>

      {/* Content */}
      <main className={`min-w-0 flex-1 px-4 pb-28 pt-5 sm:px-6 lg:pb-12 lg:pt-8 ${wide ? "" : ""}`}>
        <div className={wide ? "mx-auto w-full max-w-3xl" : "mx-auto w-full max-w-2xl"}>{children}</div>
      </main>

      {/* Mobile bottom nav */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-[rgba(7,18,34,0.94)] pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        aria-label="Main"
      >
        <div className="mx-auto flex max-w-lg items-start px-2 pt-2">
          <MobileItem href="/home" label="Home" icon="home" active={pathname.startsWith("/home")} />
          <MobileItem
            href="/learn"
            label="Learn"
            icon="map"
            active={pathname.startsWith("/learn") || pathname.startsWith("/lesson")}
          />
          <Link
            href="/create"
            aria-label="Create post"
            className="-mt-4 grid h-14 w-14 shrink-0 place-items-center rounded-[18px] border-[3px] border-navy bg-gradient-to-br from-teal to-teal-dark text-[#03211c] shadow-[0_14px_30px_rgba(45,212,191,0.4)] transition active:scale-95"
          >
            <Icon name="plus" size={27} />
          </Link>
          <MobileItem href="/explore" label="Explore" icon="compass" active={pathname.startsWith("/explore")} />
          <MobileItem href={profileHref} label="Profile" icon="user" active={pathname === profileHref} />
        </div>
      </nav>
    </div>
  );
}

function MobileItem({
  href,
  label,
  icon,
  active,
}: {
  href: string;
  label: string;
  icon: IconName;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative flex min-h-14 flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold ${
        active ? "text-teal" : "text-faint"
      }`}
    >
      {active && <span className="absolute -top-2 h-[3px] w-7 rounded-full bg-teal" />}
      <Icon name={icon} size={25} />
      {label}
    </Link>
  );
}

/** Top bar used inside app pages on mobile (logo + search + notifications). */
export function MobileTopBar() {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let cancelled = false;
    api
      .notifications()
      .then((list) => {
        if (!cancelled) setUnread(list.filter((n) => !n.read).length);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  return (
    <div className="mb-4 flex items-center gap-2.5 lg:hidden">
      <Logo size={38} withWordmark />
      <div className="flex-1" />
      <Link
        href="/explore"
        aria-label="Search"
        className="grid h-10 w-10 place-items-center rounded-full border border-line bg-card"
      >
        <Icon name="search" size={20} />
      </Link>
      <Link
        href="/notifications"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative grid h-10 w-10 place-items-center rounded-full border border-line bg-card"
      >
        <Icon name="bell" size={20} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-navy bg-rose px-0.5 text-[10px] font-extrabold text-white">
            {unread}
          </span>
        )}
      </Link>
    </div>
  );
}
