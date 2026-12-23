"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import Image from "next/image";
import foodData from "@/data/hyderabad-food.json";
import { findCommonsPhoto, type CommonsPhoto } from "@/lib/commons-photo";
import { Button } from "@/components/ui/button";
import { recommendedFood, type TravelProfile } from "@/lib/travel-profile";
import { ContributePhotoModal } from "@/components/contribute-photo-modal";

type PromotedFoodCover = {
  photoUrl: string;
  authorHandle: string;
  aestheticScore: number;
};

type FoodSpot = (typeof foodData.spots)[number];
type FoodFilter = "All food" | "Famous menus" | "Aesthetic cafés" | "Under ₹200" | "Pure veg / Jain";
const filters: FoodFilter[] = ["All food", "Famous menus", "Aesthetic cafés", "Under ₹200", "Pure veg / Jain"];

function matchesFilter(spot: FoodSpot, filter: FoodFilter) {
  if (filter === "Famous menus") return spot.personaFit.includes("Menu Seeker");
  if (filter === "Aesthetic cafés") return spot.personaFit.includes("Aesthetic Cafe") || spot.instagramWorthy;
  if (filter === "Under ₹200") return spot.averageCostForOne <= 200;
  if (filter === "Pure veg / Jain") return spot.dietaryTags.some((tag) => /pure veg|jain|sattvic/i.test(tag));
  return true;
}

export function FoodExplorer({ profile, toggleSaved, addToTrip, activeDay }: { profile: TravelProfile; toggleSaved: (id: string) => void; addToTrip: (id: string, day: number) => void; activeDay: number }) {
  const [filter, setFilter] = useState<FoodFilter>("All food");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<FoodSpot | null>(null);
  const [personalized, setPersonalized] = useState(false);
  const [covers, setCovers] = useState<Record<string, PromotedFoodCover>>({});
  const [contributeTarget, setContributeTarget] = useState<{ entityType: "food"; entityId: string; entityName: string } | null>(null);

  const loadCovers = () => {
    fetch("/api/contributions/covers?entityType=food")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => { if (payload?.covers) setCovers(payload.covers); })
      .catch(() => {});
  };

  useEffect(() => { loadCovers(); }, []);
  const spots = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return (personalized ? recommendedFood(profile) : foodData.spots).filter((spot) => matchesFilter(spot, filter) && (!term || [spot.name, spot.spotType, spot.neighborhood, ...spot.signatureDishes, ...spot.vibeTags, ...spot.dietaryTags].join(" ").toLocaleLowerCase().includes(term)));
  }, [filter, query, personalized, profile]);

  return <section className="food-section" id="food" aria-labelledby="food-title">
    <header className="food-section-heading">
      <div><p className="eyebrow">HYDERABAD, SERVED LOCALLY</p><h2 id="food-title">Good food, close by.</h2><p>From Irani chai and street-side dosas to courtyard cafés and destination dining.</p></div>
      <span className="count-pill">{foodData.spots.length} FOOD SPOTS</span>
    </header>

    <div className="food-tools">
      <label className="search food-search"><span aria-hidden="true">⌕</span><input id="food-search" name="foodSearch" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search dishes, cafés, neighborhoods" aria-label="Search food spots by name, dishes, and neighborhood" /></label>
      <div className="food-filter-row" role="group" aria-label="Filter food spots">
        <Button variant="outline" className={personalized ? "food-filter active" : "food-filter"} aria-pressed={personalized} onClick={() => setPersonalized(!personalized)}>For my profile</Button>
        {filters.map((item) => <Button key={item} variant="outline" className={filter === item ? "food-filter active" : "food-filter"} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}{item === "Under ₹200" && <span> · {foodData.spots.filter((spot) => spot.averageCostForOne <= 200).length}</span>}</Button>)}
      </div>
    </div>

    <p className="food-result-line" aria-live="polite">Showing <strong>{spots.length}</strong> of {foodData.spots.length} spots · Hours, prices, and menus come from the supplied list</p>
    {spots.length ? <div className="food-grid">{spots.map((spot, index) => <FoodSpotCard key={spot.id} spot={spot} priority={index < 3} promotedCover={covers[spot.id]} onOpen={() => setSelected(spot)} saved={profile.savedFood.includes(spot.id)} onSave={() => toggleSaved(spot.id)} onAdd={() => addToTrip(spot.id, activeDay)} onContribute={() => setContributeTarget({ entityType: "food", entityId: spot.id, entityName: spot.name })} activeDay={activeDay} />)}</div> : <div className="empty-state"><h3>No food spots found</h3><p>Try another dish or clear the selected filter.</p><Button variant="outline" onClick={() => { setQuery(""); setFilter("All food"); setPersonalized(false); }}>Show all food spots</Button></div>}

    <FoodSpotDialog spot={selected} onClose={() => setSelected(null)} />
    <ContributePhotoModal target={contributeTarget} onClose={() => setContributeTarget(null)} onSubmitted={(res) => { if (res.promotedToHero) loadCovers(); }} />
  </section>;
}

