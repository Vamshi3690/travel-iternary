"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import data from "@/data/hyderabad.json";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardHeader } from "@/components/ui/card";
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

const placeIcons: Record<string, string> = {
  HYD001: "minaret", HYD002: "mosque", HYD003: "palace", HYD004: "haveli", HYD005: "palace-star", HYD006: "fort", HYD007: "tomb", HYD008: "tomb-lattice", HYD009: "pavilion", HYD010: "spanish-mosque",
  HYD011: "museum-art", HYD012: "urn", HYD013: "atom", HYD014: "car", HYD015: "crafts", HYD016: "craft-home", HYD017: "theater",
  HYD018: "buddha", HYD019: "fountain", HYD020: "garden", HYD021: "birds", HYD022: "promenade", HYD023: "bridge", HYD024: "forest", HYD025: "lotus", HYD026: "leaf", HYD027: "reservoir", HYD028: "garden-gate",
  HYD029: "temple", HYD030: "temple-flag", HYD031: "temple-sun", HYD032: "conch", HYD033: "pilgrim", HYD034: "hill-temple", HYD035: "wheel", HYD036: "cathedral", HYD037: "basilica",
  HYD038: "film", HYD039: "paw", HYD040: "snow", HYD041: "slide", HYD042: "ferris", HYD043: "equality", HYD044: "memorial", HYD045: "deer",
  HYD046: "bangles", HYD047: "clocktower", HYD048: "spice", HYD049: "market", HYD050: "mountain", HYD051: "hillfort", HYD052: "shrine", HYD053: "sanctuary",
};

