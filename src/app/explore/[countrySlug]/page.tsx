import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/server/db";
import { getCountryBySlug, listCities } from "@/server/db/repositories/discovery-repository";
import { PopularCitiesGrid } from "@/components/home/PopularCitiesGrid";

export const dynamic = "force-dynamic";

export default async function CountryExplorePage({
  params,
}: {
  params: Promise<{ countrySlug: string }>;
}) {
  const { countrySlug } = await params;
  const db = await getDb();
  const country = await getCountryBySlug(db, countrySlug);

  if (!country) {
    notFound();
  }

  const cities = await listCities(db, { countrySlug });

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