function FoodSpotCard({ spot, priority, promotedCover, onOpen, saved, onSave, onAdd, onContribute, activeDay }: { spot: FoodSpot; priority: boolean; promotedCover?: PromotedFoodCover; onOpen: () => void; saved: boolean; onSave: () => void; onAdd: () => void; onContribute: () => void; activeDay: number }) {
  const dishes = spot.signatureDishes.slice(0, 3);
  return <article className="food-card">
    <div className={`food-visual ${spot.instagramWorthy ? "food-visual-aesthetic" : ""}`}>
      <FoodSpotPhoto spot={spot} priority={priority} promotedCover={promotedCover} />
      <span className="food-mark" aria-hidden="true"><FoodIcon spotType={spot.spotType} /></span>
      <span className="food-kind">{spot.spotType}</span>
      <div className="food-visual-copy"><h3>{spot.name}</h3></div>
      <button className="food-card-open" type="button" aria-label={`View full details for ${spot.name}`} onClick={onOpen} />
    </div>
    <div className="food-card-info">
      <div className="food-card-cost"><strong>₹{spot.averageCostForOne.toLocaleString("en-IN")}</strong><span>approx. for one</span></div>
      <span className={spot.averageCostForOne <= 200 ? "food-budget student" : "food-budget"}>{spot.budgetTier}</span>
      <div className="food-card-dishes"><span>MUST TRY</span><p>{dishes.join(" · ") || "See spot details"}</p></div>
      <div className="food-card-bottom"><span>{spot.neighborhood}</span><button type="button" onClick={onOpen} aria-label={`See details for ${spot.name}`}>Details <span aria-hidden="true">↗</span></button></div>
      <div className="food-card-actions"><button type="button" aria-pressed={saved} onClick={onSave}>{saved ? "♥ Saved" : "♡ Save"}</button><button type="button" onClick={onAdd}>Add to Day {activeDay}</button><button type="button" onClick={onContribute}>📸 Photo &amp; Tip</button></div>
    </div>
  </article>;
}

function FoodSpotPhoto({ spot, priority, promotedCover }: { spot: FoodSpot; priority: boolean; promotedCover?: PromotedFoodCover }) {
  const ref = useRef<HTMLDivElement>(null);
  const [photo, setPhoto] = useState<CommonsPhoto | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (promotedCover) return;
    const node = ref.current;
    if (!node) return;
    let cancelled = false;
    const load = () => { void findCommonsPhoto(spot.name).then((result) => { if (!cancelled) setPhoto(result); }); };
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) { observer.disconnect(); load(); }
      }, { rootMargin: "240px" });
      observer.observe(node);
      return () => { cancelled = true; observer.disconnect(); };
    }
    load();
    return () => { cancelled = true; };
  }, [spot.name, promotedCover]);

  return <div ref={ref} className="food-photo-layer">
    {promotedCover ? <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="food-photo loaded" src={promotedCover.photoUrl} alt={spot.name} />
      <span className="shot-credit-badge">📸 Shot by @{promotedCover.authorHandle}</span>
    </> : photo && <>
      <Image className={loaded ? "food-photo loaded" : "food-photo"} src={photo.thumbnail} alt="" fill sizes="(max-width: 767px) 50vw, (max-width: 1199px) 40vw, 30vw" priority={priority} unoptimized onLoad={() => setLoaded(true)} onError={() => { setPhoto(null); setLoaded(false); }} />
      <a className="food-photo-credit" href={photo.page} target="_blank" rel="noreferrer" aria-label={`View photo source and license for ${spot.name}`}>Photo source ↗</a>
    </>}
  </div>;
}

