"use client";

import { useState } from "react";
import { useTranslate } from "@/lib/use-translate";
type SpotForCard = {
  id: string;
  name: string;
  category: string;
  hook: string | null;
  description: string;
  status: { status: string; message: string };
  minCost: number | null;
  hasAnyCost: boolean;
  currency: string;
  verification: { label: string; status: string } | null;
  durationMin: number | null;
  durationMax: number | null;
  distanceKm: number | null;
};

type PlaceCardProps = {
  spot: SpotForCard;
};

const CATEGORY_ICONS: Record<string, string> = {
  Monument: "◈",
  Fort: "⬟",
  "Historical Site": "⟡",
  "Palace/Museum": "✦",
  Mosque: "☪",
  Temple: "ॐ",
  Museum: "☰",
  "Lake Landmark": "⌕",
  "Studio/Theme Park": "✧",
  "Zoo/Safari Park": "❧",
  "Heritage Hotel/Palace": "✦",
  "Crafts Village": "✶",
  All: "⬡",
};

export function PlaceCard({ spot }: PlaceCardProps) {
  const t = useTranslate();
  const [expanded, setExpanded] = useState(false);
  const icon = CATEGORY_ICONS[spot.category] ?? "◈";

  const statusIsOpen = spot.status.status === "open";
  const statusColor = statusIsOpen ? "#2F7D4F" : "#B3382C";

  const minCostDisplay = spot.hasAnyCost && spot.minCost != null ? spot.minCost : null;

  return (
    <article className="place-card" aria-label={`Place: ${spot.name}`}>
      <div className="card-header">
        <div className="category-row">
          <span className="category-label" aria-hidden="true">
            {icon}
          </span>
          <span className="category-text">{spot.category}</span>
          <button
            className="category-arrow"
            aria-label="Open place details"
            title="Open place details"
          >
            <span aria-hidden="true">↗</span>
            <span className="sr-only">Open place details</span>
          </button>
        </div>
        <h2 className="place-title">{spot.name}</h2>
        <p className="place-hook">{spot.hook ?? spot.description}</p>

        <div className="status-row">
          <span className="status-dot" style={{ backgroundColor: statusColor }} aria-hidden="true"></span>
          <span className="status-text">{spot.status.message}</span>
        </div>

        <div className="meta-row">
          <span className="meta-item">
            <span className="meta-icon" aria-hidden="true">⏱</span>
            <span className="meta-label">{t("placeCard.duration")}</span>
            <span className="meta-value">
              {spot.durationMin != null && spot.durationMax != null
                ? `${spot.durationMin}–${spot.durationMax} min`
                : t("common.unknown")}
            </span>
          </span>
          <span className="meta-item">
            <span className="meta-icon" aria-hidden="true">📍</span>
            <span className="meta-label">{t("placeCard.distance")}</span>
            <span className="meta-value">
              {spot.distanceKm != null
                ? spot.distanceKm < 0.1
                  ? t("placeCard.youAreHere")
                  : t("placeCard.fromAnchor", { anchor: spot.distanceKm.toFixed(1) + " km" })
                : "Distance not listed"}
            </span>
          </span>
          <span className="meta-item">
            <span className="meta-icon" aria-hidden="true">🎫</span>
            <span className="meta-label">{t("placeCard.ticket")}</span>
            <span className="meta-value">
              {minCostDisplay != null ? t("costs.from", { amount: minCostDisplay, currency: spot.currency }) : t("placeCard.confirmPrice")}
            </span>
          </span>
        </div>

        {spot.hasAnyCost && !expanded && minCostDisplay != null && (
          <button className="costs-expander-button" onClick={() => setExpanded(true)} aria-expanded={false}>
            {t("costs.title")} ▾
          </button>
        )}

        {expanded && (
          <div className="costs-expander">
            <div className="costs-expander-header">{t("costs.title")}</div>
            <div className="cost-row">
              <span>{t("costs.indianAdult")}</span>
              <span>{minCostDisplay != null ? `₹${minCostDisplay}` : "—"}</span>
            </div>
            <div className="cost-row">
              <span>{t("costs.internationalAdult")}</span>
              <span>{minCostDisplay != null ? `₹${minCostDisplay}` : "—"}</span>
            </div>
            <span className="costs-note">{t("costs.taxesExtra")}</span>
            <button className="costs-expander-button" onClick={() => setExpanded(false)} aria-expanded={true}>
            {t("costs.title")} ▴
          </button>
          </div>
        )}

        {!spot.hasAnyCost && (
          <span className="confirm-price">{t("placeCard.confirmPrice")}</span>
        )}

        {spot.verification && (
          <div className="verification-badge" data-status={spot.verification.status} aria-label={spot.verification.label}>
            {spot.verification.label}
          </div>
        )}
      </div>
    </article>
  );
}
