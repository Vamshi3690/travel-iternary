"use client";

import { useEffect, useMemo, useState } from "react";
import { APIProvider, Map, useMap } from "@vis.gl/react-google-maps";
import { CATEGORY_THEME, type StopKind } from "@/lib/plan-visuals";

export type RouteMapPin = {
  id: string;
  label: string;
  kind: StopKind;
  lat: number;
  lng: number;
  order: number;
  subtitle?: string;
};

function makePinDataUrl(text: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="76" height="76" viewBox="0 0 38 38"><circle cx="19" cy="19" r="16" fill="${color}" stroke="#ffffff" stroke-width="3"/><text x="19" y="24" text-anchor="middle" fill="#ffffff" font-family="Inter,Arial,sans-serif" font-size="14" font-weight="700">${text}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function GoogleRouteOverlay({ pins, mapType }: { pins: RouteMapPin[]; mapType: "roadmap" | "satellite" }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(mapType);
  }, [map, mapType]);

  useEffect(() => {
    if (!map || !pins.length) return;

    const markers: google.maps.Marker[] = [];
    const bounds = new google.maps.LatLngBounds();

    for (const pin of pins) {
      const pos = { lat: pin.lat, lng: pin.lng };
      bounds.extend(pos);
      const markerText = pin.kind === "stay" ? "H" : String(pin.order);
      markers.push(
        new google.maps.Marker({
          position: pos,
          map,
          title: pin.label,
          icon: {
            url: makePinDataUrl(markerText, CATEGORY_THEME[pin.kind].color),
            scaledSize: new google.maps.Size(34, 34),
            anchor: new google.maps.Point(17, 17),
          },
        }),
      );
    }

    const dottedLine = new google.maps.Polyline({
      path: pins.map((pin) => ({ lat: pin.lat, lng: pin.lng })),
      geodesic: true,
      strokeOpacity: 0,
      icons: [
        {
          icon: {
            path: "M 0,-1 0,1",
            strokeOpacity: 0.85,
            strokeColor: "#FF5A5F",
            scale: 3,
          },
          offset: "0",
          repeat: "12px",
        },
      ],
      map,
    });

    if (pins.length === 1) {
      map.setCenter({ lat: pins[0].lat, lng: pins[0].lng });
      map.setZoom(14);
    } else {
      map.fitBounds(bounds, { top: 44, right: 44, bottom: 44, left: 44 });
    }

    return () => {
      dottedLine.setMap(null);
      for (const marker of markers) marker.setMap(null);
    };
  }, [map, pins]);

  return null;
}

