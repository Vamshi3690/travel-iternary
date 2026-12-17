import { notFound } from "next/navigation";
import { makeMemoryRepository } from "@/server/db/memory";
import { computeStatus } from "@/lib/dates";
import { formatVerification } from "@/lib/dates";
import { BRAND } from "@/lib/brand";
import { GuideHeader } from "@/components/guide/GuideHeader";
import { HeroSection } from "@/components/guide/HeroSection";
import { GuideFilters } from "@/components/guide/GuideFilters";
import { PlaceCardList } from "@/components/guide/PlaceCardList";
import { GuideNote } from "@/components/guide/GuideNote";

export const dynamic = "force-dynamic";

export async function generateStaticParams() {
  return [{ country: "india", state: "telangana", city: "hyderabad" }];
}

export default async function CityGuidePage({
  params,
}: {
  params: Promise<{ country: string; state: string; city: string }>;
}) {
  const { city } = await params;

  const repository = makeMemoryRepository();

  const result = await repository.getPlaceWithSpotsDetails(city);
  if (!result) {
    notFound();
  }

  const { place, spots } = result;

  const enrichedSpots = spots.map((spot) => {
    const status = computeStatus(spot.hoursJson, spot.closedDays);
    const indianAdultCost = spot.costs.find((c: { visitorType: string }) => c.visitorType === "indian_adult");
    const intlAdultCost = spot.costs.find((c: { visitorType: string }) => c.visitorType === "international_adult");
    const minCost = Math.min(
      indianAdultCost?.amountMin ?? Infinity,
      intlAdultCost?.amountMin ?? Infinity,
    );
    const hasAnyCost = spot.costs.length > 0;
    const verification = spot.verifications.length > 0 ? formatVerification(spot.verifications[0].verifiedAt) : null;

    return {
      ...spot,
      status,
      minCost: isFinite(minCost) ? minCost : null,
      hasAnyCost,
      verification,
      currency: spot.costs[0]?.currency ?? "INR",
      distanceKm: null,
    };
  });

  const allVerified = enrichedSpots.every((s) => s.verification?.status === "fresh");
  const latestVerification = enrichedSpots
    .map((s) => s.verification)
    .filter(Boolean)
    .reduce((latest, v) => {
      if (!v) return latest;
      if (!latest) return v;
      return new Date(v.label) > new Date(latest.label) ? v : latest;
    }, null as { label: string; status: string } | null);

  return (
    <main>
      <GuideHeader city={place.name} brand={BRAND} />
      <HeroSection city={place.name} />
      <GuideFilters />
      <p className="result-line" aria-live="polite">
        <span>
          {enrichedSpots.length} of {enrichedSpots.length} places showing
        </span>
        {" · "}
        <span aria-label="View verification source">
          {allVerified
            ? `Verified ${latestVerification?.label ?? ""} — up to date`
            : `Verified ${latestVerification?.label ?? ""} — may be out of date`}
        </span>
      </p>
      <PlaceCardList spots={enrichedSpots} />
      <GuideNote />
    </main>
  );
}
