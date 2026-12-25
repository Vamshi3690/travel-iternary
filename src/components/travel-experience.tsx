"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Route } from "next";
import { PlaceExplorer } from "@/components/place-explorer";
import { FoodExplorer } from "@/components/food-explorer";
import { LocalTripBuilder } from "@/components/local-trip-builder";
import { ProfileWorkspace } from "@/components/profile-workspace";
import { PlanWorkspace } from "@/components/plan-workspace";
import { defaultProfile, profileKey, pacingRules, itineraryPlace, readTemplate, type TravelProfile, type TripStop, type TripSnapshot, type TripStay } from "@/lib/travel-profile";

const tripStorageKey = "wayfound-hyderabad-trip";
const savedStorageKey = "wayfound-hyderabad-saved";
const fullDayNames = new Set(["Ramoji Film City", "Wonderla Amusement Park", "Ananthagiri Hills & Kotpally Reservoir"]);

function localDateValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function isFullDay(placeId: string) {
  return fullDayNames.has(itineraryPlace(placeId)?.name ?? "");
}

export function TravelExperience({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [stops, setStops] = useState<TripStop[]>([]);
  const [stays, setStays] = useState<TripStay[]>([]);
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

  const activeStops = useMemo(() => stops.filter((stop) => stop.day === activeDay), [activeDay, stops]);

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
    {path === "/plan" && (
      <PlanWorkspace
        stops={stops}
        setStops={setStops}
        stays={stays}
        setStays={setStays}
        startDate={startDate}
        setStartDate={setStartDate}
        dayCount={dayCount}
        setDayCount={setDayCount}
        activeDay={activeDay}
        setActiveDay={setActiveDay}
        profile={profile}
        message={message}
        setMessage={setMessage}
        saveTrip={() => saveTrip()}
        addToTrip={addToTrip}
        moveStop={moveStop}
        removeStop={removeStop}
        groupByArea={groupByArea}
      />
    )}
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
