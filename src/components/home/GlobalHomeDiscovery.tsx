"use client";

import { useMemo, useState } from "react";
import type {
  DiscoveryCity,
  DiscoveryCountry,
  TrendingTemplate,
} from "@/server/db/repositories/discovery-repository";
import { GlobalHeroSearch } from "@/components/home/GlobalHeroSearch";
import { HomePlanIntake } from "@/components/home/HomePlanIntake";
import { CountryExplorerStrip } from "@/components/home/CountryExplorerStrip";
import { PopularCitiesGrid } from "@/components/home/PopularCitiesGrid";
import { TrendingTemplatesCarousel } from "@/components/home/TrendingTemplatesCarousel";
import { OnDemandCityTrigger } from "@/components/home/OnDemandCityTrigger";

export function GlobalHomeDiscovery({
  countries,
  cities,
  templates,
}: {
  countries: DiscoveryCountry[];
  cities: DiscoveryCity[];
  templates: TrendingTemplate[];
}) {
  const [query, setQuery] = useState("");
  const [activeVibe, setActiveVibe] = useState("");

  const filteredCities = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cities.filter((city) => {
      if (activeVibe && !city.vibeTags.includes(activeVibe)) return false;
      if (!q) return true;
      return `${city.name} ${city.countryName} ${city.stateOrRegion ?? ""} ${city.tagline}`
        .toLowerCase()
        .includes(q);
    });
  }, [activeVibe, cities, query]);

  return (
    <div className="global-home">
      <GlobalHeroSearch
        countries={countries}
        cities={cities}
        activeVibe={activeVibe}
        query={query}
        onQueryChange={setQuery}
        onVibeChange={setActiveVibe}
      />

      <HomePlanIntake />

      <CountryExplorerStrip countries={countries} />

      {filteredCities.length > 0 ? (
        <PopularCitiesGrid
          cities={filteredCities}
          title={activeVibe ? `${activeVibe}` : "Popular cities"}
          subtitle={
            query.trim()
              ? `Showing matches for “${query.trim()}”.`
              : "Handpicked destinations with day pacing, budgets, and live place counts."
          }
        />
      ) : (
        <section className="discovery-band">
          <OnDemandCityTrigger cityName={query.trim() || activeVibe || "this city"} />
        </section>
      )}

      <TrendingTemplatesCarousel templates={templates} />

      <aside className="guide-note" id="about">
        <span className="note-icon" aria-hidden="true">✳</span>
        <div>
          <p className="eyebrow">A NOTE FROM THE GUIDE</p>
          <p>
            Hyderabad is our flagship curated city with full places, food spots, and itinerary
            planning. Global destination previews and budgets are starter references while
            community travelogues grow — always confirm hours, entry rules, and prices before visiting.
          </p>
        </div>
      </aside>
      <footer>
        <span>Wayfound Guides</span>
        <span>
          {countries.length} countries · {cities.length} cities · {templates.length} clonable routes
        </span>
      </footer>
    </div>
  );
}
