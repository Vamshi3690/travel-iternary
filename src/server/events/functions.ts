import { count, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import {
  cityIngestEvent,
  inngest,
  itineraryPdfRequestedEvent,
  statsRecomputeEvent,
} from "@/server/events/client";
import { logger } from "@/server/lib/logger";

/** Validate and register a city ingestion request asynchronously. */
export const ingestCityJob = inngest.createFunction(
  { id: "ingest-city", triggers: [cityIngestEvent] },
  async ({ event, step }) => {
    const { citySlug, countrySlug } = event.data;

    const existing = await step.run("check-existing-place", async () => {
      const db = await getDb();
      const [place] = await db
        .select({ id: schema.places.id, slug: schema.places.slug })
        .from(schema.places)
        .where(eq(schema.places.slug, citySlug));
      return place ?? null;
    });

    await step.run("log-ingestion-status", async () => {
      logger.info(
        { citySlug, countrySlug, exists: Boolean(existing) },
        "city ingestion job processed",
      );
    });

    return {
      status: existing ? "already_present" : "queued_for_dataset",
      citySlug,
      countrySlug,
      placeId: existing?.id ?? null,
    };
  },
);

/** Prepare a structured itinerary export payload for PDF rendering/upload to R2. */
export const generateItineraryPdfJob = inngest.createFunction(
  { id: "generate-itinerary-pdf", triggers: [itineraryPdfRequestedEvent] },
  async ({ event, step }) => {
    const { tripId, userId } = event.data;

    const trip = await step.run("load-trip", async () => {
      const db = await getDb();
      const [row] = await db
        .select({
          id: schema.trips.id,
          userId: schema.trips.userId,
          title: schema.trips.title,
        })
        .from(schema.trips)
        .where(eq(schema.trips.id, tripId));
      if (!row || row.userId !== userId) return null;

      const items = await db
        .select()
        .from(schema.tripItems)
        .where(eq(schema.tripItems.tripId, tripId));

      return { ...row, itemCount: items.length };
    });

    if (!trip) {
      return { status: "skipped", reason: "trip_not_found_or_unauthorized" };
    }

    return {
      status: "ready",
      tripId: trip.id,
      title: trip.title,
      itemCount: trip.itemCount,
    };
  },
);

/** Recompute spot/place aggregate counts for dashboards and freshness checks. */
export const recomputeStatsJob = inngest.createFunction(
  { id: "recompute-stats", triggers: [statsRecomputeEvent] },
  async ({ event, step }) => {
    const summary = await step.run("aggregate-counts", async () => {
      const db = await getDb();
      const [{ value: totalPlaces }] = await db.select({ value: count() }).from(schema.places);
      const [{ value: totalSpots }] = event.data.placeId
        ? await db
            .select({ value: count() })
            .from(schema.spots)
            .where(eq(schema.spots.placeId, event.data.placeId))
        : await db.select({ value: count() }).from(schema.spots);
      const [{ value: totalUsers }] = await db.select({ value: count() }).from(schema.users);

      return {
        placeId: event.data.placeId ?? null,
        totalPlaces: Number(totalPlaces),
        totalSpots: Number(totalSpots),
        totalUsers: Number(totalUsers),
        computedAt: new Date().toISOString(),
      };
    });

    logger.info(summary, "stats recomputed");
    return summary;
  },
);

export const inngestFunctions = [ingestCityJob, generateItineraryPdfJob, recomputeStatsJob];
