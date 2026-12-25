"use client";

import { useEffect, useMemo } from "react";
import { APIProvider, Map, useMap } from "@vis.gl/react-google-maps";
import { cellToBoundary, gridDisk, latLngToCell } from "h3-js";

export type H3MapSpot = {
  id: string;
  name: string;
  category: string;
  lat: number | null;
  lng: number | null;
  h3Index: string | null;
};

type H3MapProps = {
  center: { lat: number; lng: number };
  cells?: string[];
  centerCell?: string;
  spots?: H3MapSpot[];
  zoom?: number;
  height?: string;
  onCellClick?: (cell: string) => void;
};

function H3PolygonLayer({
  cells,
  centerCell,
  spots = [],
  onCellClick,
}: {
  cells: string[];
  centerCell: string;
  spots?: H3MapSpot[];
  onCellClick?: (cell: string) => void;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;

    const overlays: google.maps.Polygon[] = [];
    const markers: google.maps.Marker[] = [];
    const listeners: google.maps.MapsEventListener[] = [];

    for (const cell of cells) {
      // cellToBoundary(cell, false) returns [lat, lng][] pairs matching Google Maps.
      const boundary = cellToBoundary(cell, false);
      const paths = boundary.map(([lat, lng]) => ({ lat, lng }));
      const isCenter = cell === centerCell;

      const polygon = new google.maps.Polygon({
        paths,
        strokeColor: isCenter ? "#B3382C" : "#FF5A5F",
        strokeOpacity: isCenter ? 0.95 : 0.72,
        strokeWeight: isCenter ? 2.5 : 1.4,
        fillColor: isCenter ? "#FF5A5F" : "#FF5A5F",
        fillOpacity: isCenter ? 0.34 : 0.14,
        clickable: Boolean(onCellClick),
        map,
      });

      if (onCellClick) {
        listeners.push(polygon.addListener("click", () => onCellClick(cell)));
      }
      overlays.push(polygon);
    }

    for (const spot of spots) {
      if (spot.lat == null || spot.lng == null) continue;
      markers.push(
        new google.maps.Marker({
          position: { lat: spot.lat, lng: spot.lng },
          title: `${spot.name} (${spot.category})`,
          map,
        }),
      );
    }

    // Clean up all polygons, listeners, and markers when cells change or component unmounts.
    return () => {
      for (const listener of listeners) listener.remove();
      for (const polygon of overlays) polygon.setMap(null);
      for (const marker of markers) marker.setMap(null);
    };
  }, [map, cells, centerCell, spots, onCellClick]);

  return null;
}

export function H3Map({
  center,
  cells,
  centerCell,
  spots = [],
  zoom = 14,
  height = "460px",
  onCellClick,
}: H3MapProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  const computed = useMemo(() => {
    const resolvedCenter = centerCell ?? latLngToCell(center.lat, center.lng, 9);
    const resolvedCells = cells && cells.length > 0 ? cells : gridDisk(resolvedCenter, 2);
    return { resolvedCenter, resolvedCells };
  }, [center.lat, center.lng, centerCell, cells]);

  if (!apiKey) {
    return (
      <div className="h3-map-fallback" style={{ minHeight: height }} role="region" aria-label="H3 Map configuration required">
        <p className="eyebrow">GOOGLE MAPS KEY REQUIRED</p>
        <h3>Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to render the live map</h3>
        <p>
          Uber H3 resolution-9 indexing is active and computed{" "}
          <strong className="mono-metric">{computed.resolvedCells.length}</strong> hexagon cells
          around center cell <code className="mono-metric">{computed.resolvedCenter}</code>.
        </p>
        <div className="h3-cell-preview mono-metric">
          {computed.resolvedCells.slice(0, 7).map((cell) => (
            <span
              key={cell}
              className={cell === computed.resolvedCenter ? "h3-cell-pill center" : "h3-cell-pill"}
            >
              {cell}
            </span>
          ))}
          {computed.resolvedCells.length > 7 && (
            <span className="h3-cell-pill">+{computed.resolvedCells.length - 7} more</span>
          )}
        </div>
        <p className="h3-map-hint">
          Set <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code> and restart{" "}
          <code>npm run dev</code> to display the interactive Google Map with hexagon overlays.
        </p>
      </div>
    );
  }

  return (
    <div className="h3-map-shell" style={{ height }}>
      <APIProvider apiKey={apiKey}>
        <Map
          defaultCenter={center}
          center={center}
          defaultZoom={zoom}
          gestureHandling="greedy"
          disableDefaultUI={false}
          style={{ width: "100%", height: "100%" }}
        >
          <H3PolygonLayer
            cells={computed.resolvedCells}
            centerCell={computed.resolvedCenter}
            spots={spots}
            onCellClick={onCellClick}
          />
        </Map>
      </APIProvider>
    </div>
  );
}
