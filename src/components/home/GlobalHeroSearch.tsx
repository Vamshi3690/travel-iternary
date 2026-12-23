"use client";

import Link from "next/link";
import type { Route } from "next";
import { useEffect, useRef, useState } from "react";
import type { DiscoveryCity, DiscoveryCountry } from "@/server/db/repositories/discovery-repository";
import { OnDemandCityTrigger } from "@/components/home/OnDemandCityTrigger";

const VIBE_FILTERS = [
  "Trending Now",
  "Heritage & Culture",
  "Street Food Capitals",
  "Student & Budget",
  "Coastal Escapes",
] as const;

export function GlobalHeroSearch({
  countries,
  cities,
  activeVibe,
  query,
  onQueryChange,
  onVibeChange,
}: {
  countries: DiscoveryCountry[];
  cities: DiscoveryCity[];
  activeVibe: string;
  query: string;
  onQueryChange: (value: string) => void;
  onVibeChange: (vibe: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [remoteResults, setRemoteResults] = useState<{
    countries: DiscoveryCountry[];
    cities: DiscoveryCity[];
  } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(event: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setRemoteResults(null);
      return;
    }
    const timer = window.setTimeout(() => {
      fetch(`/api/discovery/search?q=${encodeURIComponent(trimmed)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data) setRemoteResults(data);
        })
        .catch(() => setRemoteResults(null));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  const trimmed = query.trim();
  const q = trimmed.toLowerCase();
  const suggestions = remoteResults ?? {
    countries: countries.filter((c) => !q || `${c.name} ${c.region}`.toLowerCase().includes(q)),
    cities: cities.filter(
      (c) => !q || `${c.name} ${c.countryName} ${c.stateOrRegion ?? ""}`.toLowerCase().includes(q),
    ),
  };

  const hasMatches = suggestions.countries.length > 0 || suggestions.cities.length > 0;

  return (
    <section className="global-hero" id="home" aria-labelledby="global-hero-title">
      <p className="eyebrow">
        <span /> GLOBAL FIELD GUIDES
      </p>
      <h1 id="global-hero-title">
        Where should your next trip <em>begin?</em>
      </h1>
      <p className="global-hero-sub">
        Discover curated cities, verified local food stops, and clonable routes built by curious travelers.
      </p>

      <div className="global-search-wrap" ref={wrapRef}>
        <label className="global-search-bar" htmlFor="global-destination-search">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="global-search-icon">
            <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="m20 20-3.5-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            id="global-destination-search"
            type="search"
            value={query}
            placeholder="Search a country or city (e.g., Hyderabad, Kyoto, Lisbon…)"
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              onQueryChange(e.target.value);
              setOpen(true);
            }}
          />
          {query && (
            <button
              type="button"
              className="global-search-clear"
              aria-label="Clear search"
              onClick={() => {
                onQueryChange("");
                setRemoteResults(null);
              }}
            >
              ×
            </button>
          )}
        </label>

        {open && trimmed.length > 0 && (
          <div className="global-autocomplete" role="listbox" aria-label="Destination suggestions">
            {suggestions.countries.length > 0 && (
              <div className="autocomplete-group">
                <p className="autocomplete-label">COUNTRIES</p>
                {suggestions.countries.slice(0, 4).map((country) => (
                  <Link
                    key={country.id}
                    href={`/explore/${country.slug}` as Route}
                    className="autocomplete-item"
                    onClick={() => setOpen(false)}
                  >
                    <span>
                      {country.flagEmoji} <strong>{country.name}</strong>
                    </span>
                    <small>{country.activeCityCount} cities · {country.region}</small>
                  </Link>
                ))}
              </div>
            )}

            {suggestions.cities.length > 0 && (
              <div className="autocomplete-group">
                <p className="autocomplete-label">CITIES</p>
                {suggestions.cities.slice(0, 6).map((city) => (
                  <Link
                    key={city.id}
                    href={(city.isCurated ? "/explore" : `/explore/${city.countrySlug}`) as Route}
                    className="autocomplete-item"
                    onClick={() => setOpen(false)}
                  >
                    <span>
                      {city.countryFlag} <strong>{city.name}</strong>, {city.countryName}
                    </span>
                    <small className="mono-metric">{city.recommendedDays}d · ${city.avgDailyBudgetUsd}/day</small>
                  </Link>
                ))}
              </div>
            )}

            {!hasMatches && (
              <div className="autocomplete-empty">
                <OnDemandCityTrigger cityName={trimmed} />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="vibe-pills" role="group" aria-label="Filter cities by travel vibe">
        <button
          type="button"
          className={!activeVibe ? "vibe-pill active" : "vibe-pill"}
          onClick={() => onVibeChange("")}
        >
          All Vibes
        </button>
        {VIBE_FILTERS.map((vibe) => (
          <button
            key={vibe}
            type="button"
            className={activeVibe === vibe ? "vibe-pill active" : "vibe-pill"}
            onClick={() => onVibeChange(activeVibe === vibe ? "" : vibe)}
          >
            {vibe}
          </button>
        ))}
      </div>
    </section>
  );
}
