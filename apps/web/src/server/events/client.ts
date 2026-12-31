import { eventType, Inngest } from "inngest";
import { z } from "zod";

export const cityIngestEvent = eventType("app/city.ingest", {
  schema: z.object({
    citySlug: z.string().min(1),
    countrySlug: z.string().min(1),
    requestedBy: z.string().optional(),
  }),
});

export const cityIngestRequestedEvent = eventType("city/ingest.requested", {
  schema: z.object({
    requestId: z.string().min(1),
    cityName: z.string().min(1),
    countryName: z.string(),
    requestedBy: z.string().optional(),
  }),
});

export const itineraryPdfRequestedEvent = eventType("app/itinerary.pdf.requested", {
  schema: z.object({
    tripId: z.string().min(1),
    userId: z.string().min(1),
  }),
});

export const statsRecomputeEvent = eventType("app/stats.recompute", {
  schema: z.object({
    placeId: z.string().optional(),
  }),
});

export const ugcPhotoSubmittedEvent = eventType("ugc/photo.submitted", {
  schema: z.object({
    contributionId: z.string().min(1),
    entityType: z.enum(["place", "food", "stay"]),
    entityId: z.string().min(1),
  }),
});

export const inngest = new Inngest({
  id: "wayfound-guides",
});
