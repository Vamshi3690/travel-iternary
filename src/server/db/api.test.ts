import { describe, expect, it, afterAll } from "vitest";

import { initDb, closeDb } from "@/server/db";
import { GET as healthHandler } from "@/app/api/health/route";
import { GET as placesHandler } from "@/app/api/places/route";
import { GET as spotHandler } from "@/app/api/places/[slug]/route";
import { GET as searchHandler } from "@/app/api/search/route";
import { GET as docsHandler } from "@/app/api/docs/route";

describe("API routes", () => {
  it("health reports ok", async () => {
    await initDb();
    const res = await healthHandler();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.status).toBe("ok");
  });

  it("lists places of a type", async () => {
    const res = await placesHandler(new Request("http://localhost/api/places?type=city&limit=5"));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.places.length).toBeLessThanOrEqual(5);
    expect(body.places.find((p: { slug: string }) => p.slug === "hyderabad")).toBeDefined();
  });

  it("gets a place with spots", async () => {
    const res = await spotHandler(new Request("http://localhost/api/places/hyderabad"), { params: Promise.resolve({ slug: "hyderabad" }) });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.place.slug).toBe("hyderabad");
    expect(Array.isArray(body.spots)).toBe(true);
    expect(body.spots.length).toBe(53);
  });

  it("returns 404 for unknown place", async () => {
    const res = await spotHandler(new Request("http://localhost/api/places/nope"), { params: Promise.resolve({ slug: "nope" }) });
    expect(res.status).toBe(404);
  });

  it("searches spots", async () => {
    const res = await searchHandler(new Request("http://localhost/api/search?q=zoo"));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.query).toBe("zoo");
    expect(body.results.find((s: { slug: string }) => s.slug === "nehru-zoological-park")).toBeDefined();
  });

  it("serves the OpenAPI document", async () => {
    const res = await docsHandler();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.openapi).toBe("3.0.3");
    expect(body.paths["/api/places/{slug}"]).toBeDefined();
  });
});

afterAll(async () => {
  await closeDb();
});
