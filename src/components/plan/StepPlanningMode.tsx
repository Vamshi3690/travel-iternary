"use client";

import { useMemo, useState } from "react";
import {
  COMMUNITY_TEMPLATES,
  getCollectibleCatalog,
  H3_SMART_PLANS,
  type PlanCityOption,
  type PlanPresetTemplate,
  type PlanStayOption,
} from "@/lib/plan-stack-data";
import { CATEGORY_THEME } from "@/lib/plan-visuals";
import type { TravelProfile } from "@/lib/travel-profile";

export function StepPlanningMode({
  city,
  dayCount,
  selectedStay,
  profile,
  isBuilding,
  onOptimizeCollected,
  onSelectTemplate,
}: {
  city: PlanCityOption;
  dayCount: number;
  selectedStay: PlanStayOption | null;
  profile: TravelProfile;
  isBuilding: boolean;
  onOptimizeCollected: (collectedIds: string[]) => void;
  onSelectTemplate: (template: PlanPresetTemplate, kind: "auto" | "template") => void;
}) {
  const [branch, setBranch] = useState<"collect" | "presets" | null>(null);
  const [presetTab, setPresetTab] = useState<"h3" | "community">("h3");
  const [collectKind, setCollectKind] = useState<"all" | "place" | "food">("all");
  const [collectedIds, setCollectedIds] = useState<string[]>([]);

  const catalog = useMemo(() => getCollectibleCatalog(city.slug), [city.slug]);
  const visibleCatalog = useMemo(() => {
    if (collectKind === "all") return catalog;
    return catalog.filter((item) => item.kind === collectKind);
  }, [catalog, collectKind]);

  function toggleCollect(id: string) {
    setCollectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  return (
    <div className="ps-step-card">
      <div className="ps-step-intro">
        <p className="eyebrow">STEP 3 OF 4 · PLANNING PATH</p>
        <h3>How would you like to build your {dayCount}-day route?</h3>
        <p>
          {selectedStay
            ? `Every day starts and ends near ${selectedStay.name}.`
            : `Pick your own spots or launch a ready-made route tailored for ${city.name}.`}
        </p>
      </div>

      {/* Two side-by-side visual choice cards */}
      <div className="ps-mode-cards">
        <button
          type="button"
          className={branch === "collect" ? "ps-mode-card active" : "ps-mode-card"}
          onClick={() => setBranch("collect")}
        >
          <span className="ps-mode-icon" aria-hidden="true">🗺️</span>
          <strong>Pick Places &amp; Build Route</strong>
          <p>Tap places and cafés you love. We cluster them with H3 Res 7 and sequence around your stay.</p>
          <span className="ps-mode-cta">Browse &amp; Collect →</span>
        </button>

        <button
          type="button"
          className={branch === "presets" ? "ps-mode-card active coral" : "ps-mode-card"}
          onClick={() => setBranch("presets")}
        >
          <span className="ps-mode-icon" aria-hidden="true">✨</span>
          <strong>Pre-Built &amp; H3 Smart Plans</strong>
          <p>Choose an instant H3 plan matching your profile ({profile.foodPersona}) or clone a community trip.</p>
          <span className="ps-mode-cta">Explore Plans →</span>
        </button>
      </div>

      {/* Option 1: Collectible Places & Food Grid */}
      {branch === "collect" && (
        <div className="ps-collect-panel">
          <div className="ps-collect-toolbar">
            <div className="ps-filter-pills">
              {(["all", "place", "food"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={collectKind === k ? "active" : ""}
                  onClick={() => setCollectKind(k)}
                >
                  {k === "all" ? `All (${catalog.length})` : k === "place" ? "🏛️ Places" : "🍜 Food"}
                </button>
              ))}
            </div>
            <span className="mono-metric ps-collect-hint">{collectedIds.length} collected</span>
          </div>

          <div className="ps-collect-grid">
            {visibleCatalog.map((item) => {
              const selected = collectedIds.includes(item.id);
              const theme = CATEGORY_THEME[item.kind];
              return (
                <button
                  key={item.id}
                  type="button"
                  className={selected ? "ps-collect-card selected" : "ps-collect-card"}
                  onClick={() => toggleCollect(item.id)}
                >
                  <div className="ps-collect-thumb" style={{ background: theme.bg }}>
                    <span aria-hidden="true">{theme.icon}</span>
                    <b style={{ backgroundColor: selected ? "#16A34A" : theme.color }}>
                      {selected ? "✓" : "+"}
                    </b>
                  </div>
                  <div className="ps-collect-copy">
                    <small style={{ color: theme.color }}>{item.badge}</small>
                    <strong>{item.name}</strong>
                    <span>{item.area} · {item.meta}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="ps-sticky-collect-bar">
            <span className="mono-metric">
              <strong>{collectedIds.length}</strong> {collectedIds.length === 1 ? "Place" : "Places"} Collected
            </span>
            <button
              type="button"
              className="ps-primary-btn"
              disabled={collectedIds.length === 0 || isBuilding}
              onClick={() => onOptimizeCollected(collectedIds)}
            >
              {isBuilding
                ? "Optimizing H3 route…"
                : `${collectedIds.length} Collected → Optimize Around My Stay`}
            </button>
          </div>
        </div>
      )}

      {/* Option 2: Pre-Built & H3 Smart Plans */}
      {branch === "presets" && (
        <div className="ps-presets-panel">
          <div className="ps-preset-tabs" role="tablist" aria-label="Pre-built plan categories">
            <button
              type="button"
              role="tab"
              aria-selected={presetTab === "h3"}
              className={presetTab === "h3" ? "active" : ""}
              onClick={() => setPresetTab("h3")}
            >
              ✨ H3 Auto-Generated Plans
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={presetTab === "community"}
              className={presetTab === "community" ? "active" : ""}
              onClick={() => setPresetTab("community")}
            >
              🌍 Community Templates
            </button>
          </div>

          <div className="ps-preset-grid">
            {(presetTab === "h3" ? H3_SMART_PLANS : COMMUNITY_TEMPLATES).map((tpl) => {
              const matchesProfile = tpl.persona === profile.foodPersona;
              return (
                <article key={tpl.id} className={matchesProfile ? "ps-preset-card match" : "ps-preset-card"}>
                  <div className="ps-preset-top">
                    <span className="ps-preset-badge">{tpl.badge}</span>
                    <span className="mono-metric">{tpl.days}d · {tpl.stops.length} stops</span>
                  </div>
                  <h4>{tpl.title}</h4>
                  <p>{tpl.subtitle}</p>
                  <div className="ps-preset-foot">
                    <small>
                      {tpl.author}
                      {typeof tpl.clones === "number" ? ` · ${tpl.clones} clones` : matchesProfile ? " · Matches your profile" : ""}
                    </small>
                    <button
                      type="button"
                      className="ps-primary-btn compact"
                      disabled={isBuilding}
                      onClick={() => onSelectTemplate(tpl, presetTab === "h3" ? "auto" : "template")}
                    >
                      {isBuilding ? "Applying…" : presetTab === "h3" ? "Launch Plan →" : "Clone & Anchor →"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
