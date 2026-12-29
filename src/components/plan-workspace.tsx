"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import foodData from "@/data/hyderabad-food.json";
import { itineraryPlace, type TravelProfile, type TripStay, type TripStop } from "@/lib/travel-profile";
import {
  autoPlanTrip,
  CATEGORY_THEME,
  coordsForStop,
  dateForTripDay,
  findOpenDayForStop,
  isClosedOnDay,
  nearbyMealsForCluster,
  stopKindForId,
  swapAlternativesForStop,
  swipeCatalogItems,
  timeBlockForStop,
  travelCue,
  weekdayForTripDay,
} from "@/lib/plan-visuals";
import { PlanRouteMap, type RouteMapPin } from "@/components/plan-route-map";
import { recommendStaysForCentroid, stayRedirectUrl } from "@/lib/stays-catalog";
import { addDaysIso } from "@/lib/plan-stack-data";

type Props = {
  stops: TripStop[];
  setStops: React.Dispatch<React.SetStateAction<TripStop[]>>;
  stays: TripStay[];
  setStays: React.Dispatch<React.SetStateAction<TripStay[]>>;
  stayCoords?: { lat: number; lng: number } | null;
  cityLabel?: string;
  startDate: string;
  setStartDate: (val: string) => void;
  dayCount: number;
  setDayCount: (val: number) => void;
  activeDay: number;
  setActiveDay: (val: number) => void;
  profile: TravelProfile;
  message: string;
  setMessage: (val: string) => void;
  saveTrip: () => void;
  addToTrip: (placeId: string, day: number) => void;
  moveStop: (placeId: string, targetDay: number, beforeId?: string) => void;
  removeStop: (placeId: string) => void;
  groupByArea: () => void;
};

type PromotedCover = { photoUrl: string; authorHandle: string };

