import food from "@/data/hyderabad-food.json";

export type ReviewNote = { text: string; source: string };
export type TagSuggestion = { tag: string; evidence: string; source: string };

// Suggestions are reviewable and never replace the guide's dietary or price fields.
const vibeTerms: Record<string, RegExp> = {
  Photogenic: /\b(photogenic|instagrammable|great photos)\b/i,
  Rooftop: /\brooftop\b/i,
  Cozy: /\b(cozy|cosy)\b/i,
  Heritage: /\b(heritage|historic building)\b/i,
  "Outdoor seating": /\b(outdoor seating|open air seating)\b/i,
};

export function suggestFoodTags(spotId: string, reviews: ReviewNote[]): TagSuggestion[] {
  const spot = food.spots.find((item) => item.id === spotId);
  if (!spot) return [];
  const existing = new Set(spot.vibeTags.map((tag) => tag.toLowerCase()));
  return Object.entries(vibeTerms).flatMap(([tag, pattern]) => {
    if (existing.has(tag.toLowerCase())) return [];
    const review = reviews.find((item) => pattern.test(item.text));
    return review ? [{ tag, evidence: review.text.slice(0, 240), source: review.source }] : [];
  });
}
