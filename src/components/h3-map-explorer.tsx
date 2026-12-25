"use client";

import { useEffect, useState } from "react";
import { H3Map, type H3MapSpot } from "@/components/h3-map";

const PRESETS = [
  { label: "Charminar", lat: 17.3616, lng: 78.4747 },
  { label: "Golconda Fort", lat: 17.3833, lng: 78.4011 },
  { label: "Birla Mandir", lat: 17.4062, lng: 78.4691 },
  { label: "Hussain Sagar", lat: 17.4239, lng: 78.4738 },
  { label: "Salar Jung Museum", lat: 17.3713, lng: 78.4804 },
] as const;

type NearbyResponse = {
  center: { lat: number; lng: number; cell: string };
  resolution: number;
  k: number;
  cells: string[];
  count: number;
  spots: H3MapSpot[];
};

export function H3MapExplorer() {
  const [center, setCenter] = useState<{ lat: number; lng: number }>({
    lat: PRESETS[0].lat,
    lng: PRESETS[0].lng,
  });
  const [activePreset, setActivePreset] = useState<string>(PRESETS[0].label);
  const [data, setData] = useState<NearbyResponse | null>(null);
  const [selectedCell, setSelectedCell] = useState<string>("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/h3/nearby?lat=${center.lat}&lng=${center.lng}&k=2`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: NearbyResponse | null) => {
        if (active && payload) {
          setData(payload);
          setSelectedCell(payload.center.cell);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [center.lat, center.lng]);

  return (
    <section className="h3-explorer">
      <header className="h3-explorer-head">
        <div>
          <p className="eyebrow">SPATIAL INDEX · UBER H3 (RES 9)</p>
          <h1>Explore nearby H3 hexagons</h1>
          <p className="intro">
            Select a landmark to compute <code>latLngToCell(lat, lng, 9)</code>, expand{" "}
            <code>gridDisk(centerCell, 2)</code> (19 hexagons), and query Neon with{" "}
            <code>WHERE h3_index IN (...)</code>.
          </p>
        </div>
        <div className="h3-metrics mono-metric">
          <span>{loading ? "Querying…" : `${data?.cells.length ?? 19} H3 cells`}</span>
          <span>{data?.count ?? 0} Neon spots</span>
        </div>
      </header>

      <div className="vibe-pills h3-preset-row" role="group" aria-label="Jump to landmark">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className={activePreset === preset.label ? "vibe-pill active" : "vibe-pill"}
            onClick={() => {
              setActivePreset(preset.label);
              setCenter({ lat: preset.lat, lng: preset.lng });
            }}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <H3Map
        center={center}
        cells={data?.cells}
        centerCell={data?.center.cell}
        spots={data?.spots}
        onCellClick={(cell) => setSelectedCell(cell)}
      />

      <div className="h3-status-strip mono-metric">
        <span>Active cell: <strong>{selectedCell || data?.center.cell || "—"}</strong></span>
        <span>Center: {center.lat.toFixed(4)}, {center.lng.toFixed(4)}</span>
        <span>Resolution: 9 · Ring k=2</span>
      </div>

      {data && data.spots.length > 0 && (
        <div className="h3-spots-list">
          <p className="eyebrow">MATCHING NEON RECORDS</p>
          <div className="h3-spots-grid">
            {data.spots.map((spot) => (
              <article key={spot.id} className="h3-spot-card">
                <strong>{spot.name}</strong>
                <span>{spot.category}</span>
                <code className="mono-metric">{spot.h3Index}</code>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
