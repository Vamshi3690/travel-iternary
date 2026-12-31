"use client";

import { useMemo, useState } from "react";
import data from "@/data/hyderabad.json";
import { Button } from "@/components/ui/button";

type Place = (typeof data.places)[number];
type Interest = "mix" | "heritage" | "food" | "outdoors" | "family";

const interests: { id: Interest; label: string; detail: string }[] = [
  { id: "mix", label: "A little of everything", detail: "A varied shortlist from across the guide." },
  { id: "heritage", label: "History & architecture", detail: "Palaces, landmarks, and cultural sites." },
  { id: "food", label: "Food & markets", detail: "Bazaars and places tagged for local food." },
  { id: "outdoors", label: "Parks & outdoors", detail: "Waterfronts, parks, and open-air stops." },
  { id: "family", label: "Family day", detail: "Zoos, attractions, and day-trip ideas." },
];

const fullDayNames = new Set(["Ramoji Film City", "Wonderla Amusement Park", "Ananthagiri Hills & Kotpally Reservoir"]);

function scorePlace(place: Place, interest: Interest) {
  const category = place.category.toLocaleLowerCase();
  const tags = place.tags.join(" ").toLocaleLowerCase();
  if (interest === "heritage") return (category.includes("heritage") ? 5 : 0) + (tags.includes("architecture") || tags.includes("history") ? 2 : 0);
  if (interest === "food") return (category.includes("bazaar") ? 5 : 0) + (tags.includes("food") || tags.includes("market") ? 3 : 0);
  if (interest === "outdoors") return (category.includes("lakes") || category.includes("parks") ? 5 : 0) + (tags.includes("nature") || tags.includes("outdoor") ? 2 : 0);
  if (interest === "family") return (category.includes("theme parks") || category.includes("zoos") ? 5 : 0) + (category.includes("day trips") ? 3 : 0) + (tags.includes("family") ? 2 : 0);
  return 1;
}

export function LocalTripBuilder({ activeDay, tripStopIds, activeDayStopCount, onAddToTrip }: {
  activeDay: number;
  tripStopIds: string[];
  activeDayStopCount: number;
  onAddToTrip: (placeId: string, day: number) => void;
}) {
  const [interest, setInterest] = useState<Interest>("mix");
  const suggestions = useMemo(() => {
    const available = data.places
      .filter((place) => !tripStopIds.includes(place.id))
      .filter((place) => activeDayStopCount === 0 || !fullDayNames.has(place.name))
      .map((place, index) => ({ place, index, score: scorePlace(place, interest) }))
      .sort((a, b) => b.score - a.score || a.index - b.index);

    const selected: Place[] = [];
    const remaining = [...available];
    while (selected.length < 3 && remaining.length) {
      const nextIndex = remaining.findIndex(({ place }) => !selected.some((chosen) => chosen.cluster === place.cluster));
      const [{ place }] = remaining.splice(nextIndex < 0 ? 0 : nextIndex, 1);
      selected.push(place);
    }
    return selected;
  }, [activeDayStopCount, interest, tripStopIds]);

  const currentInterest = interests.find((item) => item.id === interest)!;

  return <section className="trip-builder" aria-labelledby="trip-builder-title">
    <div className="trip-builder-heading">
      <div><p className="eyebrow">A LOCAL PLANNING HELPER</p><h3 id="trip-builder-title">What kind of day sounds good?</h3><p>Choose an interest for a short list drawn from the Hyderabad guide.</p></div>
      <span className="local-only-label"><span aria-hidden="true">✳</span> Uses this guide</span>
    </div>
    <div className="trip-builder-options" role="group" aria-label="Choose a trip interest">
      {interests.map((item) => <Button key={item.id} variant="outline" className={interest === item.id ? "builder-option selected" : "builder-option"} aria-pressed={interest === item.id} onClick={() => setInterest(item.id)}>{item.label}</Button>)}
    </div>
    <div className="trip-builder-results" aria-live="polite">
      <div className="builder-result-heading"><div><strong>{currentInterest.label}</strong><span>{currentInterest.detail}</span></div><span>For Day {activeDay}</span></div>
      {suggestions.length ? <div className="builder-suggestions">{suggestions.map((place) => <article className="builder-suggestion" key={place.id}>
        <div><h4>{place.name}</h4><p>{place.cluster} <span>·</span> {place.recommendedDuration || "Visit length not listed"}</p></div>
        <Button className="builder-add" onClick={() => onAddToTrip(place.id, activeDay)}>Add to Day {activeDay}</Button>
      </article>)}</div> : <p className="builder-empty">Every matching place is already in your trip. Pick another interest or remove a stop to see more ideas.</p>}
      <p className="builder-note">Suggestions use category and tag matches from your supplied list. Confirm current hours and access before you go.</p>
    </div>
  </section>;
}
