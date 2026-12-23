import Link from "next/link";
import type { Route } from "next";
import type { DiscoveryCity } from "@/server/db/repositories/discovery-repository";
import { HeroAttributionBadge } from "@/components/home/HeroAttributionBadge";

export function PopularCitiesGrid({
  cities,
  title = "Popular cities",
  subtitle = "Handpicked destinations with day pacing, budgets, and live place counts.",
}: {
  cities: DiscoveryCity[];
  title?: string;
  subtitle?: string;
}) {
  return (
    <section className="discovery-band" aria-labelledby="popular-cities-heading">
      <div className="discovery-band-head">
        <div>
          <p className="eyebrow">CURATED &amp; GLOBAL</p>
          <h2 id="popular-cities-heading">{title}</h2>
          <p className="band-subtitle">{subtitle}</p>
        </div>
        <span className="mono-metric band-count">{cities.length} cities</span>
      </div>

      <div className="popular-cities-grid">
        {cities.map((city, index) => (
          <Link
            key={city.id}
            href={(city.isCurated ? "/explore" : `/explore/${city.countrySlug}`) as Route}
            className={index === 0 && city.isCurated ? "city-card city-card-featured" : "city-card"}
          >
            <div
              className="city-card-media"
              style={{
                background: city.heroImageUrl ? undefined : city.heroGradient,
              }}
            >
              {city.heroImageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={city.heroImageUrl} alt={`${city.name}, ${city.countryName}`} />
              )}
              <div className="city-card-media-overlay">
                <div className="city-card-badges">
                  {city.isCurated && <span className="city-curated-badge">★ Flagship Guide</span>}
                  <span className="mono-metric city-days-badge">{city.recommendedDays} days</span>
                </div>
                <HeroAttributionBadge username={city.heroCreditUsername} />
              </div>
            </div>

            <div className="city-card-body">
              <div className="city-card-title-row">
                <div>
                  <h3>
                    {city.name}
                    <small>{city.countryFlag} {city.countryName}</small>
                  </h3>
                </div>
                <span className="mono-metric city-budget-badge">
                  ${city.avgDailyBudgetUsd}/day
                </span>
              </div>
              <p className="city-card-tagline">{city.tagline}</p>

              <div className="city-card-metrics mono-metric">
                <span><strong>{city.placesCount}</strong> Places</span>
                <span><strong>{city.foodSpotsCount}</strong> Food Spots</span>
                <span><strong>{city.staysCount}</strong> Stays</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
