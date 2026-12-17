import { places, spots, costs, verifications } from "@/server/db/seed";

type DbRow = Record<string, unknown>;

type MemPlace = {
  id: string;
  type: string;
  parentId: string | null;
  name: string;
  slug: string;
  lat: number | null;
  lng: number | null;
  timezone: string | null;
  anchorName: string | null;
  createdAt: Date;
};

type MemSpot = {
  id: string;
  placeId: string;
  slug: string;
  name: string;
  category: string;
  hook: string | null;
  description: string;
  lat: number | null;
  lng: number | null;
  durationMin: number | null;
  durationMax: number | null;
  hoursJson: unknown;
  closedDays: string[] | null;
  seasons: string[] | null;
  avoidNote: string | null;
  ratingAvg: number | null;
  ratingCount: number;
  status: string;
  createdAt: Date;
};

type MemCost = {
  id: string;
  spotId: string;
  visitorType: string;
  label: string;
  amountMin: number | null;
  amountMax: number | null;
  currency: string;
  taxesExtra: boolean;
  note: string | null;
};

type MemVerification = {
  id: string;
  entityType: string;
  entityId: string;
  verifiedAt: Date | null;
  sourceUrl: string | null;
  verifiedBy: string | null;
  status: string;
};

type MemSpotWithDetails = MemSpot & {
  place: MemPlace | null;
  costs: MemCost[];
  verifications: MemVerification[];
};

function mapPlace(row: DbRow): MemPlace {
  return {
    id: row.id as string,
    type: row.type as string,
    parentId: (row.parentId as string) ?? null,
    name: row.name as string,
    slug: row.slug as string,
    lat: (row.lat as number) ?? null,
    lng: (row.lng as number) ?? null,
    timezone: (row.timezone as string) ?? null,
    anchorName: (row.anchorName as string) ?? null,
    createdAt: new Date(),
  };
}

function mapSpot(row: DbRow): MemSpot {
  return {
    id: row.id as string,
    placeId: (row.placeId ?? row.place_id) as string,
    slug: row.slug as string,
    name: row.name as string,
    category: row.category as string,
    hook: (row.hook as string) ?? null,
    description: row.description as string,
    lat: (row.lat as number) ?? null,
    lng: (row.lng as number) ?? null,
    durationMin: (row.durationMin as number) ?? null,
    durationMax: (row.durationMax as number) ?? null,
    hoursJson: row.hoursJson ?? null,
    closedDays: Array.isArray(row.closedDays) ? (row.closedDays as string[]) : null,
    seasons: Array.isArray(row.seasons) ? (row.seasons as string[]) : null,
    avoidNote: (row.avoidNote as string) ?? null,
    ratingAvg: (row.ratingAvg as number) ?? null,
    ratingCount: Number(row.ratingCount ?? 0),
    status: row.status as string,
    createdAt: new Date(),
  };
}

function mapCost(row: DbRow): MemCost {
  return {
    id: row.id as string,
    spotId: (row.spotId ?? row.spot_id) as string,
    visitorType: (row.visitorType ?? row.visitor_type) as string,
    label: row.label as string,
    amountMin: row.amountMin == null ? null : Number(row.amountMin),
    amountMax: row.amountMax == null ? null : Number(row.amountMax),
    currency: row.currency as string,
    taxesExtra: Boolean(row.taxesExtra),
    note: (row.note as string) ?? null,
  };
}

function mapVerification(row: DbRow): MemVerification {
  return {
    id: row.id as string,
    entityType: (row.entityType ?? row.entity_type) as string,
    entityId: (row.entityId ?? row.entity_id) as string,
    verifiedAt: row.verifiedAt instanceof Date ? row.verifiedAt : new Date(row.verifiedAt as string),
    sourceUrl: (row.sourceUrl ?? row.source_url) as string ?? null,
    verifiedBy: (row.verifiedBy ?? row.verified_by) as string ?? null,
    status: row.status as string,
  };
}

const placeIndex = new Map(places.map((p) => [p.slug, mapPlace(p)]));
const spotIndex = new Map(spots.map((s) => [s.slug, mapSpot(s)]));
const costIndex = new Map<string, MemCost[]>();
const verificationIndex = new Map<string, MemVerification[]>();

for (const c of costs) {
  const m = mapCost(c);
  (costIndex.get(m.spotId) ?? []).push(m);
  costIndex.set(m.spotId, costIndex.get(m.spotId)!);
}
for (const v of verifications) {
  const m = mapVerification(v);
  (verificationIndex.get(m.entityId) ?? []).push(m);
  verificationIndex.set(m.entityId, verificationIndex.get(m.entityId)!);
}

/** In-memory repository for development. Satisfies the PlaceRepository interface
 * without PGlite's file-system path issues under Next.js/Node 26. */
export function makeMemoryRepository() {
  return {
    async listPlaces(filter: { type?: string; parentId?: string; limit?: number; offset?: number } = {}) {
      let filtered = places.map((p) => mapPlace(p));
      if (filter.type) filtered = filtered.filter((p) => p.type === filter.type);
      if (filter.parentId) filtered = filtered.filter((p) => p.parentId === filter.parentId);
      filtered.sort((a, b) => a.name.localeCompare(b.name));
      const page = filtered.slice(filter.offset ?? 0, (filter.offset ?? 0) + (filter.limit ?? 20));
      return { places: page, total: filtered.length };
    },

    async getPlace(slug: string) {
      return placeIndex.get(slug) ?? null;
    },

    async getPlaceWithSpots(slug: string) {
      const place = placeIndex.get(slug);
      if (!place) return null;
      const spotList = spots.filter((s) => s.placeId === place.id).map((s) => mapSpot(s));
      return { place, spots: spotList };
    },

    async getPlaceWithSpotsDetails(slug: string) {
      const place = placeIndex.get(slug);
      if (!place) return null;
      const spotList = spots
        .filter((s) => s.placeId === place.id)
        .map((s) => {
          const spot = mapSpot(s);
          return {
            ...spot,
            place,
            costs: costIndex.get(spot.id) ?? [],
            verifications: verificationIndex.get(spot.id) ?? [],
          } as MemSpotWithDetails;
        });
      return { place, spots: spotList };
    },

    async getSpot(slug: string) {
      const spot = spotIndex.get(slug);
      if (!spot) return null;
      const place = placeIndex.get(spot.placeId);
      return {
        ...spot,
        place: place ?? null,
        costs: costIndex.get(spot.id) ?? [],
        verifications: verificationIndex.get(spot.id) ?? [],
      } as MemSpotWithDetails;
    },

    async searchPlaces(query: string, limit = 20) {
      const term = query.trim().toLocaleLowerCase();
      const matched = spots.filter((s) => {
        const searchable = [s.name, s.description, s.category, s.hook]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase();
        return !term || searchable.includes(term);
      });
      return matched.map((s) => mapSpot(s)).slice(0, limit);
    },

    async getHierarchy() {
      return null;
    },

    async getNearby() {
      return [];
    },
  };
}

export type { MemPlace, MemSpot, MemCost, MemVerification, MemSpotWithDetails };
