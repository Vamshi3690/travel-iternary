"use client";

import { useMemo, useState } from "react";
import { PLAN_CITIES, type PlanCityOption } from "@/lib/plan-stack-data";

export function StepDestination({
  selectedCity,
  onSelectCity,
}: {
  selectedCity: PlanCityOption | null;
  onSelectCity: (city: PlanCityOption) => void;
}) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return PLAN_CITIES;
    return PLAN_CITIES.filter((city) =>
      `${city.name} ${city.countryName} ${city.region} ${city.tagline}`
        .toLocaleLowerCase()
        .includes(term),
    );
  }, [query]);

  return (
    <div className="ps-step-card">
      <div className="ps-step-intro">
        <p className="eyebrow">STEP 1 OF 4 · DESTINATION</p>
        <h3>Where are we heading?</h3>
        <p>Pick a city to unlock neighborhood clusters, opening-hour checks, and stay-anchored routes.</p>
      </div>

      <label className="ps-search-box">
        <span aria-hidden="true">⌕</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search cities or countries (e.g., Hyderabad, Kyoto, Rome)"
          aria-label="Search destination city or country"
        />
        {query && (
          <button type="button" className="ps-clear-input" onClick={() => setQuery("")} aria-label="Clear search">
            ×
          </button>
        )}
      </label>

      {filtered.length > 0 ? (
        <div className="ps-city-grid">
          {filtered.map((city) => {
            const active = selectedCity?.id === city.id;
            return (
              <button
                key={city.id}
                type="button"
                className={active ? "ps-city-card active" : "ps-city-card"}
                onClick={() => onSelectCity(city)}
              >
                <div className="ps-city-hero" style={{ background: city.gradient }}>
                  <span className="ps-city-flag" aria-hidden="true">{city.countryFlag}</span>
                  {city.isCurated && <span className="ps-city-pill">Flagship Guide</span>}
                  <div className="ps-city-hero-copy">
                    <strong>{city.name}</strong>
                    <small>{city.countryName}</small>
                  </div>
                </div>
                <div className="ps-city-meta">
                  <span className="mono-metric">{city.recommendedDays}d ideal</span>
                  <span className="mono-metric">${city.avgDailyBudgetUsd}/day</span>
                  <span className="ps-city-counts">{city.placesCount} spots · {city.foodCount} food</span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="ps-empty">
          <strong>No matching city found for &ldquo;{query}&rdquo;</strong>
          <p>Start with Hyderabad for the full curated dataset while we expand more cities.</p>
          <button
            type="button"
            className="ps-primary-btn"
            onClick={() => {
              const hyd = PLAN_CITIES[0];
              if (hyd) onSelectCity(hyd);
            }}
          >
            Select Hyderabad
          </button>
        </div>
      )}
    </div>
  );
}
