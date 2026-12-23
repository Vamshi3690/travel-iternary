import Link from "next/link";
import type { Route } from "next";
import type { DiscoveryCountry } from "@/server/db/repositories/discovery-repository";

export function CountryExplorerStrip({ countries }: { countries: DiscoveryCountry[] }) {
  return (
    <section className="discovery-band" aria-labelledby="countries-heading">
      <div className="discovery-band-head">
        <div>
          <p className="eyebrow">BY REGION</p>
          <h2 id="countries-heading">Explore countries</h2>
        </div>
        <span className="mono-metric band-count">{countries.length} destinations</span>
      </div>

      <div className="country-strip" role="list">
        {countries.map((country) => (
          <Link
            key={country.id}
            role="listitem"
            href={`/explore/${country.slug}` as Route}
            className="country-strip-card"
          >
            <div className="country-strip-top">
              <span className="country-flag" aria-hidden="true">{country.flagEmoji}</span>
              <span className="country-region-tag">{country.region}</span>
            </div>
            <h3>{country.name}</h3>
            <p>{country.tagline}</p>
            <span className="mono-metric country-city-count">
              {country.activeCityCount} {country.activeCityCount === 1 ? "active city" : "active cities"} →
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
