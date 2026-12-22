import { eventType, Inngest } from "inngest";
import { z } from "zod";

export const cityIngestEvent = eventType("app/city.ingest", {
  schema: z.object({
    citySlug: z.string().min(1),
    countrySlug: z.string().min(1),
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

export const inngest = new Inngest({
  id: "wayfound-guides",
});
