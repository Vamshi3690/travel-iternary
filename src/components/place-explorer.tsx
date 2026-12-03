"use client";

import { useMemo, useState } from "react";
import data from "@/data/hyderabad.json";

type Place = (typeof data.places)[number];

export function PlaceExplorer() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All places");
  const [sort, setSort] = useState("curated");
  const categories = useMemo(() => Array.from(new Set(data.places.map((place) => place.category))), []);
  const places = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    const matched = data.places.filter((place) => {
      const categoryMatches = category === "All places" || place.category === category;
      const searchable = [place.name, place.category, place.neighborhood, place.cluster, place.description, place.openingHours, place.closedDay, place.recommendedDuration, place.bestTimeOfDay, ...place.tags].join(" ").toLocaleLowerCase();
      return categoryMatches && (!term || searchable.includes(term));
    });
    return sort === "alphabetical" ? [...matched].sort((a, b) => a.name.localeCompare(b.name)) : matched;
  }, [category, query, sort]);

  return <section className="guide-section" id="shortlist" aria-labelledby="shortlist-title">
    <div className="section-heading"><div><p className="eyebrow">THE HYDERABAD GUIDE</p><h2 id="shortlist-title">Find your next stop.</h2></div><span className="count-pill">{data.places.length} PLACES</span></div>
    <div className="controls">
      <label className="search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search places, moods, neighborhoods" aria-label="Search places, neighborhoods, descriptions and tags" /></label>
      <label className="sort-label">Sort places <select className="sort-button" value={sort} onChange={(event) => setSort(event.target.value)}><option value="curated">Workbook order</option><option value="alphabetical">Alphabetical</option></select></label>
    </div>
    <div className="chip-wrap"><div className="chips" role="group" aria-label="Filter places by category">
      <button type="button" className={category === "All places" ? "chip active" : "chip"} aria-pressed={category === "All places"} onClick={() => setCategory("All places")}>All places <span>{data.places.length}</span></button>
      {categories.map((item) => <button key={item} type="button" className={category === item ? "chip active" : "chip"} aria-pressed={category === item} onClick={() => setCategory(item)}>{item} <span>{data.places.filter((place) => place.category === item).length}</span></button>)}
    </div></div>
    <p className="result-line" aria-live="polite">Showing <strong>{places.length}</strong> of {data.places.length} places <span>·</span> All source details are unverified</p>
    {places.length ? <div className="place-grid">{places.map((place) => <PlaceCard key={place.id} place={place} />)}</div> : <div className="empty-state"><h3>No places found</h3><p>Try another search or clear the category filter.</p><button type="button" className="reset-button" onClick={() => { setQuery(""); setCategory("All places"); }}>Clear search and filters</button></div>}
  </section>;
}

function PlaceCard({ place }: { place: Place }) {
  return <article className="place-card">
    <div className="card-top"><span className="category">{place.category}</span><span className="source-id">{place.id}</span></div>
    <h3>{place.name}</h3>
    <p className="hook">{place.description}</p>
    <p className="status"><span className="status-dot" />Source hours: {place.openingHours || "Not listed"}</p>
    <div className="place-details">
      <p><span>Neighborhood</span><strong>{place.neighborhood || "Not listed"}</strong></p>
      <p><span>Suggested visit</span><strong>{place.recommendedDuration || "Not listed"}</strong></p>
      <p><span>Best time</span><strong>{place.bestTimeOfDay || "Not listed"}</strong></p>
      <p><span>Closed day / access note</span><strong>{place.closedDay || "Not listed"}</strong></p>
    </div>
    <div className="tag-list" aria-label="Place tags">{place.tags.map((tag) => <span className="place-tag" key={tag}>{tag}</span>)}</div>
    <p className="verification">Unverified source listing · Price not provided</p>
  </article>;
}
