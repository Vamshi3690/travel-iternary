"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  addDaysIso,
  readPlanIntake,
  writePlanIntake,
} from "@/lib/plan-stack-data";
import {
  STAY_TIER_META,
  STAYS_CATALOG,
  stayRedirectUrl,
  type StayRecord,
  type StayTierKey,
} from "@/lib/stays-catalog";

type TierFilter = "all" | StayTierKey;

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function StaysExplorer() {
  const [query, setQuery] = useState("");
  const [tier, setTier] = useState<TierFilter>("all");
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [checkIn, setCheckIn] = useState<string>(() => todayIso());
  const [checkOut, setCheckOut] = useState<string>(() => addDaysIso(todayIso(), 2));
  const [toast, setToast] = useState("");

  useEffect(() => {
    const intake = readPlanIntake();
    if (intake) {
      if (intake.stay?.id) setPinnedId(intake.stay.id);
      setCheckIn(intake.startDate);
      setCheckOut(intake.endDate);
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const stays = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return STAYS_CATALOG.filter((stay) => {
      if (tier !== "all" && stay.stayTier !== tier) return false;
      if (!term) return true;
      return [
        stay.name,
        stay.neighborhood,
        stay.routingCluster,
        stay.propertyType,
        stay.nearestMetroStation,
        ...stay.vibeTags,
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(term);
    });
  }, [query, tier]);

  function pinStay(stay: StayRecord) {
    const existing = readPlanIntake();
    const startDate = existing?.startDate ?? checkIn;
    const endDate = existing?.endDate ?? checkOut;
    const cityId = existing?.cityId ?? stay.cityId;
    const stayOption = {
      id: stay.id,
      name: stay.name,
      area: stay.neighborhood,
      tier: STAY_TIER_META[stay.stayTier].shortLabel as "Budget" | "Boutique" | "Luxury",
      lat: stay.latitude,
      lng: stay.longitude,
      priceHint: `₹${stay.nightlyRateInr.toLocaleString("en-IN")}/nt`,
    };
    writePlanIntake({
      cityId,
      startDate,
      endDate,
      stay: stayOption,
      completedAt: Date.now(),
    });
    window.dispatchEvent(
      new CustomEvent("wayfound:plan-intake", {
        detail: { cityId, startDate, endDate, stay: stayOption },
      }),
    );
    setPinnedId(stay.id);
    setToast(`🛏️ Pinned ${stay.name} — every day on Plan now starts & ends here.`);
  }

  return (
    <main className="app-page stays-page">
      {toast && <div className="profile-toast" role="status">{toast}</div>}

      <header className="stays-heading">
        <div>
          <p className="eyebrow">🛏️ STAY-AS-ANCHOR · HYDERABAD</p>
          <h1>Pick your daily spatial anchor.</h1>
          <p>
            Every stay is indexed with Uber H3 Res 7 &amp; Res 9 cells so your Plan route leaves
            from your hotel in the morning, orders nearby clusters first, and brings you back after dinner.
          </p>
        </div>
        <span className="count-pill mono-metric">{STAYS_CATALOG.length} STAYS</span>
      </header>

      {/* Traveler Persona Tier Strip */}
      <div className="stays-persona-strip">
        {(["hostel_budget", "boutique_mid", "heritage_luxury"] as StayTierKey[]).map((key) => {
          const meta = STAY_TIER_META[key];
          const active = tier === key;
          return (
            <button
              key={key}
              type="button"
              className={active ? "stays-persona-card active" : "stays-persona-card"}
              style={active ? { borderColor: meta.color, background: meta.bg } : undefined}
              onClick={() => setTier(active ? "all" : key)}
            >
              <strong style={{ color: meta.color }}>{meta.label}</strong>
              <small>{meta.persona}</small>
              <span className="mono-metric">{meta.rangeLabel}</span>
            </button>
          );
        })}
      </div>

      <div className="stays-tools">
        <label className="search stays-search">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search stays, neighborhoods, metro stations, or tags (e.g., Zostel, Banjara, Metro)"
            aria-label="Search stays"
          />
        </label>
        <div className="stays-tier-row" role="group" aria-label="Filter stays by tier">
          <button
            type="button"
            className={tier === "all" ? "stays-tier-pill active" : "stays-tier-pill"}
            onClick={() => setTier("all")}
          >
            All stays ({STAYS_CATALOG.length})
          </button>
          {(["hostel_budget", "boutique_mid", "heritage_luxury"] as StayTierKey[]).map((key) => (
            <button
              key={key}
              type="button"
              className={tier === key ? "stays-tier-pill active" : "stays-tier-pill"}
              onClick={() => setTier(key)}
            >
              {STAY_TIER_META[key].shortLabel} ({STAYS_CATALOG.filter((s) => s.stayTier === key).length})
            </button>
          ))}
        </div>
      </div>

      {stays.length > 0 ? (
        <div className="stays-grid">
          {stays.map((stay) => {
            const isPinned = pinnedId === stay.id;
            const meta = STAY_TIER_META[stay.stayTier];
            const primaryProvider = stay.hostelworldAffiliateUrl ? "hostelworld" : "booking";
            const primaryLabel = stay.hostelworldAffiliateUrl ? "Book Hostel ↗" : "Check Rates ↗";
            return (
              <article key={stay.id} className={isPinned ? "stay-card pinned" : "stay-card"}>
                <div className="stay-card-hero" style={{ background: meta.gradient }}>
                  <span className="stay-tier-badge">{stay.propertyType}</span>
                  {isPinned ? (
                    <span className="stay-pinned-badge">✓ Trip Anchor</span>
                  ) : (
                    <span className="stay-rating-badge mono-metric">★ {stay.rating.toFixed(1)}</span>
                  )}
                  <div className="stay-card-hero-copy">
                    <h2>{stay.name}</h2>
                    <p>{stay.neighborhood}</p>
                    <div className="stay-price-line">
                      <strong className="mono-metric">₹{stay.nightlyRateInr.toLocaleString("en-IN")}/nt</strong>
                      <span className="mono-metric">~${stay.nightlyRateUsd}</span>
                    </div>
                  </div>
                </div>

                <div className="stay-card-body">
                  <p className="stay-highlight">{stay.highlight}</p>
                  <div className="stay-meta-row">
                    <span>🚇 {stay.nearestMetroStation} · <b className="mono-metric">{stay.metroWalkMinutes}m walk</b></span>
                    <span className="mono-metric stay-h3-chip">H3: {stay.h3Res7.slice(0, 7)}…</span>
                  </div>
                  <div className="stay-vibe-tags">
                    {stay.vibeTags.slice(0, 3).map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                </div>

                <div className="stay-card-actions">
                  <button
                    type="button"
                    className={isPinned ? "stay-pin-btn active" : "stay-pin-btn"}
                    onClick={() => pinStay(stay)}
                  >
                    {isPinned ? "✓ Pinned" : "🛏️ Pin Anchor"}
                  </button>
                  <a
                    href={stayRedirectUrl({ stayId: stay.id, provider: primaryProvider, checkIn, checkOut })}
                    target="_blank"
                    rel="noreferrer"
                    className="stay-affiliate-link"
                  >
                    {primaryLabel}
                  </a>
                  <Link href="/plan" className="stay-plan-link" onClick={() => { if (!isPinned) pinStay(stay); }}>
                    Plan →
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          <h3>No stays matched &ldquo;{query}&rdquo;</h3>
          <p>Try another neighborhood, metro station, or switch back to all stays.</p>
          <button type="button" className="ps-secondary-btn" onClick={() => { setQuery(""); setTier("all"); }}>
            Show all stays
          </button>
        </div>
      )}
    </main>
  );
}
