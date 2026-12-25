import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/server/db";
import {
  getCountryBySlug,
  getFallbackDiscoveryData,
  listCities,
} from "@/server/db/repositories/discovery-repository";
import { logger } from "@/server/lib/logger";
import { PopularCitiesGrid } from "@/components/home/PopularCitiesGrid";

export const dynamic = "force-dynamic";

export default async function CountryExplorePage({
  params,
}: {
  params: Promise<{ countrySlug: string }>;
}) {
  const { countrySlug } = await params;
  let country = null;
  let cities: Awaited<ReturnType<typeof listCities>> = [];

  try {
    const db = await getDb();
    country = await getCountryBySlug(db, countrySlug);
    if (country) {
      cities = await listCities(db, { countrySlug });
    }
  } catch (err) {
    logger.warn({ err, countrySlug }, "Neon unreachable on country explore SSR; using fallback");
    const fallback = getFallbackDiscoveryData();
    country = fallback.countries.find((item) => item.slug === countrySlug) ?? null;
    cities = fallback.cities.filter((item) => item.countrySlug === countrySlug);
  }

  if (!country) {
    notFound();
  }

  return (
    <main className="country-explore-page">
      <Link href="/" className="text-link">← All destinations</Link>

      <header className="country-explore-hero">
        <div className="country-strip-top">
          <span className="country-flag-lg" aria-hidden="true">{country.flagEmoji}</span>
          <span className="country-region-tag">{country.region}</span>
        </div>
        <h1>{country.name}</h1>
        <p className="intro">{country.tagline}</p>
      </header>

      <PopularCitiesGrid
        cities={cities}
        title={`Cities in ${country.name}`}
        subtitle={`${cities.length} ${cities.length === 1 ? "destination" : "destinations"} ready to explore and plan.`}
      />
    </main>
  );
}
