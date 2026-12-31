import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import { StaysExplorer } from "@/components/stays-explorer";

export const metadata: Metadata = {
  title: `Stays — ${BRAND}`,
  description: "Pin a hotel, boutique stay, or budget hostel as your daily route anchor.",
};

export default function StaysPage() {
  return <StaysExplorer />;
}
