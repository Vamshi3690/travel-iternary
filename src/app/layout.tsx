import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { BRAND } from "@/lib/brand";
import { wayfoundClerkAppearance } from "@/lib/clerk-appearance";
import { AppNavigation } from "@/components/app-navigation";
import { TravelExperience } from "@/components/travel-experience";

export const metadata: Metadata = {
  title: `${BRAND} — Field guides for curious travelers`,
  description: "Thoughtful field guides to places, with practical details and local cues.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <ClerkProvider appearance={wayfoundClerkAppearance}>
          <AppNavigation />
          <TravelExperience>{children}</TravelExperience>
        </ClerkProvider>
      </body>
    </html>
  );
}
