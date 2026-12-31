import { z } from "zod";

export const tripStopSchema = z.object({
  placeId: z.string().min(1),
  day: z.number().int().min(1).max(14),
});

export const tripStaySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  area: z.string().default(""),
});

export const createItinerarySchema = z.object({
  title: z.string().trim().min(2).max(120),
  city: z.string().trim().min(1).max(80).default("Hyderabad"),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dayCount: z.number().int().min(1).max(14),
  stops: z.array(tripStopSchema),
  stays: z.array(tripStaySchema).optional(),
});

export type CreateItineraryInput = z.infer<typeof createItinerarySchema>;

export const nearbyQuerySchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  k: z.number().int().min(0).max(4).default(2),
});
