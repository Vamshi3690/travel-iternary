"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import type { Route } from "next";
import data from "@/data/hyderabad.json";
import { PlaceExplorer } from "@/components/place-explorer";
import { FoodExplorer } from "@/components/food-explorer";
import { LocalTripBuilder } from "@/components/local-trip-builder";
import { ProfileWorkspace } from "@/components/profile-workspace";
import { defaultProfile, profileKey, pacingRules, itineraryPlace, recommendedFood, transitAllowance, readTemplate, type TravelProfile, type TripStop, type TripSnapshot, type TripStay } from "@/lib/travel-profile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const tripStorageKey = "wayfound-hyderabad-trip";
const savedStorageKey = "wayfound-hyderabad-saved";
const fullDayNames = new Set(["Ramoji Film City", "Wonderla Amusement Park", "Ananthagiri Hills & Kotpally Reservoir"]);

function localDateValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateForDay(start: string, day: number) {
  const date = new Date(`${start}T12:00:00`);
  date.setDate(date.getDate() + day - 1);
  return date;
}

function isFullDay(placeId: string) {
  return fullDayNames.has(itineraryPlace(placeId)?.name ?? "");
}

export function TravelExperience({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [stops, setStops] = useState<TripStop[]>([]);
  const [stays, setStays] = useState<TripStay[]>([]);
  const [stayName, setStayName] = useState("");
  const [stayArea, setStayArea] = useState("");
  const [startDate, setStartDate] = useState(() => localDateValue(new Date()));
  const [dayCount, setDayCount] = useState(3);
  const [activeDay, setActiveDay] = useState(1);
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<TravelProfile>(defaultProfile);
  const [savedPlaces, setSavedPlaces] = useState<string[]>([]);
  const [sharedTrip, setSharedTrip] = useState<TripSnapshot | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    try {
      const storedProfile = JSON.parse(localStorage.getItem(profileKey) ?? "{}");
      setProfile({ ...defaultProfile, ...storedProfile });
      const saved = JSON.parse(localStorage.getItem(savedStorageKey) ?? "[]");
      if (Array.isArray(saved)) setSavedPlaces(saved.filter((id): id is string => typeof id === "string"));
    } catch { /* Keep defaults if saved data cannot be read. */ }
    const template = new URLSearchParams(window.location.search).get("template");
    if (template) setSharedTrip(readTemplate(template));
    if (window.location.pathname === "/" && (template || window.location.hash.startsWith("#travelogue="))) {
      router.replace(`/profile${window.location.search}${window.location.hash}` as Route);
    }
    try {
      const stored = JSON.parse(localStorage.getItem(tripStorageKey) ?? "{}") as { stops?: unknown; stays?: unknown; startDate?: unknown; dayCount?: unknown };
      if (Array.isArray(stored.stays)) setStays(stored.stays.filter((stay): stay is TripStay => stay && typeof stay.id === "string" && typeof stay.name === "string" && typeof stay.area === "string"));
      if (Array.isArray(stored.stops)) {
        setStops(stored.stops.filter((stop): stop is TripStop => typeof stop === "object" && stop !== null && "placeId" in stop && typeof stop.placeId === "string" && "day" in stop && typeof stop.day === "number"));
      }
      if (typeof stored.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(stored.startDate)) setStartDate(stored.startDate);
      if (typeof stored.dayCount === "number" && stored.dayCount >= 1 && stored.dayCount <= 7) setDayCount(stored.dayCount);
    } catch {
      localStorage.removeItem(tripStorageKey);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(tripStorageKey, JSON.stringify({ stops, stays, startDate, dayCount }));
  }, [dayCount, ready, startDate, stops, stays]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(profileKey, JSON.stringify(profile));
        localStorage.setItem(savedStorageKey, JSON.stringify(savedPlaces));
      } catch { setToast("Device storage is full. Your latest profile changes could not be saved."); }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [profile, ready, savedPlaces]);

  function updateProfile(patch: Partial<TravelProfile>) { setProfile((current) => ({ ...current, ...patch })); }
  function togglePlace(id: string) { setSavedPlaces((current) => current.includes(id) ? current.filter((p) => p !== id) : [...current, id]); }
  function toggleFood(id: string) { setProfile((current) => ({ ...current, savedFood: current.savedFood.includes(id) ? current.savedFood.filter((p) => p !== id) : [...current.savedFood, id] })); }
  function saveTrip(draft = false) {
    const trip: TripSnapshot = { id: `trip-${Date.now()}`, name: `Hyderabad trip · ${startDate}`, startDate, dayCount, stops: [...stops], stays: [...stays], published: false, draft: draft || stops.length === 0 };
    setProfile((current) => ({ ...current, vault: [trip, ...current.vault] }));
    setMessage("Trip saved to your vault.");
    setToast(draft ? "Draft saved to your vault." : "Trip saved to your vault.");
  }
  function loadTrip(trip: TripSnapshot) {
    if (!window.confirm("Replace the current itinerary with this trip? Save your current trip to the vault first if you want to keep it.")) return;
    setStops(trip.stops); setStays(trip.stays ?? []); setStartDate(trip.startDate); setDayCount(trip.dayCount); setActiveDay(1);
    if (trip.shared) {
      setProfile((current) => ({ ...current, templatesCloned: current.templatesCloned + 1,
        vault: current.vault.some((item) => item.id === trip.id) ? current.vault : [trip, ...current.vault] }));
      setSharedTrip(null);
    }
    setMessage("Trip opened in your workspace.");
    router.push("/plan");
  }
  function generateDays(days: number[]) {
    const cap = pacingRules[profile.pacing].cap;
    const used = new Set(stops.map((s) => s.placeId));
    const additions: TripStop[] = [];
    let meals = 0;
    for (const day of days) {
      if (stops.some((s) => s.day === day)) continue;
      const candidates = data.places.filter((p) => !used.has(p.id) && !fullDayNames.has(p.name));
      const first = candidates[0];
      if (!first) break;
      const ordered = [...candidates].sort((a, b) => Number(b.cluster === first.cluster) - Number(a.cluster === first.cluster));
      const mealsForDay = recommendedFood(profile).filter((p) => p.averageCostForOne <= profile.dailyBudget && !used.has(p.id));
      const food = mealsForDay.find((p) => itineraryPlace(p.id)?.cluster === first.cluster) ?? mealsForDay[0];
      const ids = ordered.slice(0, cap - (food ? 1 : 0)).map((p) => p.id);
      if (food) { ids.push(food.id); meals++; }
      for (const placeId of ids) { used.add(placeId); additions.push({ placeId, day }); }
    }
    if (!additions.length) { setMessage("No empty days or unused places remain."); return; }
    setStops((current) => [...current, ...additions]);
    setMessage(`Suggested stops added for ${new Set(additions.map((s) => s.day)).size} day(s), with ${meals} matching meal stop(s).`);
  }

  const activeStops = useMemo(() => stops.filter((stop) => stop.day === activeDay), [activeDay, stops]);
  const dayDate = dateForDay(startDate, activeDay);
  const weekday = new Intl.DateTimeFormat("en", { weekday: "long" }).format(dayDate);

  function addToTrip(placeId: string, day: number) {
    if (stops.some((stop) => stop.placeId === placeId) || !itineraryPlace(placeId)) return;
    const currentDay = stops.filter((stop) => stop.day === day);
    if (currentDay.length >= pacingRules[profile.pacing].cap) { setToast("This day has reached your pacing limit. Choose another day or change your profile defaults."); return; }
    if (isFullDay(placeId) && currentDay.length) {
      setToast("That excursion takes the full day. Move the existing stops to another day first.");
      return;
    }
    if (!isFullDay(placeId) && currentDay.some((stop) => isFullDay(stop.placeId))) {
      setToast("This day is reserved for a full-day excursion. Choose another day for this stop.");
      return;
    }
    setStops((current) => [...current, { placeId, day }]);
    setMessage("Added to your itinerary.");
    setToast(`Added to Day ${day}. Open Plan to see your itinerary.`);
    setActiveDay(day);
  }

  function moveStop(placeId: string, targetDay: number, beforeId?: string) {
    setStops((current) => {
      const moved = current.find((stop) => stop.placeId === placeId);
      if (!moved) return current;
      const target = current.filter((stop) => stop.day === targetDay && stop.placeId !== placeId);
      if (target.length >= pacingRules[profile.pacing].cap) {
        setMessage("That day has reached your pacing limit.");
        return current;
      }
      if (isFullDay(placeId) && target.length) {
        setMessage("A full-day excursion needs its own day.");
        return current;
      }
      if (!isFullDay(placeId) && target.some((stop) => isFullDay(stop.placeId))) {
        setMessage("That day is reserved for a full-day excursion.");
        return current;
      }
      const rest = current.filter((stop) => stop.placeId !== placeId);
      const insertion = beforeId ? rest.findIndex((stop) => stop.placeId === beforeId) : -1;
      const reordered = [...rest];
      const item = { placeId, day: targetDay };
      if (insertion >= 0) reordered.splice(insertion, 0, item);
      else {
        const lastInDay = reordered.reduce((last, stop, index) => stop.day === targetDay ? index + 1 : last, -1);
        reordered.splice(lastInDay < 0 ? reordered.length : lastInDay, 0, item);
      }
      setMessage("Itinerary updated.");
      return reordered;
    });
  }

  function removeStop(placeId: string) {
    setStops((current) => current.filter((stop) => stop.placeId !== placeId));
    setMessage("Removed from your itinerary.");
  }

  function groupByArea() {
    const ordered = [...activeStops].sort((a, b) => {
      const placeA = itineraryPlace(a.placeId);
      const placeB = itineraryPlace(b.placeId);
      return (placeA?.cluster ?? "").localeCompare(placeB?.cluster ?? "");
    });
    const ids = new Set(ordered.map((stop) => stop.placeId));
    setStops((current) => [...current.filter((stop) => stop.day !== activeDay), ...ordered, ...current.filter((stop) => stop.day === activeDay && !ids.has(stop.placeId))]);
    setMessage("Today’s stops are grouped by area.");
  }

  if (!["/", "/plan", "/explore", "/food", "/profile"].includes(path)) return <>{children}</>;

  return <main className="app-page">
    {toast && <div className="profile-toast" role="status">{toast}</div>}
    {!["/plan", "/explore", "/food", "/profile"].includes(path) && children}
    {path === "/plan" && <>
    <section className="trip-workspace" id="itinerary" aria-labelledby="trip-title">
      <header className="trip-header"><div><p className="eyebrow">YOUR TRIP WORKSPACE</p><h2 id="trip-title">A few good days in Hyderabad.</h2><p>Build a day-by-day plan from the places list. Your itinerary stays on this device.</p></div><div className="trip-actions"><label htmlFor="trip-start-date">First day <Input id="trip-start-date" name="startDate" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label><label htmlFor="trip-length">Trip length <NativeSelect id="trip-length" name="dayCount" value={dayCount} onChange={(event) => { setDayCount(Number(event.target.value)); setActiveDay((day) => Math.min(day, Number(event.target.value))); }}><option value={1}>1 day</option><option value={2}>2 days</option><option value={3}>3 days</option><option value={4}>4 days</option><option value={5}>5 days</option><option value={6}>6 days</option><option value={7}>7 days</option></NativeSelect></label><Button variant="outline" className="print-trip" onClick={() => generateDays(Array.from({ length: dayCount }, (_, i) => i + 1))}>Generate empty days</Button><Button variant="outline" className="print-trip" onClick={() => saveTrip()}>Save to vault</Button><Button variant="outline" className="print-trip" onClick={() => window.print()}>Print plan</Button></div></header>
      <div className="trip-panes">
        <aside className="trip-rail" aria-label="Trip days"><p className="rail-label">YOUR DAYS</p><Tabs className="day-tabs" value={String(activeDay)} onValueChange={(value) => { setActiveDay(Number(value)); setMessage(""); }}><TabsList aria-label="Choose a trip day">{Array.from({ length: dayCount }, (_, index) => index + 1).map((day) => <TabsTrigger key={day} value={String(day)} className="day-nav" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const placeId = event.dataTransfer.getData("text/plain"); if (placeId) moveStop(placeId, day); }}><span className="day-nav-number">{String(day).padStart(2, "0")}</span><span className="day-nav-copy">Day {day}<small>{dateForDay(startDate, day).toLocaleDateString("en", { month: "short", day: "numeric" })}</small></span><span className="day-nav-count">{stops.filter((stop) => stop.day === day).length}</span></TabsTrigger>)}</TabsList></Tabs><div className="rail-footer"><span className="rail-label">SAVED PLACES</span><Link href="/explore?saved=1">Open saved list</Link></div></aside>

        <section className="timeline-pane" id="trip-day-panel" role="tabpanel" tabIndex={0} aria-labelledby={`trip-day-tab-${activeDay}`}><div className="day-heading-row"><div><p className="rail-label">DAY {activeDay} · {weekday.toUpperCase()}</p><h3 id="day-heading">{dayDate.toLocaleDateString("en", { month: "long", day: "numeric" })}</h3></div><div className="profile-inline"><Button variant="outline" className="group-button" disabled={activeStops.length > 0} onClick={() => generateDays([activeDay])}>Build a day</Button><Button variant="outline" className="group-button" disabled={activeStops.length < 2} onClick={groupByArea}>Group by area</Button></div></div>
          {message && <p className="trip-message" role="status">{message}</p>}
          {activeStops.length ? <div className="timeline-list" onDragOver={(event) => event.preventDefault()}>{activeStops.map((stop, index) => {
            const place = itineraryPlace(stop.placeId);
            if (!place) return null;
            const conflict = place.closedDay && place.closedDay.toLocaleLowerCase().includes(weekday.toLocaleLowerCase());
            const priorPlace = index > 0 ? itineraryPlace(activeStops[index - 1].placeId) : undefined;
            return <div className="timeline-entry" key={place.id}>
              {priorPlace && <div className={priorPlace.cluster === place.cluster ? "route-connector" : "route-connector area-change"}><span aria-hidden="true">{priorPlace.cluster === place.cluster ? "···" : "↗"}</span>{priorPlace.cluster === place.cluster ? `Continue in ${place.cluster}` : `Area change: ${priorPlace.cluster} → ${place.cluster}`} · {transitAllowance(priorPlace.id, place.id, profile.transit)} min planning allowance + {pacingRules[profile.pacing].buffer} min rest</div>}
              <Card as="article" className="stop-card" draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", place.id)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); const movedId = event.dataTransfer.getData("text/plain"); if (movedId) moveStop(movedId, activeDay, place.id); }}><span className="stop-number">{index + 1}</span><div className="stop-content"><div className="stop-title-line"><h4>{place.name}</h4>{conflict && <Badge variant="warning" className="closure-warning">Closed {weekday}</Badge>}{fullDayNames.has(place.name) && <Badge variant="warning" className="full-day-badge">Full day</Badge>}</div><p>{place.description.length > 120 ? `${place.description.slice(0, 117).trimEnd()}…` : place.description}</p><div className="stop-meta"><span>{place.recommendedDuration || "Duration unlisted"}</span><span>{place.cluster}</span><span>Best: {place.bestTimeOfDay || "any time"}</span></div><div className="stop-controls"><Button variant="outline" size="sm" disabled={index === 0} onClick={() => moveStop(place.id, activeDay, activeStops[index - 1]?.placeId)}>Move up</Button><Button variant="outline" size="sm" disabled={index === activeStops.length - 1} onClick={() => moveStop(place.id, activeDay, activeStops[index + 1]?.placeId)}>Move down</Button><Button variant="ghost" size="sm" onClick={() => removeStop(place.id)}>Remove</Button></div></div></Card>
            </div>;
          })}</div> : <div className="timeline-empty"><span aria-hidden="true">＋</span><h4>Start with one place</h4><p>Open Explore, then add places to Day {activeDay}. Stops stay in your chosen order.</p><Link href="/explore">Browse places</Link></div>}
          <div className="timing-note"><strong>Timing cues</strong><span>Best-time suggestions come from the source list. Add exact visit times when you confirm them.</span></div>
        </section>

        <aside className="route-pane" aria-label="Route overview"><div className="route-pane-head"><div><p className="rail-label">ROUTE OVERVIEW</p><h3>Day {activeDay}</h3></div><Badge variant="secondary" className="route-count">{activeStops.length} STOPS</Badge></div>
          <div className="schematic-map"><span className="map-compass">N</span><div className="map-line" aria-hidden="true" />{activeStops.length ? activeStops.map((stop, index) => {
            const place = itineraryPlace(stop.placeId);
            if (!place) return null;
            return <a className="map-stop" key={place.id} href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(`${place.name}, Hyderabad, India`)}`} target="_blank" rel="noreferrer"><span className="map-pin">{index + 1}</span><span><strong>{place.name}</strong><small>{place.cluster}</small></span><span className="map-open" aria-hidden="true">↗</span></a>;
          }) : <div className="map-empty"><span aria-hidden="true">⌖</span><p>Your planned stops will appear here.</p></div>}</div>
          <p className="map-disclaimer">Pins show itinerary order, not geographic positions. OpenStreetMap place searches open in a new tab. The workbook has no coordinates, so travel distances and times are unavailable.</p>
          {activeStops.length > 1 && activeStops.some((stop, index) => index > 0 && itineraryPlace(stop.placeId)?.cluster !== itineraryPlace(activeStops[index - 1].placeId)?.cluster) && <div className="route-tip"><strong>Area change in this day</strong><span>Consider grouping stops by area to reduce backtracking. Travel times are unavailable without verified coordinates.</span></div>}
        </aside>
      </div>
      <section className="trip-stay-editor" aria-labelledby="trip-stays-title">
        <div><p className="eyebrow">TRIP ACCOMMODATION</p><h3 id="trip-stays-title">Your stays</h3><p>Add your accommodation to this itinerary so you can tag it in the diary.</p></div>
        <form onSubmit={(event) => {
          event.preventDefault();
          if (!stayName.trim()) return;
          setStays((current) => [...current, { id: `stay-${Date.now()}`, name: stayName.trim(), area: stayArea.trim() }]);
          setStayName(""); setStayArea("");
        }}>
          <label>Stay name<input required maxLength={100} value={stayName} onChange={(e) => setStayName(e.target.value)} placeholder="Hotel or accommodation" /></label>
          <label>Area (optional)<input maxLength={80} value={stayArea} onChange={(e) => setStayArea(e.target.value)} placeholder="Neighborhood" /></label>
          <button type="submit">Add stay</button>
        </form>
        {!!stays.length && <div className="trip-stay-list">{stays.map((stay) => <div key={stay.id}><span><strong>{stay.name}</strong>{stay.area && ` · ${stay.area}`}</span><button type="button" onClick={() => setStays((current) => current.filter((item) => item.id !== stay.id))}>Remove</button></div>)}</div>}
      </section>
    </section>
    </>}
    {path === "/explore" && <>
    <div className="discovery-heading"><div><p className="eyebrow">DISCOVERY</p><h2>Choose places for Day {activeDay}.</h2></div><p>Use the guide filters or search, then add a stop to the active day.</p></div>
    <LocalTripBuilder activeDay={activeDay} tripStopIds={stops.map((stop) => stop.placeId)} activeDayStopCount={activeStops.length} onAddToTrip={addToTrip} />
    <PlaceExplorer activeDay={activeDay} savedIds={savedPlaces} profileName={profile.fullName} profileAvatar={profile.avatar} onToggleSaved={togglePlace} tripStopIds={stops.map((stop) => stop.placeId)} onAddToTrip={addToTrip} />
    </>}
    {path === "/food" && <FoodExplorer profile={profile} toggleSaved={toggleFood} addToTrip={addToTrip} activeDay={activeDay} />}
    {path === "/profile" &&
    <ProfileWorkspace profile={profile} update={updateProfile} savedPlaces={savedPlaces} toggleFood={toggleFood} togglePlace={togglePlace} hasStops={stops.length > 0} addToTrip={addToTrip} activeDay={activeDay} saveTrip={() => saveTrip()} saveDraft={() => saveTrip(true)} loadTrip={loadTrip} sharedTrip={sharedTrip} currentTrip={{ id: "current", name: "Current itinerary", startDate, dayCount, stops, stays, published: false }} notify={setToast} />
    }
  </main>;
}
