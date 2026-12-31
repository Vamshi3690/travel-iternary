import { cellToBoundary, gridDisk, latLngToCell } from "h3-js";
import type { H3HexPolygon, LatLng } from "./types";

export const H3_CLUSTER_RESOLUTION = 7;
export const H3_STREET_RESOLUTION = 9;

export function latLngToH3(lat: number, lng: number, resolution = H3_STREET_RESOLUTION): string {
  return latLngToCell(lat, lng, resolution);
}

export function h3Disk(lat: number, lng: number, k = 2, resolution = H3_STREET_RESOLUTION) {
  const centerCell = latLngToCell(lat, lng, resolution);
  const cells = gridDisk(centerCell, Math.min(Math.max(Math.trunc(k), 0), 4));
  return { centerCell, cells, resolution };
}

export function h3BoundaryLatLng(cell: string): LatLng[] {
  return cellToBoundary(cell).map(([lat, lng]) => ({ lat, lng }));
}

export function h3DiskPolygons(
  lat: number,
  lng: number,
  k = 2,
  resolution = H3_STREET_RESOLUTION,
): { centerCell: string; polygons: H3HexPolygon[] } {
  const { centerCell, cells } = h3Disk(lat, lng, k, resolution);
  return {
    centerCell,
    polygons: cells.map((cell) => ({ cell, boundary: h3BoundaryLatLng(cell) })),
  };
}

export function kmBetween(a: LatLng, b: LatLng): number {
  const rad = (n: number) => (n * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}
