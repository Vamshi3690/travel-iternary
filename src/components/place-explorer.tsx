"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import data from "@/data/hyderabad.json";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardDescription, CardFooter, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

type Place = (typeof data.places)[number];
const savedStorageKey = "wayfound-hyderabad-saved";

type PlaceExplorerProps = {
  activeDay: number;
  tripStopIds: string[];
  onAddToTrip: (placeId: string, day: number) => void;
};

function categoryTone(category: string) {
  if (category.startsWith("Heritage")) return "heritage";
  if (category.startsWith("Museums")) return "museum";
  if (category.startsWith("Lakes")) return "nature";
  if (category.startsWith("Temples")) return "spiritual";
  if (category.startsWith("Famous Bazaars")) return "bazaar";
  return "modern";
}

function categoryMark(category: string) {
  if (category.startsWith("Heritage")) return "⌂";
  if (category.startsWith("Museums")) return "▧";
  if (category.startsWith("Lakes")) return "⌁";
  if (category.startsWith("Temples")) return "♧";
  if (category.startsWith("Famous Bazaars")) return "✳";
  if (category.startsWith("Popular Day Trips")) return "↗";
  return "✧";
}

type CommonsPhoto = { thumbnail: string; page: string; title: string };
type CommonsResponse = { query?: { pages?: Record<string, { title?: string; imageinfo?: Array<{ thumburl?: string; descriptionurl?: string }> }> } };
const photoCache = new Map<string, Promise<CommonsPhoto | null>>();

