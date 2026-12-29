"use client";

import { useMemo, useState } from "react";
import {
  addDaysIso,
  formatShortDateWithDay,
  HYDERABAD_STAYS,
  inclusiveDayCount,
  type PlanStayOption,
} from "@/lib/plan-stack-data";

const WEEKDAY_HEADERS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function toIso(year: number, monthIdx: number, day: number): string {
  return `${year}-${String(monthIdx + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function StepCalendarAndStay({
  cityName,
  startDate,
  endDate,
  selectedStay,
  continueLabel = "Continue to Planning Mode →",
  onChangeDates,
  onChangeStay,
  onContinue,
}: {
  cityName: string;
  startDate: string;
  endDate: string;
  selectedStay: PlanStayOption | null;
  continueLabel?: string;
  onChangeDates: (start: string, end: string) => void;
  onChangeStay: (stay: PlanStayOption | null) => void;
  onContinue: () => void;
}) {
  const initialDate = new Date(`${startDate}T12:00:00`);
  const [viewYear, setViewYear] = useState(Number.isNaN(initialDate.getTime()) ? new Date().getFullYear() : initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(Number.isNaN(initialDate.getTime()) ? new Date().getMonth() : initialDate.getMonth());
  const [pickingEnd, setPickingEnd] = useState(false);
  const [stayQuery, setStayQuery] = useState(selectedStay?.name ?? "");

  const days = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ iso: string; day: number } | null> = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push({ iso: toIso(viewYear, viewMonth, d), day: d });
    return cells;
  }, [viewYear, viewMonth]);

  const monthLabel = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(
    new Date(viewYear, viewMonth, 1),
  );

  const dayCount = inclusiveDayCount(startDate, endDate);

  const includesFriday = useMemo(() => {
    for (let i = 0; i < dayCount; i++) {
      const wd = new Date(`${addDaysIso(startDate, i)}T12:00:00`).getDay();
      if (wd === 5) return true;
    }
    return false;
  }, [startDate, dayCount]);

  const filteredStays = useMemo(() => {
    const term = stayQuery.trim().toLocaleLowerCase();
    if (!term) return HYDERABAD_STAYS.slice(0, 6);
    return HYDERABAD_STAYS.filter((s) =>
      `${s.name} ${s.area} ${s.tier}`.toLocaleLowerCase().includes(term),
    );
  }, [stayQuery]);

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  function handleDayClick(iso: string) {
    if (!pickingEnd) {
      onChangeDates(iso, addDaysIso(iso, 2));
      setPickingEnd(true);
      return;
    }
    if (iso < startDate) {
      onChangeDates(iso, startDate);
    } else {
      const cappedDays = inclusiveDayCount(startDate, iso);
      onChangeDates(startDate, addDaysIso(startDate, cappedDays - 1));
    }
    setPickingEnd(false);
  }

  function handleCustomStay() {
    const trimmed = stayQuery.trim();
    if (!trimmed) return;
    onChangeStay({
      id: `stay-custom-${Date.now()}`,
      name: trimmed,
      area: `${cityName} · Custom pin`,
      tier: "Boutique",
      lat: 17.4156,
      lng: 78.448,
      priceHint: "Custom",
    });
  }

  return (
    <div className="ps-step-card">
      <div className="ps-step-intro">
        <p className="eyebrow">STEP 2 OF 4 · DATES &amp; STAY ANCHOR</p>
        <h3>When are you visiting {cityName}—and where will you sleep?</h3>
        <p>Exact weekdays catch Friday museum closures automatically, and your hotel anchors every day&rsquo;s start &amp; end route.</p>
      </div>

      <div className="ps-step2-grid">
        {/* Interactive Date-Range Calendar */}
        <div className="ps-calendar-box">
          <div className="ps-cal-head">
            <button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month">‹</button>
            <strong>{monthLabel}</strong>
            <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month">›</button>
          </div>

          <div className="ps-cal-weekdays">
            {WEEKDAY_HEADERS.map((wd) => (
              <span key={wd}>{wd}</span>
            ))}
          </div>

          <div className="ps-cal-days">
            {days.map((cell, idx) => {
              if (!cell) return <span key={`empty-${idx}`} className="ps-cal-empty" />;
              const isStart = cell.iso === startDate;
              const isEnd = cell.iso === endDate;
              const inRange = cell.iso > startDate && cell.iso < endDate;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  className={[
                    "ps-cal-day mono-metric",
                    isStart ? "start" : "",
                    isEnd ? "end" : "",
                    inRange ? "in-range" : "",
                  ].filter(Boolean).join(" ")}
                  onClick={() => handleDayClick(cell.iso)}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="ps-cal-summary">
            <div>
              <small>Selected range</small>
              <strong className="mono-metric">
                {formatShortDateWithDay(startDate)} – {formatShortDateWithDay(endDate)}
              </strong>
            </div>
            <span className="ps-days-badge mono-metric">{dayCount} {dayCount === 1 ? "day" : "days"}</span>
          </div>

          {includesFriday && (
            <p className="ps-friday-note">
              ⚠️ Your trip includes a <strong>Friday</strong> — we&rsquo;ll automatically watch for Friday museum closures.
            </p>
          )}
        </div>

        {/* Stay / Hotel Anchor Search */}
        <div className="ps-stay-box">
          <div className="ps-stay-box-head">
            <span aria-hidden="true">🛏️</span>
            <div>
              <strong>Where are you staying?</strong>
              <small>Used as the H pin on your map to minimize zig-zagging.</small>
            </div>
          </div>

          <label className="ps-search-box compact">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              value={stayQuery}
              onChange={(e) => setStayQuery(e.target.value)}
              placeholder="Search hotels, hostels, or type your own"
              aria-label="Where are you staying"
            />
          </label>

          <div className="ps-stay-list">
            {filteredStays.map((stay) => {
              const active = selectedStay?.id === stay.id;
              return (
                <button
                  key={stay.id}
                  type="button"
                  className={active ? "ps-stay-option active" : "ps-stay-option"}
                  onClick={() => {
                    onChangeStay(stay);
                    setStayQuery(stay.name);
                  }}
                >
                  <div>
                    <strong>{stay.name}</strong>
                    <small>{stay.area} · {stay.tier}</small>
                  </div>
                  <span className="mono-metric">{active ? "✓ Pinned" : stay.priceHint}</span>
                </button>
              );
            })}
            {!filteredStays.length && stayQuery.trim() && (
              <button type="button" className="ps-stay-option" onClick={handleCustomStay}>
                <div>
                  <strong>Use &ldquo;{stayQuery.trim()}&rdquo;</strong>
                  <small>Custom stay anchor in {cityName}</small>
                </div>
                <span className="mono-metric">+ Pin</span>
              </button>
            )}
          </div>

          <div className="ps-step-actions">
            <button
              type="button"
              className="ps-secondary-btn"
              onClick={() => {
                onChangeStay(null);
                setStayQuery("");
                onContinue();
              }}
            >
              Skip / Decide Later
            </button>
            <button type="button" className="ps-primary-btn" onClick={onContinue}>
              {continueLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
