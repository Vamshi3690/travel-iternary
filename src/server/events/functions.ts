import { count, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import {
  cityIngestEvent,
  cityIngestRequestedEvent,
  inngest,
  itineraryPdfRequestedEvent,
  statsRecomputeEvent,
  ugcPhotoSubmittedEvent,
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

/** Process on-demand city guide requests emitted from global search fallback. */
export const onDemandCityIngestJob = inngest.createFunction(
  { id: "on-demand-city-ingest", triggers: [cityIngestRequestedEvent] },
  async ({ event, step }) => {
    const { requestId, cityName, countryName } = event.data;
    await step.run("mark-request-queued", async () => {
      const db = await getDb();
      await db
        .update(schema.cityRequests)
        .set({ status: "queued" })
        .where(eq(schema.cityRequests.id, requestId));
    });

    logger.info({ requestId, cityName, countryName }, "on-demand city ingest requested");
    return { status: "queued", requestId, cityName, countryName };
  },
);

/** Audit/re-index hook fired asynchronously whenever a traveler submits a UGC photo. */
export const ugcPhotoAuditJob = inngest.createFunction(
  { id: "ugc-photo-audit", triggers: [ugcPhotoSubmittedEvent] },
  async ({ event, step }) => {
    const record = await step.run("load-contribution", async () => {
      const db = await getDb();
      const [row] = await db
        .select()
        .from(schema.entityContributions)
        .where(eq(schema.entityContributions.id, event.data.contributionId));
      return row ?? null;
    });

    logger.info(
      {
        contributionId: event.data.contributionId,
        status: record?.moderationStatus,
        score: record?.aestheticScore,
      },
      "processed ugc/photo.submitted event",
    );

    return {
      contributionId: event.data.contributionId,
      status: record?.moderationStatus ?? "missing",
      isHeroCover: record?.isHeroCover ?? false,
    };
  },
);

export const inngestFunctions = [
  ingestCityJob,
  onDemandCityIngestJob,
  generateItineraryPdfJob,
  recomputeStatsJob,
  ugcPhotoAuditJob,
];
