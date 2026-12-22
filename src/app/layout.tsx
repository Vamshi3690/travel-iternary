import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";
import "./globals.css";
import { BRAND } from "@/lib/brand";
import { AppNavigation } from "@/components/app-navigation";
import { TravelExperience } from "@/components/travel-experience";

export const metadata: Metadata = {
  title: `${BRAND} — Field guides for curious travelers`,
  description: "Thoughtful field guides to places, with practical details and local cues.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ClerkProvider appearance={{ theme: shadcn }}>
          <AppNavigation />
          <TravelExperience>{children}</TravelExperience>
        </ClerkProvider>
      </body>
    </html>
  );
}