/** Visual SVG dotted route preview used when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is unset. */
function VisualRouteCanvas({ pins }: { pins: RouteMapPin[] }) {
  const projected = useMemo(() => {
    if (!pins.length) return [];
    if (pins.length === 1) return [{ ...pins[0], x: 50, y: 50 }];
    const lats = pins.map((p) => p.lat);
    const lngs = pins.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const spanLat = Math.max(0.008, maxLat - minLat);
    const spanLng = Math.max(0.008, maxLng - minLng);

    return pins.map((pin) => ({
      ...pin,
      x: 16 + ((pin.lng - minLng) / spanLng) * 68,
      y: 82 - ((pin.lat - minLat) / spanLat) * 64,
    }));
  }, [pins]);

  if (!projected.length) {
    return (
      <div className="plan-map-empty">
        <span aria-hidden="true">🗺️</span>
        <strong>Your day route appears here</strong>
        <p>Tap ✨ Auto-Plan My Trip or add stops below.</p>
      </div>
    );
  }

  return (
    <div className="plan-visual-map" role="img" aria-label="Route map with numbered pins connected by dotted line">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="plan-visual-map-svg">
        <defs>
          <pattern id="wf-map-dots" width="10" height="10" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="0.45" fill="rgba(120,113,108,0.22)" />
          </pattern>
        </defs>
        <rect width="100" height="100" fill="url(#wf-map-dots)" />
        {projected.length > 1 && (
          <polyline
            fill="none"
            stroke="#FF5A5F"
            strokeWidth="1.2"
            strokeDasharray="2.2 2.2"
            strokeLinecap="round"
            points={projected.map((p) => `${p.x},${p.y}`).join(" ")}
          />
        )}
      </svg>

      {projected.map((pin) => {
        const theme = CATEGORY_THEME[pin.kind];
        return (
          <a
            key={`${pin.kind}-${pin.id}-${pin.order}`}
            className="plan-visual-pin"
            style={{
              left: `${pin.x}%`,
              top: `${pin.y}%`,
              backgroundColor: theme.color,
            }}
            href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(`${pin.label}, Hyderabad, India`)}`}
            target="_blank"
            rel="noreferrer"
            title={`${pin.order > 0 ? `${pin.order}. ` : ""}${pin.label}`}
          >
            {pin.kind === "stay" ? "🛏" : pin.order}
          </a>
        );
      })}

      <div className="plan-visual-legend">
        <span><i style={{ background: CATEGORY_THEME.place.color }} /> Places</span>
        <span><i style={{ background: CATEGORY_THEME.food.color }} /> Food</span>
        <span><i style={{ background: CATEGORY_THEME.stay.color }} /> Stay</span>
      </div>
    </div>
  );
}

export function PlanRouteMap({ pins, dayLabel }: { pins: RouteMapPin[]; dayLabel: string }) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const [mapType, setMapType] = useState<"roadmap" | "satellite">("roadmap");
  const center = pins[0] ? { lat: pins[0].lat, lng: pins[0].lng } : { lat: 17.385, lng: 78.4867 };

  return (
    <aside className="plan-map-pane" aria-label={`Route map for ${dayLabel}`}>
      <div className="plan-map-head">
        <div>
          <p className="eyebrow">ROUTE MAP</p>
          <h3>{dayLabel}</h3>
        </div>
        <div className="plan-map-controls">
          {apiKey && (
            <div className="plan-map-type-toggle" role="group" aria-label="Map view">
              <button
                type="button"
                className={mapType === "roadmap" ? "active" : ""}
                onClick={() => setMapType("roadmap")}
              >
                Map
              </button>
              <button
                type="button"
                className={mapType === "satellite" ? "active" : ""}
                onClick={() => setMapType("satellite")}
              >
                Satellite
              </button>
            </div>
          )}
          <span className="mono-metric plan-map-count">
            {pins.filter((p) => p.kind !== "stay").length} pins
          </span>
        </div>
      </div>

      {apiKey ? (
        <div className="plan-google-map-box">
          <APIProvider apiKey={apiKey}>
            <Map
              defaultCenter={center}
              defaultZoom={13}
              gestureHandling="greedy"
              mapTypeControl={false}
              streetViewControl={false}
              cameraControl={false}
              fullscreenControl
              zoomControl
              style={{ width: "100%", height: "100%" }}
            >
              <GoogleRouteOverlay pins={pins} mapType={mapType} />
            </Map>
          </APIProvider>
        </div>
      ) : (
        <>
          <VisualRouteCanvas pins={pins} />
          <p className="plan-map-key-hint">
            Add <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code> for live Google Map tiles. Click any pin to open in Maps ↗
          </p>
        </>
      )}

      {pins.length > 0 && (
        <ol className="plan-pin-index">
          {pins.map((pin) => (
            <li key={`idx-${pin.kind}-${pin.id}-${pin.order}`}>
              <span
                className="plan-pin-dot mono-metric"
                style={{ backgroundColor: CATEGORY_THEME[pin.kind].color }}
              >
                {pin.kind === "stay" ? "H" : pin.order}
              </span>
              <div>
                <strong>{pin.label}</strong>
                {pin.subtitle && <small>{pin.subtitle}</small>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
