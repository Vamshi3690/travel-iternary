import { desc, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/server/db/schema";
import { seedCities, seedCountries } from "@/server/db/seed-discovery";

export type DiscoveryCountry = {
  id: string;
  slug: string;
  name: string;
  region: string;
  flagEmoji: string;
  tagline: string;
  isFeatured: boolean;
  heroCreditUsername: string | null;
  activeCityCount: number;
};

export type DiscoveryCity = {
  id: string;
  countryId: string;
  countrySlug: string;
  countryName: string;
  countryFlag: string;
  slug: string;
  name: string;
  stateOrRegion: string | null;
  tagline: string;
  centerLat: number | null;
  centerLng: number | null;
  vibeTags: string[];
  recommendedDays: number;
  avgDailyBudgetUsd: number;
  heroImageUrl: string | null;
  heroCreditUsername: string | null;
  heroGradient: string;
  isCurated: boolean;
  placesCount: number;
  foodSpotsCount: number;
  staysCount: number;
};

export type TrendingTemplate = {
  id: string;
  slug: string | null;
  title: string;
  city: string;
  authorName: string;
  verifiedTrip: boolean;
  cloneCount: number;
  tripSnapshot: {
    name: string;
    startDate: string;
    dayCount: number;
    stops: Array<{ placeId: string; day: number }>;
    stays?: Array<{ id: string; name: string; area: string }>;
  };
};

const CURATED_STARTER_TEMPLATES: TrendingTemplate[] = [
  {
    id: "starter-hyderabad-heritage",
    slug: null,
    title: "3 Days in Old City & Deccan",
    city: "Hyderabad",
    authorName: "Wayfound Editorial",
    verifiedTrip: true,
    cloneCount: 128,
    tripSnapshot: {
      name: "Hyderabad · Heritage & Chai",
      startDate: "2026-12-28",
      dayCount: 3,
      stops: [
        { placeId: "HYD_P01", day: 1 },
        { placeId: "HYD_P02", day: 1 },
        { placeId: "HYD_P03", day: 1 },
        { placeId: "HYD_P04", day: 2 },
        { placeId: "HYD_P05", day: 2 },
        { placeId: "HYD_P07", day: 3 },
      ],
      stays: [{ id: "stay-hyd-1", name: "Taj Falaknuma Area Heritage Stay", area: "Old City" }],
    },
  },
  {
    id: "starter-hyderabad-foodie",
    slug: null,
    title: "48-Hour Biryani & Café Loop",
    city: "Hyderabad",
    authorName: "Deccan Food Notes",
    verifiedTrip: true,
    cloneCount: 94,
    tripSnapshot: {
      name: "Hyderabad · Street Food Run",
      startDate: "2027-01-05",
      dayCount: 2,
      stops: [
        { placeId: "HYD_P01", day: 1 },
        { placeId: "HYD_P06", day: 1 },
        { placeId: "HYD_P08", day: 2 },
        { placeId: "HYD_P12", day: 2 },
      ],
    },
  },
  {
    id: "starter-hyderabad-relaxed",
    slug: null,
    title: "Slow Weekend by Hussain Sagar",
    city: "Hyderabad",
    authorName: "Slow Routes",
    verifiedTrip: true,
    cloneCount: 61,
    tripSnapshot: {
      name: "Hyderabad · Lakes & Museums",
      startDate: "2027-01-12",
      dayCount: 2,
      stops: [
        { placeId: "HYD_P06", day: 1 },
        { placeId: "HYD_P08", day: 1 },
        { placeId: "HYD_P07", day: 2 },
      ],
    },
  },
];

export async function listFeaturedCountries(
  db: NodePgDatabase<typeof schema>,
): Promise<DiscoveryCountry[]> {
  const [countryRows, cityRows] = await Promise.all([
    db.select().from(schema.countries).where(eq(schema.countries.isFeatured, true)),
    db.select({ countryId: schema.cities.countryId }).from(schema.cities),
  ]);

  const counts = new Map<string, number>();
  for (const row of cityRows) {
    counts.set(row.countryId, (counts.get(row.countryId) ?? 0) + 1);
  }

  return countryRows
    .map((country) => ({
      id: country.id,
      slug: country.slug,
      name: country.name,
      region: country.region,
      flagEmoji: country.flagEmoji,
      tagline: country.tagline,
      isFeatured: country.isFeatured,
      heroCreditUsername: country.heroCreditUsername,
      activeCityCount: counts.get(country.id) ?? 0,
    }))
    .sort((a, b) => b.activeCityCount - a.activeCityCount || a.name.localeCompare(b.name));
}

export async function getCountryBySlug(
  db: NodePgDatabase<typeof schema>,
  slug: string,
): Promise<DiscoveryCountry | null> {
  const [country] = await db
    .select()
    .from(schema.countries)
    .where(eq(schema.countries.slug, slug));
  if (!country) return null;

  const cityRows = await db
    .select({ id: schema.cities.id })
    .from(schema.cities)
    .where(eq(schema.cities.countryId, country.id));

  return {
    id: country.id,
    slug: country.slug,
    name: country.name,
    region: country.region,
    flagEmoji: country.flagEmoji,
    tagline: country.tagline,
    isFeatured: country.isFeatured,
    heroCreditUsername: country.heroCreditUsername,
    activeCityCount: cityRows.length,
  };
}

export async function listCities(
  db: NodePgDatabase<typeof schema>,
  filters: { countrySlug?: string; vibe?: string; query?: string } = {},
): Promise<DiscoveryCity[]> {
  const [cityRows, countryRows] = await Promise.all([
    db
      .select()
      .from(schema.cities)
      .orderBy(desc(schema.cities.isCurated), desc(schema.cities.placesCount)),
    db.select().from(schema.countries),
  ]);

  const countryMap = new Map(countryRows.map((c) => [c.id, c]));
  const query = filters.query?.trim().toLowerCase() ?? "";
  const vibe = filters.vibe?.trim().toLowerCase() ?? "";

  return cityRows
    .map((city): DiscoveryCity | null => {
      const country = countryMap.get(city.countryId);
      if (!country) return null;
      return {
        id: city.id,
        countryId: city.countryId,
        countrySlug: country.slug,
        countryName: country.name,
        countryFlag: country.flagEmoji,
        slug: city.slug,
        name: city.name,
        stateOrRegion: city.stateOrRegion,
        tagline: city.tagline,
        centerLat: city.centerLat,
        centerLng: city.centerLng,
        vibeTags: city.vibeTags ?? [],
        recommendedDays: city.recommendedDays,
        avgDailyBudgetUsd: city.avgDailyBudgetUsd,
        heroImageUrl: city.heroImageUrl,
        heroCreditUsername: city.heroCreditUsername,
        heroGradient: city.heroGradient,
        isCurated: city.isCurated,
        placesCount: city.placesCount,
        foodSpotsCount: city.foodSpotsCount,
        staysCount: city.staysCount,
      };
    })
    .filter((city): city is DiscoveryCity => {
      if (!city) return false;
      if (filters.countrySlug && city.countrySlug !== filters.countrySlug) return false;
      if (vibe && !city.vibeTags.some((tag) => tag.toLowerCase() === vibe)) return false;
      if (query) {
        const haystack = `${city.name} ${city.countryName} ${city.stateOrRegion ?? ""} ${city.tagline}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
}

export async function listTrendingTemplates(
  db: NodePgDatabase<typeof schema>,
  limit = 6,
): Promise<TrendingTemplate[]> {
  const rows = await db
    .select()
    .from(schema.diaryEntries)
    .where(eq(schema.diaryEntries.isPublic, true))
    .orderBy(desc(schema.diaryEntries.verifiedTrip), desc(schema.diaryEntries.cloneCount))
    .limit(limit);

  const userTemplates: TrendingTemplate[] = rows
    .filter((row) => row.tripSnapshotJson && row.tripSnapshotJson.stops.length > 0)
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title || row.tripSnapshotJson!.name,
      city: row.city || "Global",
      authorName: row.authorName || "Wayfound Traveler",
      verifiedTrip: row.verifiedTrip,
      cloneCount: row.cloneCount,
      tripSnapshot: row.tripSnapshotJson!,
    }));

  const combined = [...userTemplates, ...CURATED_STARTER_TEMPLATES];
  return combined.slice(0, limit);
}

export async function searchGlobalDiscovery(
  db: NodePgDatabase<typeof schema>,
  query: string,
  vibe?: string,
) {
  const q = query.trim().toLowerCase();
  const [allCountries, matchingCities] = await Promise.all([
    listFeaturedCountries(db),
    listCities(db, { query: q || undefined, vibe: vibe || undefined }),
  ]);

  const matchingCountries = q
    ? allCountries.filter((country) =>
        `${country.name} ${country.region}`.toLowerCase().includes(q),
      )
    : allCountries;

  return {
    countries: matchingCountries,
    cities: matchingCities,
  };
}

/** Static starter fallback when PostgreSQL/Neon is temporarily unreachable (e.g. local DNS drop). */
export function getFallbackDiscoveryData() {
  const counts = new Map<string, number>();
  for (const city of seedCities) {
    counts.set(city.countryId, (counts.get(city.countryId) ?? 0) + 1);
  }

  const countries: DiscoveryCountry[] = seedCountries
    .map((country) => ({
      id: country.id,
      slug: country.slug,
      name: country.name,
      region: country.region,
      flagEmoji: country.flagEmoji ?? "🌍",
      tagline: country.tagline ?? "",
      isFeatured: Boolean(country.isFeatured),
      heroCreditUsername: country.heroCreditUsername ?? null,
      activeCityCount: counts.get(country.id) ?? 0,
    }))
    .sort((a, b) => b.activeCityCount - a.activeCityCount || a.name.localeCompare(b.name));

  const countryMap = new Map(countries.map((c) => [c.id, c]));
  const cities: DiscoveryCity[] = seedCities
    .map((city): DiscoveryCity | null => {
      const country = countryMap.get(city.countryId);
      if (!country) return null;
      return {
        id: city.id,
        countryId: city.countryId,
        countrySlug: country.slug,
        countryName: country.name,
        countryFlag: country.flagEmoji,
        slug: city.slug,
        name: city.name,
        stateOrRegion: city.stateOrRegion ?? null,
        tagline: city.tagline ?? "",
        centerLat: city.centerLat ?? null,
        centerLng: city.centerLng ?? null,
        vibeTags: city.vibeTags ?? [],
        recommendedDays: city.recommendedDays ?? 3,
        avgDailyBudgetUsd: city.avgDailyBudgetUsd ?? 60,
        heroImageUrl: city.heroImageUrl ?? null,
        heroCreditUsername: city.heroCreditUsername ?? null,
        heroGradient: city.heroGradient ?? "linear-gradient(135deg,#352249,#92517a 52%,#df9a68)",
        isCurated: Boolean(city.isCurated),
        placesCount: city.placesCount ?? 0,
        foodSpotsCount: city.foodSpotsCount ?? 0,
        staysCount: city.staysCount ?? 0,
      };
    })
    .filter((city): city is DiscoveryCity => city !== null);

  return {
    countries,
    cities,
    templates: CURATED_STARTER_TEMPLATES,
  };
}