export function PlanWorkspace({
  stops,
  setStops,
  stays,
  setStays,
  stayCoords,
  cityLabel,
  startDate,
  setStartDate,
  dayCount,
  setDayCount,
  activeDay,
  setActiveDay,
  profile,
  message,
  setMessage,
  saveTrip,
  addToTrip,
  moveStop,
  removeStop,
  groupByArea,
}: Props) {
  const [stayOpen, setStayOpen] = useState(false);
  const [stayName, setStayName] = useState("");
  const [stayArea, setStayArea] = useState("");
  const [mealPickerAfter, setMealPickerAfter] = useState<string | null>(null);
  const [swapForId, setSwapForId] = useState<string | null>(null);
  const [promptText, setPromptText] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [covers, setCovers] = useState<Record<string, PromotedCover>>({});

  useEffect(() => {
    Promise.all([
      fetch("/api/contributions/covers?entityType=place").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/contributions/covers?entityType=food").then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([placeRes, foodRes]) => {
      setCovers({ ...(placeRes?.covers ?? {}), ...(foodRes?.covers ?? {}) });
    });
  }, []);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const activeStops = useMemo(
    () => stops.filter((stop) => stop.day === activeDay),
    [activeDay, stops],
  );
  const usedIds = useMemo(() => new Set(stops.map((s) => s.placeId)), [stops]);
  const dayDate = dateForTripDay(startDate, activeDay);
  const weekday = weekdayForTripDay(startDate, activeDay);
  const primaryStay = stays[0];

  const routePins: RouteMapPin[] = useMemo(() => {
    const pins: RouteMapPin[] = [];
    if (primaryStay) {
      pins.push({
        id: primaryStay.id,
        label: primaryStay.name,
        kind: "stay",
        lat: stayCoords?.lat ?? 17.4156,
        lng: stayCoords?.lng ?? 78.448,
        order: 0,
        subtitle: primaryStay.area || "Hotel anchor",
      });
    }
    activeStops.forEach((stop, index) => {
      const info = itineraryPlace(stop.placeId);
      if (!info) return;
      const coord = coordsForStop(stop.placeId, index);
      pins.push({
        id: stop.placeId,
        label: info.name,
        kind: stopKindForId(stop.placeId),
        lat: coord.lat,
        lng: coord.lng,
        order: index + 1,
        subtitle: info.cluster,
      });
    });
    return pins;
  }, [activeStops, primaryStay, stayCoords?.lat, stayCoords?.lng]);

  function handleAutoPlan() {
    const fullDayNames = new Set([
      "Ramoji Film City",
      "Wonderla Amusement Park",
      "Ananthagiri Hills & Kotpally Reservoir",
    ]);
    const result = autoPlanTrip({
      dayCount,
      startDate,
      profile,
      existingStops: stops,
      fullDayNames,
    });
    setStops(result.stops);
    setMessage(
      `✨ Auto-planned ${dayCount} day(s) with ${result.mealsAdded} matching meal stop(s), avoiding closures.`,
    );
  }

  function handleReadDay() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setMessage("Audio playback isn't supported in this browser.");
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const parts: string[] = [`Day ${activeDay}, ${weekday}.`];
    if (primaryStay) parts.push(`Start from ${primaryStay.name}.`);
    if (!activeStops.length) {
      parts.push("No stops planned yet.");
    } else {
      activeStops.forEach((stop, i) => {
        const info = itineraryPlace(stop.placeId);
        if (!info) return;
        const block = timeBlockForStop(info.bestTimeOfDay, i, activeStops.length);
        parts.push(`${block.label}: ${info.name}.`);
      });
    }
    const utterance = new SpeechSynthesisUtterance(parts.join(" "));
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  function handleSwap(oldId: string, newId: string) {
    setStops((current) =>
      current.map((stop) =>
        stop.placeId === oldId && stop.day === activeDay ? { ...stop, placeId: newId } : stop,
      ),
    );
    setSwapForId(null);
    setMessage(`Swapped to ${itineraryPlace(newId)?.name ?? "new stop"}.`);
  }

  function handleInsertMealAfter(afterPlaceId: string, mealId: string) {
    setStops((current) => {
      const idx = current.findIndex((s) => s.placeId === afterPlaceId && s.day === activeDay);
      if (idx < 0 || current.some((s) => s.placeId === mealId)) return current;
      const next = [...current];
      next.splice(idx + 1, 0, { placeId: mealId, day: activeDay });
      return next;
    });
    setMealPickerAfter(null);
    setMessage(`🍜 Added ${itineraryPlace(mealId)?.name ?? "meal"} nearby.`);
  }

  function handlePromptSubmit(rawInput?: string) {
    const text = (rawInput ?? promptText).trim().toLowerCase();
    if (!text) return;

    if (text.includes("relax")) {
      const match = text.match(/day\s*(\d+)/);
      const targetDay = match ? Math.min(dayCount, Math.max(1, Number(match[1]))) : activeDay;
      setStops((current) => {
        let kept = 0;
        return current.filter((stop) => {
          if (stop.day !== targetDay) return true;
          kept++;
          return kept <= 3;
        });
      });
      setActiveDay(targetDay);
      setMessage(`Made Day ${targetDay} more relaxed (up to 3 stops).`);
    } else if (text.includes("biryani") || text.includes("lunch") || text.includes("food") || text.includes("chai") || text.includes("budget")) {
      const wantBiryani = text.includes("biryani");
      const wantBudget = text.includes("budget") || text.includes("cheap");
      const candidate = foodData.spots.find(
        (spot) =>
          !usedIds.has(spot.id) &&
          (!wantBudget || spot.averageCostForOne <= 250) &&
          (!wantBiryani || spot.signatureDishes.some((d) => /biryani/i.test(d))),
      );
      if (candidate) {
        addToTrip(candidate.id, activeDay);
        setMessage(`🍜 Added ${candidate.name} (₹${candidate.averageCostForOne}) to Day ${activeDay}.`);
      } else {
        setMessage("No matching unused food spot found — try opening Food.");
      }
    } else if (text.includes("fix") || text.includes("closed") || text.includes("friday")) {
      let moved = 0;
      setStops((current) =>
        current.map((stop) => {
          if (isClosedOnDay(stop.placeId, weekdayForTripDay(startDate, stop.day))) {
            const open = findOpenDayForStop(stop.placeId, startDate, dayCount, stop.day);
            if (open) {
              moved++;
              return { ...stop, day: open };
            }
          }
          return stop;
        }),
      );
      setMessage(moved ? `Moved ${moved} closed stop(s) to an open day.` : "No closure conflicts found!");
    } else if (text.includes("group") || text.includes("area") || text.includes("zig")) {
      groupByArea();
    } else {
      handleAutoPlan();
    }
    setPromptText("");
  }

  function handleVoiceInput() {
    type SpeechRecognitionLike = {
      lang: string;
      onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      start: () => void;
    };
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setMessage("Voice input isn't supported in this browser — type your command instead.");
      return;
    }
    const rec = new Ctor();
    rec.lang = "en-IN";
    rec.onresult = (event) => {
      const spoken = event.results[0]?.[0]?.transcript ?? "";
      setPromptText(spoken);
      handlePromptSubmit(spoken);
    };
    rec.start();
  }

  const quickSwipeItems = useMemo(() => swipeCatalogItems(usedIds, 8), [usedIds]);

  const stayEndDate = addDaysIso(startDate, Math.max(0, dayCount - 1));
  const morningCue = useMemo(() => {
    if (!primaryStay || !activeStops.length) return null;
    const stayCoord = { lat: stayCoords?.lat ?? 17.4156, lng: stayCoords?.lng ?? 78.448 };
    const firstCoord = coordsForStop(activeStops[0].placeId, 0);
    const dLat = ((firstCoord.lat - stayCoord.lat) * Math.PI) / 180;
    const dLng = ((firstCoord.lng - stayCoord.lng) * Math.PI) / 180;
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((stayCoord.lat * Math.PI) / 180) *
        Math.cos((firstCoord.lat * Math.PI) / 180) *
        Math.sin(dLng / 2) ** 2;
    const km = 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
    return km <= 1.4
      ? { icon: "🚶", label: `${Math.max(3, Math.round((km / 4.5) * 60))} min walk to Stop 1` }
      : { icon: "🚕", label: `${Math.max(8, Math.round((km / 22) * 60))} min cab to Stop 1` };
  }, [activeStops, primaryStay, stayCoords?.lat, stayCoords?.lng]);

  const recommendedStays = useMemo(() => {
    if (primaryStay) return null;
    const coords = activeStops.map((stop, index) => coordsForStop(stop.placeId, index));
    return recommendStaysForCentroid(coords, { limit: 3 });
  }, [activeStops, primaryStay]);

  return (
    <section className="plan-v2" id="itinerary" aria-labelledby="trip-title">
      {/* Simplified Top Toolbar */}
      <header className="plan-v2-header">
        <div>
          <p className="eyebrow">🗺️ {(cityLabel ?? "Hyderabad").toUpperCase()} TRIP PLANNER</p>
          <h2 id="trip-title">Your days, at a glance.</h2>
        </div>

        <div className="plan-v2-toolbar">
          <input
            type="date"
            aria-label="First day of trip"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="plan-v2-input"
          />
          <select
            aria-label="Trip length"
            value={dayCount}
            onChange={(e) => {
              const next = Number(e.target.value);
              setDayCount(next);
              if (activeDay > next) setActiveDay(next);
            }}
            className="plan-v2-input"
          >
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <option key={d} value={d}>{d} {d === 1 ? "day" : "days"}</option>
            ))}
          </select>
          <button type="button" className="plan-magic-btn" onClick={handleAutoPlan}>
            ✨ Auto-Plan My Trip
          </button>
          <button type="button" className="plan-icon-btn" onClick={saveTrip} title="Save to vault">
            💾
          </button>
          <button type="button" className="plan-icon-btn" onClick={() => window.print()} title="Print plan">
            🖨️
          </button>
        </div>
      </header>

      {/* Voice / Prompt Edit Bar (Mode 3) */}
      <form
        className="plan-prompt-bar"
        onSubmit={(e) => {
          e.preventDefault();
          handlePromptSubmit();
        }}
      >
        <button type="button" className="plan-mic-btn" onClick={handleVoiceInput} title="Speak command" aria-label="Speak command">
          🎤
        </button>
        <input
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          placeholder='Try: "Add a budget biryani spot for lunch", "Make Day 2 more relaxed", or "Fix Friday closures"'
        />
        <button type="submit" className="plan-prompt-go">Apply</button>
      </form>

      {/* 3-Pane Workspace */}
      <div className="plan-v2-panes">
        {/* Left Pane: Visual Day Selector Rail */}
        <aside className="plan-day-rail" aria-label="Trip days">
          {Array.from({ length: dayCount }, (_, i) => i + 1).map((day) => {
            const dStops = stops.filter((s) => s.day === day);
            const wd = weekdayForTripDay(startDate, day);
            const hasConflict = dStops.some((s) => isClosedOnDay(s.placeId, wd));
            const placeCount = dStops.filter((s) => stopKindForId(s.placeId) === "place").length;
            const foodCount = dStops.filter((s) => stopKindForId(s.placeId) === "food").length;

            return (
              <button
                key={day}
                type="button"
                className={day === activeDay ? "plan-day-pill active" : "plan-day-pill"}
                onClick={() => {
                  setActiveDay(day);
                  setSwapForId(null);
                  setMealPickerAfter(null);
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const pid = e.dataTransfer.getData("text/plain");
                  if (pid) moveStop(pid, day);
                }}
              >
                <span className="plan-day-num mono-metric">D{day}</span>
                <span className="plan-day-meta">
                  <strong>{dateForTripDay(startDate, day).toLocaleDateString("en", { month: "short", day: "numeric" })}</strong>
                  <small>{wd.slice(0, 3)} · {dStops.length} stops</small>
                  <span className="plan-day-dots">
                    {placeCount > 0 && <i style={{ background: CATEGORY_THEME.place.color }} title={`${placeCount} places`} />}
                    {foodCount > 0 && <i style={{ background: CATEGORY_THEME.food.color }} title={`${foodCount} food spots`} />}
                    {hasConflict && <i className="conflict-dot" title="Closure warning" />}
                  </span>
                </span>
              </button>
            );
          })}
        </aside>

        {/* Middle Pane: Visual Chronological Timeline */}
        <section className="plan-timeline-pane" aria-label={`Day ${activeDay} timeline`}>
          <div className="plan-day-top">
            <div>
              <p className="eyebrow">DAY {activeDay} · {weekday.toUpperCase()}</p>
              <h3>{dayDate.toLocaleDateString("en", { month: "long", day: "numeric" })}</h3>
            </div>
            <div className="plan-day-actions">
              <button
                type="button"
                className={speaking ? "plan-audio-btn active" : "plan-audio-btn"}
                onClick={handleReadDay}
                title="Read My Day aloud"
              >
                {speaking ? "⏹ Stop" : "🔊 Read My Day"}
              </button>
              <button
                type="button"
                className="plan-ghost-btn"
                disabled={activeStops.length < 2}
                onClick={groupByArea}
              >
                🧭 Group nearby
              </button>
            </div>
          </div>

          {message && <p className="plan-status-banner" role="status">{message}</p>}

          {/* FIX #2: Start & End at Your Hotel RIGHT AT THE TOP */}
          <div className="plan-stay-anchor">
            <div className="plan-stay-icon" aria-hidden="true">🛏️</div>
            <div className="plan-stay-copy">
              <strong>{primaryStay ? `Leave: ${primaryStay.name}` : "Start & End at Your Hotel"}</strong>
              <small>
                {primaryStay
                  ? `${primaryStay.area || "Pinned hotel"}${morningCue ? ` · ${morningCue.icon} ${morningCue.label}` : ""}`
                  : "Pin where you sleep so routes minimize zig-zagging."}
              </small>
            </div>
            <div className="plan-stay-right">
              {primaryStay && (
                <a
                  href={stayRedirectUrl({
                    stayId: primaryStay.id.startsWith("STY-") ? primaryStay.id : "STY-HYD-005",
                    provider: "booking",
                    checkIn: startDate,
                    checkOut: stayEndDate,
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="plan-stay-rate-link"
                >
                  Check Rates ↗
                </a>
              )}
              <button type="button" className="plan-stay-toggle" onClick={() => setStayOpen(!stayOpen)}>
                {primaryStay ? "Edit" : "+ Add Stay"}
              </button>
            </div>
          </div>

          {stayOpen && (
            <form
              className="plan-stay-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!stayName.trim()) return;
                setStays([{ id: `stay-${Date.now()}`, name: stayName.trim(), area: stayArea.trim() }]);
                setStayName("");
                setStayArea("");
                setStayOpen(false);
                setMessage("🛏️ Hotel anchor updated on your map.");
              }}
            >
              <input
                required
                placeholder="Hotel or hostel name"
                value={stayName}
                onChange={(e) => setStayName(e.target.value)}
              />
              <input
                placeholder="Area (e.g. Banjara Hills)"
                value={stayArea}
                onChange={(e) => setStayArea(e.target.value)}
              />
              <button type="submit" className="plan-prompt-go">Save Stay</button>
            </form>
          )}

          {/* Stops Timeline */}
          {activeStops.length ? (
            <div className="plan-cards-list">
              {activeStops.map((stop, index) => {
                const info = itineraryPlace(stop.placeId);
                if (!info) return null;
                const kind = stopKindForId(stop.placeId);
                const theme = CATEGORY_THEME[kind];
                const block = timeBlockForStop(info.bestTimeOfDay, index, activeStops.length);
                const closed = isClosedOnDay(stop.placeId, weekday);
                const openDay = closed ? findOpenDayForStop(stop.placeId, startDate, dayCount, activeDay) : null;
                const prev = index > 0 ? activeStops[index - 1] : null;
                const cue = prev ? travelCue(prev.placeId, stop.placeId) : null;
                const cover = covers[stop.placeId];
                const meals = mealPickerAfter === stop.placeId ? nearbyMealsForCluster(info.cluster, profile, usedIds, 4) : [];
                const swaps = swapForId === stop.placeId ? swapAlternativesForStop(stop.placeId, usedIds, 3) : [];

                return (
                  <div key={stop.placeId} className="plan-stop-wrap">
                    {cue && (
                      <div className={`plan-travel-cue ${cue.mode}`}>
                        <span>{cue.icon} {cue.label}</span>
                      </div>
                    )}

                    <article
                      className={closed ? "plan-stop-card conflict" : "plan-stop-card"}
                      style={{ borderLeftColor: closed ? "#DC2626" : theme.color }}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("text/plain", stop.placeId)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const dragged = e.dataTransfer.getData("text/plain");
                        if (dragged) moveStop(dragged, activeDay, stop.placeId);
                      }}
                    >
                      <div className="plan-stop-thumb" style={{ background: theme.bg }}>
                        {cover ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={cover.photoUrl} alt={info.name} />
                        ) : (
                          <span aria-hidden="true">{theme.icon}</span>
                        )}
                        <b className="plan-stop-badge mono-metric" style={{ backgroundColor: closed ? "#DC2626" : theme.color }}>
                          {index + 1}
                        </b>
                      </div>

                      <div className="plan-stop-body">
                        <div className="plan-stop-top-row">
                          <span className="plan-time-chip">
                            {block.icon} {block.label}
                          </span>
                          <span className="plan-kind-chip" style={{ color: theme.color, background: theme.bg }}>
                            {theme.icon} {theme.label}
                          </span>
                          {closed && (
                            <span className="plan-closed-chip">🚫 Closed {weekday}</span>
                          )}
                        </div>

                        <h4>{info.name}</h4>
                        <p className="plan-stop-sub">
                          {info.cluster} · {info.recommendedDuration || "1–2h"}
                        </p>

                        <div className="plan-stop-actions">
                          {closed && openDay && (
                            <button
                              type="button"
                              className="plan-fix-btn"
                              onClick={() => {
                                moveStop(stop.placeId, openDay);
                                setMessage(`Moved ${info.name} to Day ${openDay} (${weekdayForTripDay(startDate, openDay)}).`);
                              }}
                            >
                              ✓ Fix It → Day {openDay}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSwapForId(swapForId === stop.placeId ? null : stop.placeId)}
                          >
                            🔄 Swap
                          </button>
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveStop(stop.placeId, activeDay, activeStops[index - 1]?.placeId)}
                            aria-label="Move up"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={index === activeStops.length - 1}
                            onClick={() => moveStop(stop.placeId, activeDay, activeStops[index + 1]?.placeId)}
                            aria-label="Move down"
                          >
                            ↓
                          </button>
                          <button type="button" onClick={() => removeStop(stop.placeId)} aria-label="Remove stop">
                            ×
                          </button>
                        </div>

                        {swapForId === stop.placeId && (
                          <div className="plan-inline-picker">
                            <small>3 nearby alternatives:</small>
                            <div className="plan-picker-row">
                              {swaps.map((alt) => (
                                <button key={alt.id} type="button" onClick={() => handleSwap(stop.placeId, alt.id)}>
                                  <strong>{alt.name}</strong>
                                  <span>{alt.subtitle}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </article>

                    {/* FIX #4: Mid-timeline Meal Slot Injection */}
                    {kind === "place" && index < activeStops.length - 1 && stopKindForId(activeStops[index + 1].placeId) !== "food" && (
                      <div className="plan-meal-slot">
                        <button
                          type="button"
                          className="plan-meal-slot-btn"
                          onClick={() => setMealPickerAfter(mealPickerAfter === stop.placeId ? null : stop.placeId)}
                        >
                          + 🍜 Add {index === 0 ? "Breakfast / Lunch" : "Lunch / Snack"} Nearby
                        </button>
                        {mealPickerAfter === stop.placeId && (
                          <div className="plan-inline-picker amber">
                            <small>Top spots ~5 min away matching your profile:</small>
                            <div className="plan-picker-row">
                              {meals.map((meal) => (
                                <button key={meal.id} type="button" onClick={() => handleInsertMealAfter(stop.placeId, meal.id)}>
                                  <strong>{meal.name}</strong>
                                  <span>₹{meal.averageCostForOne} · {meal.neighborhood}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {primaryStay && (
                <div className="plan-stay-return">
                  <span aria-hidden="true">🌙</span>
                  <div>
                    <strong>Return to {primaryStay.name}</strong>
                    <small>{primaryStay.area || "End your evening back at your stay"}</small>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="plan-empty-box">
              <span aria-hidden="true">✨</span>
              <h4>Day {activeDay} is wide open</h4>
              <p>Tap <strong>Auto-Plan My Trip</strong> above for a full day in 3 seconds, or pick cards below.</p>
              <button type="button" className="plan-magic-btn" onClick={handleAutoPlan}>
                ✨ Auto-Plan My Trip
              </button>
            </div>
          )}

          {/* Mode 2: Swipe & Tap Builder Strip */}
          {quickSwipeItems.length > 0 && (
            <div className="plan-swipe-strip">
              <div className="plan-swipe-head">
                <strong>Quick Tap Builder</strong>
                <Link href="/explore">Full catalog →</Link>
              </div>
              <div className="plan-swipe-row">
                {quickSwipeItems.map((item) => {
                  const theme = CATEGORY_THEME[item.kind];
                  const cover = covers[item.id];
                  return (
                    <div key={item.id} className="plan-swipe-card">
                      <div className="plan-swipe-thumb" style={{ background: theme.bg }}>
                        {cover ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={cover.photoUrl} alt={item.name} />
                        ) : (
                          <span>{theme.icon}</span>
                        )}
                      </div>
                      <strong>{item.name}</strong>
                      <small>{item.meta}</small>
                      <button
                        type="button"
                        style={{ backgroundColor: theme.color }}
                        onClick={() => addToTrip(item.id, activeDay)}
                      >
                        + Add to Day {activeDay}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right Pane: Real Interactive Google Map + Reverse Stay Recommender */}
        <div className="plan-map-col">
          <PlanRouteMap pins={routePins} dayLabel={`Day ${activeDay}`} />

          {!primaryStay && recommendedStays && (
            <aside className="plan-rec-stays" aria-label="Recommended stays near your route">
              <div className="plan-rec-head">
                <div>
                  <p className="eyebrow">H3 REVERSE RECOMMENDER</p>
                  <h4>Best stays inside your Day {activeDay} zone</h4>
                </div>
                <span className="mono-metric stay-h3-chip">{recommendedStays.centroidCellRes7.slice(0, 7)}…</span>
              </div>
              <div className="plan-rec-list">
                {recommendedStays.stays.map((stay) => (
                  <div key={stay.id} className="plan-rec-item">
                    <div>
                      <strong>{stay.name}</strong>
                      <small>
                        <b className="mono-metric">₹{stay.nightlyRateInr.toLocaleString("en-IN")}/nt</b> · {stay.walkToFirstMin}m walk est. · {stay.neighborhood}
                      </small>
                    </div>
                    <div className="plan-rec-actions">
                      <button
                        type="button"
                        onClick={() => {
                          setStays([{ id: stay.id, name: stay.name, area: stay.neighborhood }]);
                          setMessage(`🛏️ Pinned ${stay.name} as your Stay anchor.`);
                        }}
                      >
                        Pin
                      </button>
                      <a
                        href={stayRedirectUrl({
                          stayId: stay.id,
                          provider: stay.hostelworldAffiliateUrl ? "hostelworld" : "booking",
                          checkIn: startDate,
                          checkOut: stayEndDate,
                        })}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Rates ↗
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </aside>
          )}
        </div>
      </div>
    </section>
  );
}
