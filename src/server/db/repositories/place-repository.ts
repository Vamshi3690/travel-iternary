import { and, desc, eq, gt, ilike, isNotNull, lt, or, count, type SQL } from "drizzle-orm";
import { type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/server/db/schema";
import type { PlaceRepository, PlaceFilter, PlaceWithSpots, SpotWithDetails, NearbySpot } from "./index";
import { haversineKm } from "./index";
import type { Place, Spot, Cost, Verification } from "./types";

type DbRow = Record<string, unknown>;

function mapPlace(row: DbRow): Place {
  return {
    id: row.id as string,
    type: row.type as string,
    parentId: (row.parentId as string) ?? null,
    name: row.name as string,
    slug: row.slug as string,
    lat: row.lat == null ? null : Number(row.lat),
    lng: row.lng == null ? null : Number(row.lng),
    timezone: (row.timezone as string) ?? null,
    anchorName: (row.anchorName as string) ?? null,
    createdAt: row.createdAt instanceof Date ? row.createdAt : new Date(row.createdAt as string),
  };
}

function mapSpot(row: DbRow): Spot {
  return {
    id: row.id as string,
    placeId: row.placeId as string,
    slug: row.slug as string,
    name: row.name as string,
    category: row.category as string,
    hook: (row.hook as string) ?? null,
    description: row.description as string,
    lat: row.lat == null ? null : Number(row.lat),
    lng: row.lng == null ? null : Number(row.lng),
    durationMin: row.durationMin == null ? null : Number(row.durationMin),
    durationMax: row.durationMax == null ? null : Number(row.durationMax),
    hoursJson: row.hoursJson ?? null,
    closedDays: Array.isArray(row.closedDays) ? (row.closedDays as string[]) : null,
    seasons: Array.isArray(row.seasons) ? (row.seasons as string[]) : null,
    avoidNote: (row.avoidNote as string) ?? null,
    ratingAvg: row.ratingAvg == null ? null : Number(row.ratingAvg),
    ratingCount: Number(row.ratingCount ?? 0),
    status: row.status as string,
    createdAt: row.createdAt instanceof Date ? row.createdAt : new Date(row.createdAt as string),
  };
}

function mapCost(row: DbRow): Cost {
  return {
    id: row.id as string,
    spotId: row.spotId as string,
    visitorType: row.visitorType as string,
    label: row.label as string,
    amountMin: row.amountMin == null ? null : Number(row.amountMin),
    amountMax: row.amountMax == null ? null : Number(row.amountMax),
    currency: row.currency as string,
    taxesExtra: Boolean(row.taxesExtra),
    note: (row.note as string) ?? null,
  };
}

function mapVerification(row: DbRow): Verification {
  return {
    id: row.id as string,
    entityType: row.entityType as string,
    entityId: row.entityId as string,
    verifiedAt: row.verifiedAt instanceof Date ? row.verifiedAt : (row.verifiedAt ? new Date(row.verifiedAt as string) : null),
    sourceUrl: (row.sourceUrl as string) ?? null,
    verifiedBy: (row.verifiedBy as string) ?? null,
    status: row.status as string,
  };
}

const MAX_HIERARCHY_DEPTH = 10;

/** Build a PlaceRepository on top of any Drizzle/Postgres client. Distance queries go through
 * getNearby (bounding-box prefilter in SQL + haversine in JS) so PostGIS can replace it later. */
export function makePlaceRepository(db: NodePgDatabase<typeof schema>): PlaceRepository {
  return {
    async listPlaces(filter: PlaceFilter = {}) {
      const conditions: SQL[] = [];
      if (filter.type) conditions.push(eq(schema.places.type, filter.type));
      if (filter.parentId) conditions.push(eq(schema.places.parentId, filter.parentId));
      const where = conditions.length ? and(...conditions) : undefined;

      const [places, totalRows] = await Promise.all([
        db.select().from(schema.places).where(where).orderBy(schema.places.name).limit(filter.limit ?? 20).offset(filter.offset ?? 0),
        db.select({ count: count() }).from(schema.places).where(where),
      ]);

      return {
        places: places.map((row) => mapPlace(row as DbRow)),
        total: Number(totalRows[0]?.count ?? 0),
      };
    },

    async getPlace(slug: string) {
      const [row] = await db.select().from(schema.places).where(eq(schema.places.slug, slug));
      if (!row) return null;
      return mapPlace(row as DbRow);
    },

    async getPlaceWithSpots(slug: string) {
      const place = await this.getPlace(slug);
      if (!place) return null;
      const rows = await db
        .select()
        .from(schema.spots)
        .where(and(eq(schema.spots.placeId, place.id), eq(schema.spots.status, "active")))
        .orderBy(schema.spots.name);
      return { place, spots: rows.map((row) => mapSpot(row as DbRow)) };
    },

    async getPlaceWithSpotsDetails(slug: string) {
      const place = await this.getPlace(slug);
      if (!place) return null;
      const spotRows = await db
        .select()
        .from(schema.spots)
        .where(and(eq(schema.spots.placeId, place.id), eq(schema.spots.status, "active")))
        .orderBy(schema.spots.name);
      const spotIds = spotRows.map((row) => row.id as string);
      const costRows = spotIds.length
        ? await db.select().from(schema.costs).where(or(...spotIds.map((id) => eq(schema.costs.spotId, id))))
        : [];
      const verificationRows = spotIds.length
        ? await db
            .select()
            .from(schema.verifications)
            .where(
              or(
                ...spotIds.map((id) =>
                  and(
                    eq(schema.verifications.entityType, "spot"),
                    eq(schema.verifications.entityId, id),
                  ),
                ),
              ),
            )
        : [];

      const costsBySpot = new Map<string, Cost[]>();
      const verificationsBySpot = new Map<string, Verification[]>();
      for (const row of costRows) {
        const c = mapCost(row as DbRow);
        (costsBySpot.get(c.spotId) ?? []).push(c);
        costsBySpot.set(c.spotId, costsBySpot.get(c.spotId)!);
      }
      for (const row of verificationRows) {
        const v = mapVerification(row as DbRow);
        (verificationsBySpot.get(v.entityId) ?? []).push(v);
        verificationsBySpot.set(v.entityId, verificationsBySpot.get(v.entityId)!);
      }

      const spots = spotRows.map((row) => {
        const spot = mapSpot(row as DbRow);
        return {
          ...spot,
          place,
          costs: costsBySpot.get(spot.id) ?? [],
          verifications: verificationsBySpot.get(spot.id) ?? [],
        } as SpotWithDetails;
      });
      return { place, spots };
    },

    async getSpot(slug: string) {
      const [spotRow] = await db.select().from(schema.spots).where(eq(schema.spots.slug, slug));
      if (!spotRow) return null;
      const spot = mapSpot(spotRow as DbRow);
      const [placeRow] = await db.select().from(schema.places).where(eq(schema.places.id, spot.placeId));
      const costRows = await db.select().from(schema.costs).where(eq(schema.costs.spotId, spot.id));
      const verificationRows = await db
        .select()
        .from(schema.verifications)
        .where(and(eq(schema.verifications.entityType, "spot"), eq(schema.verifications.entityId, spot.id)));
      return {
        ...spot,
        place: placeRow ? mapPlace(placeRow as DbRow) : null,
        costs: costRows.map((row) => mapCost(row as DbRow)),
        verifications: verificationRows.map((row) => mapVerification(row as DbRow)),
      } as SpotWithDetails;
    },

    async searchPlaces(query: string, limit = 20) {
      const like = `%${query}%`;
      const rows = await db
        .select()
        .from(schema.spots)
        .where(
          and(
            eq(schema.spots.status, "active"),
            or(
              ilike(schema.spots.name, like),
              ilike(schema.spots.description, like),
              ilike(schema.spots.category, like),
              ilike(schema.spots.hook, like),
            ),
          ),
        )
        .orderBy(desc(schema.spots.ratingAvg))
        .limit(limit);
      return rows.map((row) => mapSpot(row as DbRow));
    },

    async getHierarchy(slug: string) {
      const place = await this.getPlace(slug);
      if (!place) return null;
      const chain: Place[] = [];
      let depth = 0;
      for (let current: Place | null = place; current && depth < MAX_HIERARCHY_DEPTH; ) {
        chain.push(current);
        if (!current.parentId) break;
        const [parentRow] = await db.select().from(schema.places).where(eq(schema.places.id, current.parentId));
        if (!parentRow) break;
        current = mapPlace(parentRow as DbRow);
        depth += 1;
      }
      const result: { country?: Place; state?: Place; city?: Place; village?: Place } = {};
      for (const item of chain) {
        if (item.type === "country") result.country = item;
        else if (item.type === "state") result.state = item;
        else if (item.type === "city") result.city = item;
        else if (item.type === "village" || item.type === "neighbourhood") result.village = item;
      }
      return result;
    },

    async getNearby(lat: number, lng: number, options = {}) {
      const radiusKm = options.radiusKm ?? 10;
      const limit = options.limit ?? 25;
      const latDelta = radiusKm / 111.32;
      const lngDelta = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));

      const candidateRows = await db
        .select()
        .from(schema.spots)
        .where(
          and(
            eq(schema.spots.status, "active"),
            isNotNull(schema.spots.lat),
            isNotNull(schema.spots.lng),
            gt(schema.spots.lat, lat - latDelta),
            lt(schema.spots.lat, lat + latDelta),
            gt(schema.spots.lng, lng - lngDelta),
            lt(schema.spots.lng, lng + lngDelta),
          ),
        );

      const placeIds = new Set(candidateRows.map((row) => row.placeId as string));
      const placesById = new Map<string, Place>();
      if (placeIds.size) {
        const placeRows = await db
          .select()
          .from(schema.places)
          .where(or(...Array.from(placeIds).map((id) => eq(schema.places.id, id))));
        for (const row of placeRows) {
          const p = mapPlace(row as DbRow);
          placesById.set(p.id, p);
        }
      }

      const nearby: NearbySpot[] = [];
      for (const row of candidateRows) {
        const spotLat = row.lat == null ? null : Number(row.lat);
        const spotLng = row.lng == null ? null : Number(row.lng);
        if (spotLat == null || spotLng == null) continue;
        const distanceKm = haversineKm(lat, lng, spotLat, spotLng);
        if (distanceKm > radiusKm) continue;
        nearby.push({ ...mapSpot(row as DbRow), place: placesById.get(row.placeId as string) ?? undefined, distanceKm });
      }
      nearby.sort((a, b) => a.distanceKm - b.distanceKm);
      return nearby.slice(0, limit);
    },
  };
}

export { PlaceRepository, PlaceFilter, PlaceWithSpots, SpotWithDetails, NearbySpot };
export type { Place, Spot, Cost, Verification };
export { haversineKm };