function FoodIcon({ spotType }: { spotType: string }) {
  const type = spotType.toLocaleLowerCase();
  const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2.3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  let icon: ReactNode;
  if (type.includes("cafe") || type.includes("bakery")) icon = <><path d="M7 9h10l-1 11H8L7 9Z" {...stroke}/><path d="M9 9c0-2 2-2 2-4m3 4c0-2 2-2 2-4M9 13h6M10 17h4" {...stroke}/></>;
  else if (type.includes("street") || type.includes("student")) icon = <><path d="M5 10h14l-1 10H6L5 10Z" {...stroke}/><path d="M4 10 7 5h10l3 5M9 14h6m-5 3h4" {...stroke}/></>;
  else icon = <><path d="M4 7h16v13H4zM8 4v3m8-3v3M7 11h3m4 0h3m-10 4h3m4 0h3" {...stroke}/></>;
  return <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">{icon}</svg>;
}

function FoodSpotDialog({ spot, onClose }: { spot: FoodSpot | null; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (spot && !dialog.open) dialog.showModal();
    if (!spot && dialog.open) dialog.close();
  }, [spot]);
  if (!spot) return null;

  return <dialog ref={dialogRef} className="food-dialog" aria-labelledby="food-dialog-title" onCancel={(event) => { event.preventDefault(); onClose(); }} onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <header className="food-dialog-header"><div><p className="eyebrow">{spot.spotType}</p><h2 id="food-dialog-title">{spot.name}</h2><p>{spot.neighborhood} · {spot.routingCluster.replaceAll("_", " ")}</p></div><button type="button" className="food-dialog-close" aria-label="Close details" onClick={onClose}>×</button></header>
    <div className="food-dialog-body">
      <div className="food-dialog-price"><strong>₹{spot.averageCostForOne.toLocaleString("en-IN")}</strong><span>approximate cost for one</span><em>{spot.budgetTier}</em></div>
      <dl className="food-facts"><div><dt>Opening hours</dt><dd>{spot.openingHours}</dd></div><div><dt>Closed day</dt><dd>{spot.closedDay}</dd></div><div><dt>Meal times</dt><dd>{spot.mealSlots.join(" · ")}</dd></div><div><dt>Good for</dt><dd>{spot.personaFit.join(" · ")}</dd></div></dl>
      <section className="food-detail-block"><h3>Signature dishes</h3><div className="food-tag-list">{spot.signatureDishes.map((dish) => <span className="food-detail-tag" key={dish}>{dish}</span>)}</div></section>
      <section className="food-detail-block"><h3>Dietary notes</h3><div className="food-tag-list">{spot.dietaryTags.map((tag) => <span className="food-detail-tag" key={tag}>{tag}</span>)}</div></section>
      <section className="food-detail-block"><h3>Atmosphere</h3><div className="food-tag-list">{spot.vibeTags.map((tag) => <span className="food-detail-tag vibe" key={tag}>{tag}</span>)}</div></section>
      <p className="food-detour-note"><strong>Nearby:</strong> {spot.detourNote}</p>
      <p className="food-source-note">Details are from the supplied food spots workbook. Please confirm current hours, prices, availability, and dietary arrangements with the venue.</p>
    </div>
    <footer className="food-dialog-actions"><a className="food-map-link" href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(`${spot.name}, ${spot.neighborhood}, Hyderabad, India`)}`} target="_blank" rel="noreferrer">Find on OpenStreetMap ↗</a><Button variant="outline" onClick={onClose}>Close</Button></footer>
  </dialog>;
}
