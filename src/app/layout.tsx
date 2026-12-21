import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { BRAND } from "@/lib/brand";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = {
  title: `${BRAND} — Field guides for curious travelers`,
  description: "Thoughtful field guides to places, with practical details and local cues.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body><header className="site-header">
    <Link className="brand-lockup" href="/" aria-label={`${BRAND} home`}><span className="brand-mark" aria-hidden="true">W</span><span><strong>{BRAND}</strong><small>FIELD NOTES FOR EVERYWHERE</small></span></Link>
    <nav aria-label="Main navigation"><a href="#shortlist">Explore</a><a href="#food">Food</a><a href="#profile">Profile</a><a href="#about">About</a></nav>
    <ThemeToggle />
  </header>{children}</body></html>
}
