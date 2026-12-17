"use client";

import { useEffect, useMemo, useState } from "react";
import data from "@/data/hyderabad.json";
import { PlaceExplorer } from "@/components/place-explorer";
import { FoodExplorer } from "@/components/food-explorer";
import { LocalTripBuilder } from "@/components/local-trip-builder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

type TripStop = { placeId: string; day: number };
const tripStorageKey = "wayfound-hyderabad-trip";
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
  return fullDayNames.has(data.places.find((place) => place.id === placeId)?.name ?? "");
}

export function TravelExperience() {
  const [stops, setStops] = useState<TripStop[]>([]);
  const [startDate, setStartDate] = useState(() => localDateValue(new Date()));
  const [dayCount, setDayCount] = useState(3);
  const [activeDay, setActiveDay] = useState(1);
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(tripStorageKey) ?? "{}") as { stops?: unknown; startDate?: unknown; dayCount?: unknown };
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
    if (ready) localStorage.setItem(tripStorageKey, JSON.stringify({ stops, startDate, dayCount }));
  }, [dayCount, ready, startDate, stops]);

  const activeStops = useMemo(() => stops.filter((stop) => stop.day === activeDay), [activeDay, stops]);
  const dayDate = dateForDay(startDate, activeDay);
  const weekday = new Intl.DateTimeFormat("en", { weekday: "long" }).format(dayDate);

  function addToTrip(placeId: string, day: number) {
    if (stops.some((stop) => stop.placeId === placeId)) return;
    const currentDay = stops.filter((stop) => stop.day === day);
    if (isFullDay(placeId) && currentDay.length) {
      setMessage("That excursion takes the full day. Move the existing stops to another day first.");
      return;
    }
    if (!isFullDay(placeId) && currentDay.some((stop) => isFullDay(stop.placeId))) {
      setMessage("This day is reserved for a full-day excursion. Choose another day for this stop.");
      return;
    }
    setStops((current) => [...current, { placeId, day }]);
    setMessage("Added to your itinerary.");
    setActiveDay(day);
  }

  function moveStop(placeId: string, targetDay: number, beforeId?: string) {
    setStops((current) => {
      const moved = current.find((stop) => stop.placeId === placeId);
      if (!moved) return current;
      const target = current.filter((stop) => stop.day === targetDay && stop.placeId !== placeId);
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
      const placeA = data.places.find((place) => place.id === a.placeId);
      const placeB = data.places.find((place) => place.id === b.placeId);
      return (placeA?.cluster ?? "").localeCompare(placeB?.cluster ?? "");
    });
    const ids = new Set(ordered.map((stop) => stop.placeId));
    setStops((current) => [...current.filter((stop) => stop.day !== activeDay), ...ordered, ...current.filter((stop) => stop.day === activeDay && !ids.has(stop.placeId))]);
    setMessage("Today’s stops are grouped by area.");
  }

  return <>
    <section className="trip-workspace" id="itinerary" aria-labelledby="trip-title">
      <header className="trip-header"><div><p className="eyebrow">YOUR TRIP WORKSPACE</p><h2 id="trip-title">A few good days in Hyderabad.</h2><p>Build a day-by-day plan from the places list. Your itinerary stays on this device.</p></div><div className="trip-actions"><label htmlFor="trip-start-date">First day <Input id="trip-start-date" name="startDate" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label><label htmlFor="trip-length">Trip length <NativeSelect id="trip-length" name="dayCount" value={dayCount} onChange={(event) => { setDayCount(Number(event.target.value)); setActiveDay((day) => Math.min(day, Number(event.target.value))); }}><option value={1}>1 day</option><option value={2}>2 days</option><option value={3}>3 days</option><option value={4}>4 days</option><option value={5}>5 days</option><option value={6}>6 days</option><option value={7}>7 days</option></NativeSelect></label><Button variant="outline" className="print-trip" onClick={() => window.print()}>Print plan</Button></div></header>
      <div className="trip-panes">
        <aside className="trip-rail" aria-label="Trip days"><p className="rail-label">YOUR DAYS</p><Tabs className="day-tabs" value={String(activeDay)} onValueChange={(value) => { setActiveDay(Number(value)); setMessage(""); }}><TabsList aria-label="Choose a trip day">{Array.from({ length: dayCount }, (_, index) => index + 1).map((day) => <TabsTrigger key={day} value={String(day)} className="day-nav" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const placeId = event.dataTransfer.getData("text/plain"); if (placeId) moveStop(placeId, day); }}><span className="day-nav-number">{String(day).padStart(2, "0")}</span><span className="day-nav-copy">Day {day}<small>{dateForDay(startDate, day).toLocaleDateString("en", { month: "short", day: "numeric" })}</small></span><span className="day-nav-count">{stops.filter((stop) => stop.day === day).length}</span></TabsTrigger>)}</TabsList></Tabs><div className="rail-footer"><span className="rail-label">SAVED PLACES</span><a href="#shortlist">Open saved list</a></div></aside>

        <section className="timeline-pane" id="trip-day-panel" role="tabpanel" tabIndex={0} aria-labelledby={`trip-day-tab-${activeDay}`}><div className="day-heading-row"><div><p className="rail-label">DAY {activeDay} · {weekday.toUpperCase()}</p><h3 id="day-heading">{dayDate.toLocaleDateString("en", { month: "long", day: "numeric" })}</h3></div><Button variant="outline" className="group-button" disabled={activeStops.length < 2} onClick={groupByArea}>Group by area</Button></div>
          {message && <p className="trip-message" role="status">{message}</p>}
          {activeStops.length ? <div className="timeline-list" onDragOver={(event) => event.preventDefault()}>{activeStops.map((stop, index) => {
            const place = data.places.find((item) => item.id === stop.placeId);
            if (!place) return null;
            const conflict = place.closedDay && place.closedDay.toLocaleLowerCase().includes(weekday.toLocaleLowerCase());
            const priorPlace = index > 0 ? data.places.find((item) => item.id === activeStops[index - 1].placeId) : undefined;
            return <div className="timeline-entry" key={place.id}>
              {priorPlace && <div className={priorPlace.cluster === place.cluster ? "route-connector" : "route-connector area-change"}><span aria-hidden="true">{priorPlace.cluster === place.cluster ? "···" : "↗"}</span>{priorPlace.cluster === place.cluster ? `Continue in ${place.cluster}` : `Area change: ${priorPlace.cluster} → ${place.cluster}`}</div>}
              <Card as="article" className="stop-card" draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", place.id)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); const movedId = event.dataTransfer.getData("text/plain"); if (movedId) moveStop(movedId, activeDay, place.id); }}><span className="stop-number">{index + 1}</span><div className="stop-content"><div className="stop-title-line"><h4>{place.name}</h4>{conflict && <Badge variant="warning" className="closure-warning">Closed {weekday}</Badge>}{fullDayNames.has(place.name) && <Badge variant="warning" className="full-day-badge">Full day</Badge>}</div><p>{place.description.length > 120 ? `${place.description.slice(0, 117).trimEnd()}…` : place.description}</p><div className="stop-meta"><span>{place.recommendedDuration || "Duration unlisted"}</span><span>{place.cluster}</span><span>Best: {place.bestTimeOfDay || "any time"}</span></div><div className="stop-controls"><Button variant="outline" size="sm" disabled={index === 0} onClick={() => moveStop(place.id, activeDay, activeStops[index - 1]?.placeId)}>Move up</Button><Button variant="outline" size="sm" disabled={index === activeStops.length - 1} onClick={() => moveStop(place.id, activeDay, activeStops[index + 1]?.placeId)}>Move down</Button><Button variant="ghost" size="sm" onClick={() => removeStop(place.id)}>Remove</Button></div></div></Card>
            </div>;
          })}</div> : <div className="timeline-empty"><span aria-hidden="true">＋</span><h4>Start with one place</h4><p>Browse the guide below, then add places to Day {activeDay}. Stops stay in your chosen order.</p><a href="#shortlist">Browse places</a></div>}
          <div className="timing-note"><strong>Timing cues</strong><span>Best-time suggestions come from the source list. Add exact visit times when you confirm them.</span></div>
        </section>

        <aside className="route-pane" aria-label="Route overview"><div className="route-pane-head"><div><p className="rail-label">ROUTE OVERVIEW</p><h3>Day {activeDay}</h3></div><Badge variant="secondary" className="route-count">{activeStops.length} STOPS</Badge></div>
          <div className="schematic-map"><span className="map-compass">N</span><div className="map-line" aria-hidden="true" />{activeStops.length ? activeStops.map((stop, index) => {
            const place = data.places.find((item) => item.id === stop.placeId);
            if (!place) return null;
            return <a className="map-stop" key={place.id} href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(`${place.name}, Hyderabad, India`)}`} target="_blank" rel="noreferrer"><span className="map-pin">{index + 1}</span><span><strong>{place.name}</strong><small>{place.cluster}</small></span><span className="map-open" aria-hidden="true">↗</span></a>;
          }) : <div className="map-empty"><span aria-hidden="true">⌖</span><p>Your planned stops will appear here.</p></div>}</div>
          <p className="map-disclaimer">Pins show itinerary order, not geographic positions. OpenStreetMap place searches open in a new tab. The workbook has no coordinates, so travel distances and times are unavailable.</p>
          {activeStops.length > 1 && activeStops.some((stop, index) => index > 0 && data.places.find((place) => place.id === stop.placeId)?.cluster !== data.places.find((place) => place.id === activeStops[index - 1].placeId)?.cluster) && <div className="route-tip"><strong>Area change in this day</strong><span>Consider grouping stops by area to reduce backtracking. Travel times are unavailable without verified coordinates.</span></div>}
        </aside>
      </div>
    </section>
    <div className="discovery-heading"><div><p className="eyebrow">DISCOVERY</p><h2>Choose places for Day {activeDay}.</h2></div><p>Use the guide filters or search, then add a stop to the active day.</p></div>
    <LocalTripBuilder activeDay={activeDay} tripStopIds={stops.map((stop) => stop.placeId)} activeDayStopCount={activeStops.length} onAddToTrip={addToTrip} />
    <PlaceExplorer activeDay={activeDay} tripStopIds={stops.map((stop) => stop.placeId)} onAddToTrip={addToTrip} />
    <FoodExplorer />
  </>;
}
