import { NextResponse } from "next/server";

export const runtime = "nodejs";

const spec = {
  openapi: "3.0.3",
  info: {
    title: "Wayfound Guides API",
    version: "0.2.0",
    description: "Local-first travel discovery API. Seeded data is sample and unverified until a human verifies it.",
  },
  servers: [{ url: "/" }],
  tags: [{ name: "places" }, { name: "search" }, { name: "health" }],
  paths: {
    "/api/health": {
      get: {
        tags: ["health"],
        summary: "Health check",
        description: "Verifies the database connection.",
        responses: {
          200: { description: "Service healthy", content: { "application/json": { schema: { $ref: "#/components/schemas/Health" } } } },
          503: { description: "Service unavailable" },
        },
      },
    },
    "/api/places": {
      get: {
        tags: ["places"],
        summary: "List places in the hierarchy",
        description: "Browse country > state > city > village. Filter by type and/or parentId.",
        parameters: [
          { name: "type", in: "query", schema: { type: "string", enum: ["country", "state", "city", "village", "neighbourhood"] }, description: "Place type" },
          { name: "parentId", in: "query", schema: { type: "string" }, description: "Parent place id" },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
          { name: "offset", in: "query", schema: { type: "integer", minimum: 0, default: 0 } },
        ],
        responses: {
          200: {
            description: "A page of places",
            content: { "application/json": { schema: { $ref: "#/components/schemas/PlacesPage" } } },
          },
        },
      },
    },
    "/api/places/{slug}": {
      get: {
        tags: ["places"],
        summary: "Get a place with its spots",
        parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "A place and its spots", content: { "application/json": { schema: { $ref: "#/components/schemas/PlaceWithSpots" } } } },
          404: { description: "Place not found" },
        },
      },
    },
    "/api/search": {
      get: {
        tags: ["search"],
        summary: "Search spots by name, description, category or hook",
        parameters: [
          { name: "q", in: "query", required: true, schema: { type: "string" } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 50, default: 20 } },
        ],
        responses: {
          200: {
            description: "Matching spots",
            content: { "application/json": { schema: { $ref: "#/components/schemas/SearchResults" } } },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Health: {
        type: "object",
        properties: { status: { type: "string" }, service: { type: "string" }, time: { type: "string", format: "date-time" } },
      },
      Place: {
        type: "object",
        properties: {
          id: { type: "string" }, type: { type: "string" }, parentId: { type: ["string", "null"] },
          name: { type: "string" }, slug: { type: "string" }, lat: { type: ["number", "null"] },
          lng: { type: ["number", "null"] }, timezone: { type: ["string", "null"] }, anchorName: { type: ["string", "null"] },
        },
      },
      Spot: {
        type: "object",
        properties: {
          id: { type: "string" }, placeId: { type: "string" }, slug: { type: "string" }, name: { type: "string" },
          category: { type: "string" }, hook: { type: ["string", "null"] }, description: { type: "string" },
          lat: { type: ["number", "null"] }, lng: { type: ["number", "null"] },
          durationMin: { type: ["integer", "null"] }, durationMax: { type: ["integer", "null"] },
          hoursJson: {}, closedDays: { type: "array", items: { type: "string" } },
          seasons: { type: "array", items: { type: "string" } }, avoidNote: { type: ["string", "null"] },
          ratingAvg: { type: ["number", "null"] }, ratingCount: { type: "integer" }, status: { type: "string" },
        },
      },
      Cost: {
        type: "object",
        properties: {
          id: { type: "string" }, spotId: { type: "string" }, visitorType: { type: "string" }, label: { type: "string" },
          amountMin: { type: ["number", "null"] }, amountMax: { type: ["number", "null"] }, currency: { type: "string" },
          taxesExtra: { type: "boolean" }, note: { type: ["string", "null"] },
        },
      },
      Verification: {
        type: "object",
        properties: {
          id: { type: "string" }, entityType: { type: "string" }, entityId: { type: "string" },
          verifiedAt: { type: ["string", "null"], format: "date-time" },
          sourceUrl: { type: ["string", "null"] }, verifiedBy: { type: ["string", "null"] }, status: { type: "string" },
        },
      },
      PlaceWithSpots: {
        type: "object",
        properties: { place: { $ref: "#/components/schemas/Place" }, spots: { type: "array", items: { $ref: "#/components/schemas/Spot" } } },
      },
      SpotWithDetails: {
        type: "object",
        allOf: [
          { $ref: "#/components/schemas/Spot" },
          { type: "object", properties: { place: { $ref: "#/components/schemas/Place" }, costs: { type: "array", items: { $ref: "#/components/schemas/Cost" } }, verifications: { type: "array", items: { $ref: "#/components/schemas/Verification" } } } },
        ],
      },
      PlacesPage: {
        type: "object",
        properties: {
          places: { type: "array", items: { $ref: "#/components/schemas/Place" } },
          total: { type: "integer" }, limit: { type: "integer" }, offset: { type: "integer" },
        },
      },
      SearchResults: {
        type: "object",
        properties: { query: { type: "string" }, results: { type: "array", items: { $ref: "#/components/schemas/Spot" } } },
      },
      Error: { type: "object", properties: { error: { type: "string" }, issues: {} } },
    },
  },
};

export async function GET() {
  return NextResponse.json(spec);
}
