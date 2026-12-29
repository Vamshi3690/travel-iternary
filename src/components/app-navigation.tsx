"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { BRAND } from "@/lib/brand";
import { ThemeToggle } from "@/components/theme-toggle";

const tabs = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/plan", label: "Plan", icon: "plan" },
  { href: "/explore", label: "Explore", icon: "explore" },
  { href: "/food", label: "Food", icon: "food" },
  { href: "/stays", label: "Stays", icon: "stays" },
  { href: "/profile", label: "Profile", icon: "profile" },
] as const;

function NavIcon({ name }: { name: string }) {
  const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const icons: Record<string, React.ReactNode> = {
    home: <path d="m3 10 9-7 9 7v10h-7v-7h-4v7H3z" {...stroke} />,
    plan: <><rect x="3" y="5" width="18" height="16" rx="2" {...stroke} /><path d="M7 3v4m10-4v4M3 10h18m-13 4h7" {...stroke} /></>,
    explore: <><circle cx="10.5" cy="10.5" r="7" {...stroke} /><path d="m16 16 5 5m-10.5-14v7m-3.5-3.5h7" {...stroke} /></>,
    food: <path d="M7 3v7m-3-7v4a3 3 0 0 0 6 0V3M7 10v11M17 3v18m0-18c-2 2-3 5-3 8h3" {...stroke} />,
    stays: <><path d="M3 18V7m0 6h18v5M21 13v-2a3 3 0 0 0-3-3h-6v5" {...stroke} /><circle cx="7.5" cy="10.5" r="1.5" {...stroke} /></>,
    profile: <><circle cx="12" cy="8" r="4" {...stroke} /><path d="M4 21v-2a8 8 0 0 1 16 0v2" {...stroke} /></>,
  };
  return <svg className="mobile-nav-icon" viewBox="0 0 24 24" aria-hidden="true">{icons[name]}</svg>;
}

function SidebarToggleIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="M9 4v16" />
      {open ? (
        <path d="m15.5 10-2.5 2 2.5 2" />
      ) : (
        <path d="m13.5 10 2.5 2-2.5 2" />
      )}
    </svg>
  );
}

export function AppNavigation({
  sidebarOpen = true,
  onToggleSidebar,
}: {
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
}) {
  const path = usePathname();
  return <>
    <header className="site-header">
      <div className="header-left-group">
        {onToggleSidebar && (
          <button
            type="button"
            className={sidebarOpen ? "sidebar-toggle-btn active" : "sidebar-toggle-btn"}
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? "Toggle navigation sidebar" : "Open navigation sidebar"}
            aria-expanded={sidebarOpen}
            title="Toggle sidebar"
          >
            <SidebarToggleIcon open={sidebarOpen} />
          </button>
        )}
        <Link className="brand-lockup" href="/" aria-label={`${BRAND} home`}>
          <span className="brand-mark" aria-hidden="true">W</span>
          <span>
            <strong>{BRAND}</strong>
            <small>FIELD NOTES FOR EVERYWHERE</small>
          </span>
        </Link>
      </div>
      <nav aria-label="Main navigation">{tabs.map((tab) => <Link key={tab.href} href={tab.href} aria-current={path === tab.href ? "page" : undefined}>{tab.label}</Link>)}</nav>
      <div className="auth-controls">
        <Show when="signed-out">
          <SignInButton mode="modal">
            <button type="button" className="auth-btn auth-btn-ghost">Sign in</button>
          </SignInButton>
          <SignUpButton mode="modal">
            <button type="button" className="auth-btn auth-btn-primary">Sign up</button>
          </SignUpButton>
        </Show>
        <Show when="signed-in">
          <UserButton />
        </Show>
      </div>
      <ThemeToggle />
    </header>
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">{tabs.map((tab) => <Link key={tab.href} href={tab.href} className={path === tab.href ? "mobile-nav-item active" : "mobile-nav-item"} aria-current={path === tab.href ? "page" : undefined}><NavIcon name={tab.icon} /><span>{tab.label}</span></Link>)}</nav>
  </>;
}