function PlaceIcon({ placeId }: { placeId: string }) {
  const icon = placeIcons[placeId] ?? "landmark";
  const line = { fill: "none", stroke: "currentColor", strokeWidth: 2.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const roof = <path d="M8 23 24 9l16 14M12 22v20h24V22M19 42V28h10v14" {...line} />;
  let art: React.ReactNode;

  switch (icon) {
    case "minaret": art = <><path d="M24 5v5m-4 3h8l-1 6h-6l-1-6Zm-2 9h12l-1 7H19l-1-7Zm-3 10h18v7H15zM12 42h24" {...line} /><path d="M24 14v1m0 8v1m0 8v1" {...line} /></>; break;
    case "mosque": case "spanish-mosque": art = <><path d="M7 42h34M10 39V23h7v16m20 0V23h7v16M9 22l4-6 4 6m20 0 4-6 4 6M17 39V26a7 7 0 0 1 14 0v13m-14-13h14M24 15V8m-3 3h6" {...line} /><path d="M20 39v-7a4 4 0 0 1 8 0v7" {...line} /></>; break;
    case "palace": case "palace-star": case "haveli": art = <><path d="M7 42h34M10 39V22l7-6 7 6 7-6 7 6v17M14 26h4m-4 6h4m6-6h4m-4 6h4m6-6h4m-4 6h4M21 42V34h6v8" {...line} />{icon === "palace-star" && <path d="m24 4 1.5 4.5L30 10l-4.5 1.5L24 16l-1.5-4.5L18 10l4.5-1.5z" {...line} />}{icon === "haveli" && <path d="M7 22h34M10 19V11h7v5m20 3v-8h-7v5" {...line} />}</>; break;
    case "fort": case "hillfort": art = <><path d="M7 42h34V21h-6v5h-6v-5h-9v5h-7v-5H7zM10 21v-7h7v7m10 0v-7h7v7M13 32h5m8 0h5m-12 10V34h8v8" {...line} />{icon === "hillfort" && <path d="m5 22 8-10 7 7 7-11 12 14" {...line} />}</>; break;
    case "tomb": case "tomb-lattice": art = <><path d="M8 42h32M11 39V24h26v15M9 24l15-14 15 14M20 39V29a4 4 0 0 1 8 0v10M7 42h34" {...line} />{icon === "tomb-lattice" ? <path d="M14 27v9m6-9v9m8-9v9m6-9v9M14 29h20m-20 5h20" {...line} /> : <path d="M24 10V6m-2 0h4" {...line} />}</>; break;
    case "pavilion": art = <><path d="m6 22 18-13 18 13M9 23h30M12 23v16m8-16v16m8-16v16m8-16v16M8 40h32M5 44h38" {...line} /></>; break;
    case "museum-art": art = <><path d="M6 19 24 8l18 11M9 21h30M11 22v17m8-17v17m10-17v17m8-17v17M7 41h34" {...line} /><circle cx="24" cy="29" r="4" {...line} /></>; break;
    case "urn": art = <><path d="M18 10h12m-10 0v5c0 3-5 6-5 12a9 9 0 0 0 18 0c0-6-5-9-5-12v-5M15 28h18M18 34h12M20 6h8" {...line} /></>; break;
    case "atom": art = <><circle cx="24" cy="24" r="3" {...line} /><ellipse cx="24" cy="24" rx="19" ry="8" {...line} /><ellipse cx="24" cy="24" rx="19" ry="8" transform="rotate(60 24 24)" {...line} /><ellipse cx="24" cy="24" rx="19" ry="8" transform="rotate(120 24 24)" {...line} /></>; break;
    case "car": art = <><path d="m10 29 3-10h22l5 10v9H9v-9Zm3 0h23M15 19l3-6h12l5 6" {...line} /><circle cx="16" cy="38" r="3" {...line} /><circle cx="33" cy="38" r="3" {...line} /></>; break;
    case "crafts": case "craft-home": art = <><path d="m7 20 17-11 17 11v22H7zM17 42V27h14v15M13 23h4m13 0h4" {...line} />{icon === "crafts" && <><path d="M17 16v4m7-8v8m7-5v5" {...line} /><circle cx="17" cy="23" r="2" {...line} /><circle cx="31" cy="23" r="2" {...line} /></>}</>; break;
    case "theater": art = <><path d="M8 11h28v22H8zM36 17h5v23H17v-7" {...line} /><path d="M16 19c2 3 5 3 7 0m4 0c2 3 5 3 7 0M17 28h1m12 0h1" {...line} /></>; break;
    case "buddha": art = <><path d="M24 8c-5 0-8 4-8 8 0 3 2 5 4 6-5 2-8 7-8 13h24c0-6-3-11-8-13 2-1 4-3 4-6 0-4-3-8-8-8Zm-3 13h6m-10 6 7 4 7-4m-15 6h16" {...line} /><path d="M21 13h.1m6 0h.1" {...line} /></>; break;
    case "fountain": art = <><path d="M9 36h30M12 36l3 6h18l3-6M24 36V21m-8 15c0-6 3-9 8-9s8 3 8 9M14 18c0-4 3-6 3-9m14 9c0-4-3-6-3-9" {...line} /></>; break;
    case "garden": case "garden-gate": case "forest": art = <><path d="M7 42h34M12 39V23h24v16M16 39V29m16 10V29M24 39V25" {...line} /><path d="M24 24c-8-1-10-8-7-12 7 0 10 5 7 12Zm0 0c1-8 7-11 12-8 0 6-5 10-12 8Z" {...line} />{icon === "forest" && <path d="M12 25 7 33h6l-4 6h12m19-16 5 8h-6l4 6H31" {...line} />}{icon === "garden-gate" && <path d="M10 23v-7h8v7m16 0v-7h8v7" {...line} />}</>; break;
    case "birds": case "sanctuary": art = <><path d="M8 35c5-2 8-8 13-8 4 0 6 4 10 4 4 0 6-3 11-7-1 8-6 13-13 13H8Z" {...line} /><path d="M19 27c2-5 7-8 13-8-2 5-5 8-10 9m-4 10v5m8-5v5" {...line} /><circle cx="32" cy="22" r=".8" fill="currentColor" /></>; break;
    case "promenade": case "reservoir": art = <><path d="M7 17h34M10 23c4-4 7 4 11 0s7 4 11 0 7 4 10 0M10 31c4-4 7 4 11 0s7 4 11 0 7 4 10 0M10 39c4-4 7 4 11 0s7 4 11 0 7 4 10 0" {...line} />{icon === "promenade" && <path d="M12 17V9h24v8M16 9V6m16 3V6" {...line} />}</>; break;
    case "bridge": art = <><path d="M6 38h36M9 36V22m9 14V18m12 18V18m9 18V22M7 22c9 0 9-9 17-9s8 9 17 9M14 27h20" {...line} /></>; break;
    case "lotus": case "leaf": art = <><path d="M24 42V24m0 13c-8 1-14-3-15-10 7-1 13 2 15 10Zm0-7c-1-8 3-14 10-16 2 7-2 13-10 16Zm0 1c5-7 11-8 17-4-3 7-9 9-17 4Z" {...line} />{icon === "lotus" && <path d="M24 23c-3-8-1-13 0-16 4 6 5 11 0 16Zm-1 2c-7-6-12-6-16-5 4 7 9 9 16 5Zm2 0c7-6 12-6 16-5-4 7-9 9-16 5Z" {...line} />}</>; break;
    case "temple": case "temple-flag": case "temple-sun": case "hill-temple": case "shrine": art = <><path d="M7 42h34M11 39V23h26v16M8 22h32L24 9 8 22Zm11 17V28h10v11M15 27h.1m18 0h.1" {...line} />{icon === "temple-flag" && <path d="M24 9V4h11l-4 4h-7" {...line} />}{icon === "temple-sun" && <><circle cx="24" cy="5" r="2" {...line} /><path d="M24 1v2m-5 2-2-2m12 2 2-2" {...line} /></>}{icon === "hill-temple" && <path d="m4 25 10-9 6 5 5-8 15 12" {...line} />}{icon === "shrine" && <path d="M24 9V4m-3 2h6" {...line} />}</>; break;
    case "conch": art = <><path d="M11 33c0-11 8-19 19-19 5 0 9 4 9 9 0 9-7 16-17 16H12m0-6h12c6 0 10-4 10-9 0-3-2-5-5-5-7 0-12 6-12 13" {...line} /><path d="M20 35c2-4 5-7 10-9" {...line} /></>; break;
    case "pilgrim": art = <><path d="M12 40c0-10 5-18 12-18s12 8 12 18M24 22V9m-4 4h8M8 42h32" {...line} /><circle cx="24" cy="14" r="4" {...line} /></>; break;
    case "wheel": art = <><circle cx="24" cy="25" r="16" {...line} /><circle cx="24" cy="25" r="3" {...line} /><path d="M24 9v32M8 25h32M13 14l22 22m0-22L13 36" {...line} /></>; break;
    case "cathedral": case "basilica": art = <><path d="M8 42V20h28v22M5 42h38M15 20V9h14v11m-7-11V5m-3 6h6M15 42V29h6v13m8 0V29h6v13" {...line} />{icon === "basilica" && <><path d="M36 25h6v17M8 25H5v17" {...line} /><circle cx="24" cy="25" r="3" {...line} /></>}</>; break;
    case "film": art = <><path d="M8 13h32v28H8zM8 22h32M8 13l9 9m3-9 9 9m3-9 9 9M15 13l9 9" {...line} /><path d="M20 28h8v8h-8z" {...line} /></>; break;
    case "paw": art = <><ellipse cx="24" cy="33" rx="11" ry="8" {...line} /><ellipse cx="12" cy="19" rx="3" ry="5" {...line} /><ellipse cx="21" cy="15" rx="3" ry="5" {...line} /><ellipse cx="30" cy="15" rx="3" ry="5" {...line} /><ellipse cx="38" cy="20" rx="3" ry="5" {...line} /></>; break;
    case "snow": art = <><path d="M24 6v36M8 15l32 18M8 33l32-18M20 10l4 4 4-4m-8 28 4-4 4 4M10 20l6-1-1-6m28 15-6 1 1 6M10 28l6 1-1 6m28-20-6-1 1-6" {...line} /></>; break;
    case "slide": art = <><path d="M8 15h12v9h10v8h12M8 42h34M13 15v4m11 5v8m9 0v6" {...line} /><path d="M12 11h9m5 9h9" {...line} /></>; break;
    case "ferris": art = <><circle cx="24" cy="23" r="15" {...line} /><circle cx="24" cy="23" r="2" {...line} /><path d="m12 12 12 11 12-11m-15-4 3 15 3-15M9 23l15 0 15 0M16 36l8-13 8 13M15 42h18" {...line} /><circle cx="9" cy="23" r="2" {...line} /><circle cx="39" cy="23" r="2" {...line} /><circle cx="24" cy="8" r="2" {...line} /></>; break;
    case "equality": case "memorial": art = <><path d="M24 8v34m-8 0h16M14 42V24h20v18M19 24v-8h10v8M13 14h22M18 10h12" {...line} />{icon === "memorial" && <path d="M10 20h28m-24 4-7-7m31 7 7-7" {...line} />}</>; break;
    case "deer": art = <><path d="M15 35h18l-2-12H17l-2 12Zm4 0-2 8m14-8 2 8m-16-20-5-9m5 8-1-10m19 11 5-9m-5 8 1-10m-16 7c2-3 8-3 10 0" {...line} /><circle cx="21" cy="20" r=".8" fill="currentColor" /><circle cx="27" cy="20" r=".8" fill="currentColor" /></>; break;
    case "bangles": art = <><circle cx="24" cy="25" r="15" {...line} /><circle cx="24" cy="25" r="10" {...line} /><circle cx="24" cy="25" r="5" {...line} /><path d="m35 14 5-5m-1 10 5-1" {...line} /></>; break;
    case "clocktower": art = <><path d="M12 42V19l12-12 12 12v23M8 42h32M17 22h14v20H17z" {...line} /><circle cx="24" cy="15" r="4" {...line} /><path d="M24 13v2l2 1" {...line} /></>; break;
    case "spice": case "market": art = <><path d="M9 21h30l-3 21H12L9 21Zm5 0 3-9h14l3 9M17 28h.1m7 0h.1m7 0h.1" {...line} />{icon === "spice" && <path d="M19 12c-2-3 1-5 3-7m5 7c-2-3 1-5 3-7" {...line} />}</>; break;
    case "mountain": case "sanctuary": art = <><path d="m5 39 13-22 7 11 6-10 13 21H5Zm13-22 4-6 4 6m-8 12h2m10-3h2" {...line} />{icon === "sanctuary" && <path d="M16 39v-8h16v8m-16-8 8-6 8 6" {...line} />}</>; break;
    default: art = roof;
  }

  return <svg viewBox="0 0 48 48" focusable="false" aria-hidden="true" style={line}>{art}</svg>;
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

function PlacePhoto({ place, onOpen }: { place: Place; onOpen: () => void }) {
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
    <span className="place-mark" aria-hidden="true"><PlaceIcon placeId={place.id} /></span>
    <div className="place-visual-copy"><h3>{place.name}</h3></div>
    <button type="button" className="place-card-open" aria-label={`View full details for ${place.name}`} onClick={onOpen} />
  </div>;
}

export function PlaceExplorer({ activeDay, tripStopIds, onAddToTrip }: PlaceExplorerProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All places");
  const [area, setArea] = useState("All areas");
  const [savedOnly, setSavedOnly] = useState(false);
  const [sort, setSort] = useState("curated");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [activeNavigation, setActiveNavigation] = useState("home");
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

  useEffect(() => {
    const sections = ["home", "itinerary", "shortlist", "about"];
    const updateActiveSection = () => {
      const marker = window.innerHeight * 0.34;
      let current = "home";
      for (const id of sections) {
        const section = document.getElementById(id);
        if (section && section.getBoundingClientRect().top <= marker) current = id;
      }
      setActiveNavigation(savedOnly && current === "shortlist" ? "saved" : current);
    };
    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("resize", updateActiveSection);
    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
    };
  }, [savedOnly]);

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

  function showSavedPlaces() {
    setCategory("All places");
    setArea("All areas");
    setSavedOnly(true);
    setActiveNavigation("saved");
    document.getElementById("shortlist")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function showAllPlaces() {
    setSavedOnly(false);
    setActiveNavigation("shortlist");
  }

  return <>
  <section className="guide-section" id="shortlist" aria-labelledby="shortlist-title">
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
        {places.length ? <div className="place-grid">{places.map((place) => <PlaceCard key={place.id} place={place} saved={savedIds.includes(place.id)} onToggleSaved={() => toggleSaved(place.id)} onOpen={() => setSelectedPlace(place)} />)}</div> : <div className="empty-state"><h3>{savedOnly && savedIds.length === 0 ? "No saved places yet" : "No places found"}</h3><p>{savedOnly && savedIds.length === 0 ? "Save a place with the heart button and it will appear here." : "Try another search or clear the active filters."}</p><Button variant="outline" className="reset-button" onClick={clearFilters}>Show all places</Button></div>}
      </div>
    </div>
  </section>
  <PlaceDetailsDialog place={selectedPlace} activeDay={activeDay} saved={selectedPlace ? savedIds.includes(selectedPlace.id) : false} inTrip={selectedPlace ? tripStopIds.includes(selectedPlace.id) : false} onClose={() => setSelectedPlace(null)} onToggleSaved={() => { if (selectedPlace) toggleSaved(selectedPlace.id); }} onAddToTrip={() => { if (selectedPlace) onAddToTrip(selectedPlace.id, activeDay); }} />
  <MobileBottomNavigation active={activeNavigation} onShowSaved={showSavedPlaces} onShowPlaces={showAllPlaces} />
  </>;
}

function MobileBottomNavigation({ active, onShowSaved, onShowPlaces }: { active: string; onShowSaved: () => void; onShowPlaces: () => void }) {
  const items = [
    { id: "home", label: "Home", href: "#home", icon: "home" },
    { id: "itinerary", label: "Plan", href: "#itinerary", icon: "plan" },
    { id: "shortlist", label: "Explore", href: "#shortlist", icon: "explore" },
  ];
  return <nav className="mobile-bottom-nav" aria-label="Main navigation">
    {items.map((item) => <a key={item.id} className={active === item.id ? "mobile-nav-item active" : "mobile-nav-item"} href={item.href} aria-current={active === item.id ? "page" : undefined} onClick={item.id === "shortlist" ? onShowPlaces : undefined}>
      <MobileNavIcon name={item.icon} /><span>{item.label}</span>
    </a>)}
    <button type="button" className={active === "saved" ? "mobile-nav-item active" : "mobile-nav-item"} aria-pressed={active === "saved"} onClick={onShowSaved}>
      <MobileNavIcon name="saved" /><span>Saved</span>
    </button>
  </nav>;
}

function MobileNavIcon({ name }: { name: string }) {
  const shared = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  let icon: React.ReactNode;
  if (name === "home") icon = <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z" {...shared} /></>;
  else if (name === "plan") icon = <><rect x="3" y="5" width="18" height="16" rx="2" {...shared} /><path d="M7 3v4m10-4v4M3 10h18m-13 4h3m-3 3h7" {...shared} /></>;
  else if (name === "explore") icon = <><circle cx="10.8" cy="10.8" r="7.4" {...shared} /><path d="m16.4 16.4 4.2 4.2M10.8 7.5v6.6m-3.3-3.3h6.6" {...shared} /></>;
  else icon = <><path d="M20.8 8.8c0 4.7-8.8 10-8.8 10S3.2 13.5 3.2 8.8A4.3 4.3 0 0 1 12 6.7a4.3 4.3 0 0 1 8.8 2.1Z" {...shared} /></>;
  return <svg className="mobile-nav-icon" viewBox="0 0 24 24" aria-hidden="true">{icon}</svg>;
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

function PlaceDetailsDialog({ place, activeDay, saved, inTrip, onClose, onToggleSaved, onAddToTrip }: {
  place: Place | null;
  activeDay: number;
  saved: boolean;
  inTrip: boolean;
  onClose: () => void;
  onToggleSaved: () => void;
  onAddToTrip: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (place && !dialog.open) dialog.showModal();
    else if (!place && dialog.open) dialog.close();
  }, [place]);

  return <dialog ref={dialogRef} className="place-details-dialog" aria-labelledby={place ? `place-title-${place.id}` : undefined} onClose={onClose} onCancel={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    {place && <div className="place-dialog-content">
      <header className={`place-dialog-banner cat-visual-${categoryTone(place.category)}`}>
        <span className="place-dialog-mark" aria-hidden="true"><PlaceIcon placeId={place.id} /></span>
        <div className="place-dialog-title"><Badge variant="secondary" className={`category cat-${categoryTone(place.category)}`}>{place.category}</Badge><h2 id={`place-title-${place.id}`}>{place.name}</h2><p>{place.neighborhood || "Hyderabad"} <span aria-hidden="true">·</span> {place.cluster}</p></div>
        <Button variant="outline" className="place-dialog-close" aria-label="Close place details" onClick={onClose}>×</Button>
      </header>
      <div className="place-dialog-body">
        <p className="place-dialog-description">{place.description}</p>
        <dl className="place-dialog-details">
          <div><dt>Neighborhood</dt><dd>{place.neighborhood || "Not listed"}</dd></div>
          <div><dt>Area</dt><dd>{place.cluster || "Not listed"}</dd></div>
          <div><dt>Source hours</dt><dd>{place.openingHours || "Not listed"}</dd></div>
          <div><dt>Suggested visit</dt><dd>{place.recommendedDuration || "Not listed"}</dd></div>
          <div><dt>Best time</dt><dd>{place.bestTimeOfDay || "Not listed"}</dd></div>
          <div><dt>Closed day / access note</dt><dd>{place.closedDay || "Not listed"}</dd></div>
          <div><dt>Price</dt><dd>Not provided</dd></div>
        </dl>
        <div className="place-dialog-tags"><span>PLACE NOTES</span><div>{place.tags.map((tag) => <Badge variant="outline" className="place-tag" key={tag}>{tag}</Badge>)}</div></div>
        <p className="place-dialog-note">Hours, descriptions, and visit suggestions come from the supplied places list and have not been independently checked. Confirm current hours, entry rules, and prices before visiting.</p>
      </div>
      <footer className="place-dialog-actions">
        <Button variant="outline" className={saved ? "dialog-save saved" : "dialog-save"} aria-pressed={saved} onClick={onToggleSaved}>{saved ? "♥ Saved" : "♡ Save place"}</Button>
        <Button className={inTrip ? "add-trip-button added" : "add-trip-button"} disabled={inTrip} onClick={onAddToTrip}>{inTrip ? "Added to your trip" : `+ Add to Day ${activeDay}`}</Button>
      </footer>
    </div>}
  </dialog>;
}

function PlaceCard({ place, saved, onToggleSaved, onOpen }: { place: Place; saved: boolean; onToggleSaved: () => void; onOpen: () => void }) {
  return <Card as="article" className="photo-place-card">
    <CardHeader className="card-top"><PlacePhoto place={place} onOpen={onOpen} /><CardAction><Button variant="outline" size="sm" className={saved ? "save-place saved" : "save-place"} aria-label={saved ? `Remove ${place.name} from saved places` : `Save ${place.name}`} aria-pressed={saved} onClick={onToggleSaved}>{saved ? "♥" : "♡"}<span>{saved ? "Saved" : "Save"}</span></Button></CardAction></CardHeader>
  </Card>;
}
