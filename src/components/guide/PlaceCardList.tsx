"use client";

import { PlaceCard } from "@/components/guide/PlaceCard";

type SpotForCard = {
  id: string;
  name: string;
  category: string;
  hook: string | null;
  description: string;
  status: { status: string; message: string };
  minCost: number | null;
  hasAnyCost: boolean;
  currency: string;
  verification: { label: string; status: string } | null;
  durationMin: number | null;
  durationMax: number | null;
  distanceKm: number | null;
};

type PlaceCardListProps = {
  spots: SpotForCard[];
};

export function PlaceCardList({ spots }: PlaceCardListProps) {
  return (
    <div className="place-card-list" role="list" aria-label="Places">
      {spots.map((spot) => (
        <PlaceCard key={spot.id} spot={spot} />
      ))}
    </div>
  );
}
