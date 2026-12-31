import type {
  CreateItineraryInput,
  NearbyResponseDTO,
  SharedItinerary,
  SharedStayDTO,
} from "@wayfound/shared";

/**
 * Mobile API client talking exclusively to the Next.js REST API (`apps/web`).
 * NEVER put Neon DATABASE_URL inside the mobile bundle.
 * On physical phones, set EXPO_PUBLIC_API_BASE_URL to your computer's LAN IP (e.g. http://192.168.1.42:3000).
 */
export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL || "http://192.168.1.10:3000"
).replace(/\/+$/, "");

async function apiFetch<T>(
  path: string,
  options?: { method?: string; body?: unknown; token?: string | null },
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options?.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options?.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options?.method ?? "GET",
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`API ${response.status}: ${errText || response.statusText}`);
  }
  return (await response.json()) as T;
}

export function fetchItineraries(token?: string | null) {
  return apiFetch<{ authenticated: boolean; itineraries: SharedItinerary[] }>(
    "/api/itineraries",
    { token },
  );
}

export function createItinerary(input: CreateItineraryInput, token: string) {
  return apiFetch<SharedItinerary>("/api/itineraries", {
    method: "POST",
    body: input,
    token,
  });
}

export function fetchNearby(lat: number, lng: number, k = 2) {
  return apiFetch<NearbyResponseDTO>(
    `/api/nearby?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}&k=${k}`,
  );
}

export function fetchStays(params?: { tier?: string; q?: string }) {
  const qs = new URLSearchParams();
  if (params?.tier) qs.set("tier", params.tier);
  if (params?.q) qs.set("q", params.q);
  const query = qs.toString();
  return apiFetch<{ count: number; stays: SharedStayDTO[] }>(
    `/api/stays${query ? `?${query}` : ""}`,
  );
}