function findCommonsPhoto(placeName: string) {
  const cached = photoCache.get(placeName);
  if (cached) return cached;
  const request = fetch(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(`"${placeName}" Hyderabad`)}&gsrnamespace=6&gsrlimit=5&prop=imageinfo&iiprop=url&iiurlwidth=1200&format=json&origin=*`, { credentials: "omit" })
    .then(async (response): Promise<CommonsPhoto | null> => {
      if (!response.ok) return null;
      const result = await response.json() as CommonsResponse;
      const pages = Object.values(result.query?.pages ?? {});
      const normalizedName = placeName.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
      const nameParts = placeName.toLocaleLowerCase().split(/[^a-z0-9]+/).filter((part) => part.length > 2);
      const matching = pages.find((page) => {
        const title = (page.title ?? "").toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
        return title.includes(normalizedName) || (nameParts.length > 1 && nameParts.every((part) => title.includes(part)));
      });
      const image = matching?.imageinfo?.[0];
      if (!image?.thumburl || !image.descriptionurl) return null;
      return { thumbnail: image.thumburl, page: image.descriptionurl, title: matching?.title ?? placeName };
    })
    .catch(() => null);
  photoCache.set(placeName, request);
  return request;
}

function PlacePhoto({ place }: { place: Place }) {
  const visualRef = useRef<HTMLDivElement>(null);
  const [photo, setPhoto] = useState<CommonsPhoto | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const node = visualRef.current;
    if (!node) return;
    let cancelled = false;
    const load = () => {
      void findCommonsPhoto(place.name).then((result) => {
        if (!cancelled) setPhoto(result);
      });
    };
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          load();
        }
      }, { rootMargin: "240px" });
      observer.observe(node);
      return () => { cancelled = true; observer.disconnect(); };
    }
    load();
    return () => { cancelled = true; };
  }, [place.name]);

  return <div ref={visualRef} className={`place-visual cat-visual-${categoryTone(place.category)}`}>
    {photo && <>
      <Image className={loaded ? "place-photo loaded" : "place-photo"} src={photo.thumbnail} alt="" fill sizes="(max-width: 767px) 100vw, 50vw" unoptimized onLoad={() => setLoaded(true)} onError={() => { setPhoto(null); setLoaded(false); }} />
      <a className="photo-credit" href={photo.page} target="_blank" rel="noreferrer" aria-label={`View photo source and license for ${place.name}`}>Photo source ↗</a>
    </>}
    <span className="place-mark" aria-hidden="true">{categoryMark(place.category)}</span>
    <div className="place-visual-copy"><span>{place.category}</span><h3>{place.name}</h3></div>
  </div>;
}

export function PlaceExplorer({ activeDay, tripStopIds, onAddToTrip }: PlaceExplorerProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All places");
  const [area, setArea] = useState("All areas");
  const [savedOnly, setSavedOnly] = useState(false);
  const [sort, setSort] = useState("curated");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [storageReady, setStorageReady] = useState(false);
  const categories = useMemo(() => Array.from(new Set(data.places.map((place) => place.category))), []);
  const areas = useMemo(() => Array.from(new Set(data.routingClusters.map((cluster) => cluster.Routing_Cluster))), []);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(savedStorageKey) ?? "[]") as unknown;
      if (Array.isArray(saved)) setSavedIds(saved.filter((id): id is string => typeof id === "string"));
    } catch {
      localStorage.removeItem(savedStorageKey);
    }
    setStorageReady(true);
  }, []);

  useEffect(() => {
    if (storageReady) localStorage.setItem(savedStorageKey, JSON.stringify(savedIds));
  }, [savedIds, storageReady]);

  const places = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    const matched = data.places.filter((place) => {
      const categoryMatches = category === "All places" || place.category === category;
      const areaMatches = area === "All areas" || place.cluster === area;
      const savedMatches = !savedOnly || savedIds.includes(place.id);
      const searchable = [place.name, place.category, place.neighborhood, place.cluster, place.description, place.openingHours, place.closedDay, place.recommendedDuration, place.bestTimeOfDay, ...place.tags].join(" ").toLocaleLowerCase();
      return categoryMatches && areaMatches && savedMatches && (!term || searchable.includes(term));
    });
    return sort === "alphabetical" ? [...matched].sort((a, b) => a.name.localeCompare(b.name)) : matched;
  }, [area, category, query, savedIds, savedOnly, sort]);

  function chooseCategory(value: string) {
    setCategory(value);
    setArea("All areas");
    setSavedOnly(false);
  }

  function chooseArea(value: string) {
    setArea(value);
    setCategory("All places");
    setSavedOnly(false);
  }

  function toggleSaved(id: string) {
    setSavedIds((current) => current.includes(id) ? current.filter((savedId) => savedId !== id) : [...current, id]);
  }

  function clearFilters() {
    setQuery("");
    setCategory("All places");
    setArea("All areas");
    setSavedOnly(false);
  }

  return <section className="guide-section" id="shortlist" aria-labelledby="shortlist-title">
    <div className="section-heading"><div><p className="eyebrow">THE HYDERABAD GUIDE</p><h2 id="shortlist-title">Find your next stop.</h2></div><span className="count-pill">{data.places.length} PLACES</span></div>
    <div className="explorer-layout">
      <aside className="guide-sidebar" aria-label="Guide navigation">
        <p className="sidebar-city">HYDERABAD <span>FIELD GUIDE</span></p>
        <SidebarHeading>Plan</SidebarHeading>
        <nav className="sidebar-nav" aria-label="Trip planning">
          <SidebarLink icon="▤" label="Your itinerary" count={tripStopIds.length} href="#itinerary" />
        </nav>
        <SidebarHeading>Explore</SidebarHeading>
        <nav className="sidebar-nav" aria-label="Discover places">
          <SidebarButton icon="⌕" label="All places" count={data.places.length} active={!savedOnly && category === "All places" && area === "All areas"} onClick={clearFilters} />
          <SidebarButton icon="♡" label="Saved places" count={savedIds.length} active={savedOnly} onClick={() => setSavedOnly((current) => !current)} />
        </nav>
        <SidebarHeading>Categories</SidebarHeading>
        <nav className="sidebar-nav" aria-label="Browse by category">
          {categories.map((item) => <SidebarButton key={item} icon="◈" label={item} count={data.places.filter((place) => place.category === item).length} active={category === item} onClick={() => chooseCategory(item)} />)}
        </nav>
        <SidebarHeading>Areas</SidebarHeading>
        <nav className="sidebar-nav area-nav" aria-label="Browse by area">
          {areas.map((item) => <SidebarButton key={item} icon="⌖" label={item} count={data.places.filter((place) => place.cluster === item).length} active={area === item} onClick={() => chooseArea(item)} />)}
        </nav>
        <a className="sidebar-about" href="#about"><span aria-hidden="true">ⓘ</span> About this guide</a>
      </aside>

      <div className="explorer-content">
        <div className="controls">
          <label className="search"><span aria-hidden="true">⌕</span><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search places, moods, neighborhoods" aria-label="Search places, neighborhoods, descriptions and tags" /></label>
          <label className="sort-label">Sort places <NativeSelect className="sort-button" value={sort} onChange={(event) => setSort(event.target.value)}><option value="curated">Workbook order</option><option value="alphabetical">Alphabetical</option></NativeSelect></label>
        </div>
        <div className="chip-wrap"><div className="chips" role="group" aria-label="Filter places by category">
          <Button variant="outline" className={category === "All places" && area === "All areas" && !savedOnly ? "chip active" : "chip"} aria-pressed={category === "All places" && area === "All areas" && !savedOnly} onClick={clearFilters}>All places <span>{data.places.length}</span></Button>
          {categories.map((item) => <Button key={item} variant="outline" className={category === item ? "chip active" : "chip"} aria-pressed={category === item} onClick={() => chooseCategory(item)}>{item} <span>{data.places.filter((place) => place.category === item).length}</span></Button>)}
        </div></div>
        <p className="result-line" aria-live="polite">Showing <strong>{places.length}</strong> of {data.places.length} places <span>·</span> All source details are unverified</p>
        {places.length ? <div className="place-grid">{places.map((place) => <PlaceCard key={place.id} place={place} saved={savedIds.includes(place.id)} inTrip={tripStopIds.includes(place.id)} activeDay={activeDay} onToggleSaved={() => toggleSaved(place.id)} onAddToTrip={() => onAddToTrip(place.id, activeDay)} />)}</div> : <div className="empty-state"><h3>{savedOnly && savedIds.length === 0 ? "No saved places yet" : "No places found"}</h3><p>{savedOnly && savedIds.length === 0 ? "Save a place with the heart button and it will appear here." : "Try another search or clear the active filters."}</p><Button variant="outline" className="reset-button" onClick={clearFilters}>Show all places</Button></div>}
      </div>
    </div>
  </section>;
}

function SidebarHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="sidebar-heading">{children}</h3>;
}

function SidebarButton({ icon, label, count, active, onClick }: { icon: string; label: string; count: number; active: boolean; onClick: () => void }) {
  return <Button variant={active ? "secondary" : "ghost"} className={active ? "sidebar-item active" : "sidebar-item"} aria-current={active ? "page" : undefined} onClick={onClick}>
    <span className="sidebar-item-icon" aria-hidden="true">{icon}</span><span className="sidebar-item-label">{label}</span><span className="sidebar-count">{count}</span>
  </Button>;
}

function SidebarLink({ icon, label, count, href }: { icon: string; label: string; count: number; href: string }) {
  return <a className="sidebar-item sidebar-link" href={href}>
    <span className="sidebar-item-icon" aria-hidden="true">{icon}</span><span className="sidebar-item-label">{label}</span><span className="sidebar-count">{count}</span>
  </a>;
}

function PlaceCard({ place, saved, inTrip, activeDay, onToggleSaved, onAddToTrip }: { place: Place; saved: boolean; inTrip: boolean; activeDay: number; onToggleSaved: () => void; onAddToTrip: () => void }) {
  return <Card as="article" className="place-card">
    <CardHeader className="card-top"><PlacePhoto place={place} /><CardAction><Button variant="outline" size="sm" className={saved ? "save-place saved" : "save-place"} aria-label={saved ? `Remove ${place.name} from saved places` : `Save ${place.name}`} aria-pressed={saved} onClick={onToggleSaved}>{saved ? "♥" : "♡"}<span>{saved ? "Saved" : "Save"}</span></Button></CardAction></CardHeader>
    <CardDescription className="hook">{place.description}</CardDescription>
    <p className="status"><span className="status-dot" />Source hours: {place.openingHours || "Not listed"}</p>
    <div className="place-details">
      <p><span>Neighborhood</span><strong>{place.neighborhood || "Not listed"}</strong></p>
      <p><span>Suggested visit</span><strong>{place.recommendedDuration || "Not listed"}</strong></p>
      <p><span>Best time</span><strong>{place.bestTimeOfDay || "Not listed"}</strong></p>
      <p><span>Closed day / access note</span><strong>{place.closedDay || "Not listed"}</strong></p>
    </div>
    <div className="tag-list" aria-label="Place tags">{place.tags.map((tag) => <Badge variant="outline" className="place-tag" key={tag}>{tag}</Badge>)}</div>
    <p className="verification">Unverified source listing · Price not provided</p>
    <CardFooter><Button variant={inTrip ? "secondary" : "default"} className={inTrip ? "add-trip-button added" : "add-trip-button"} disabled={inTrip} onClick={onAddToTrip}>{inTrip ? `Added to your trip` : `+ Add to Day ${activeDay}`}</Button></CardFooter>
  </Card>;
}
