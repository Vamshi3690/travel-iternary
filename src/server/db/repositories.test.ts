import { describe, expect, it, afterAll } from "vitest";

import { initDb, closeDb } from "@/server/db";
import { makePlaceRepository } from "@/server/db/repositories/place-repository";
import { haversineKm } from "@/server/db/repositories";

let db: Awaited<ReturnType<typeof initDb>>;

describe("place repository (PGlite)", () => {
  it("runs migrations and seeds reference data", async () => {
    db = await initDb();
    const repository = makePlaceRepository(db);

    const countries = await repository.listPlaces({ type: "country" });
    expect(countries.places.map((p) => p.slug).sort()).toEqual(["india", "japan", "morocco", "peru"]);
    expect(countries.total).toBe(4);

    const states = await repository.listPlaces({ type: "state", parentId: "india" });
    expect(states.places.map((p) => p.slug).sort()).toEqual(["karnataka", "madhya-pradesh", "telangana", "uttarakhand"]);

    const hyderabad = await repository.getPlace("hyderabad");
    expect(hyderabad?.name).toBe("Hyderabad");
    expect(hyderabad?.anchorName).toBe("Charminar");
  });

  it("serves a city with its spots (53 Hyderabad seed listings)", async () => {
    const repository = makePlaceRepository(db);
    const result = await repository.getPlaceWithSpots("hyderabad");
    expect(result).not.toBeNull();
    expect(result!.spots.length).toBe(53);
    expect(result!.spots.find((s) => s.slug === "charminar")?.category).toBe("Monument");
    expect(result!.spots.find((s) => s.slug === "nehru-zoological-park")?.closedDays).toEqual(["Monday"]);
  });

  it("serves a spot with costs and no verification rows", async () => {
    const repository = makePlaceRepository(db);
    const spot = await repository.getSpot("charminar");
    expect(spot?.name).toBe("Charminar");
    expect(spot?.costs.some((c) => c.visitorType === "indian_adult")).toBe(true);
    expect(spot?.verifications.length).toBe(1);
    expect(spot?.verifications[0].status).toBe("verified");
    expect(spot?.place?.slug).toBe("hyderabad");
  });

  it("searches spots by name/category", async () => {
    const repository = makePlaceRepository(db);
    const forts = await repository.searchPlaces("fort");
    expect(forts.find((s) => s.slug === "golconda-fort")).toBeDefined();
    const museums = await repository.searchPlaces("museum");
    expect(museums.find((s) => s.slug === "salar-jung-museum")).toBeDefined();
    const empty = await repository.searchPlaces("zzzznothing");
    expect(empty).toEqual([]);
  });

  it("walks the place hierarchy", async () => {
    const repository = makePlaceRepository(db);
    const hierarchy = await repository.getHierarchy("hyderabad");
    expect(hierarchy?.country?.slug).toBe("india");
    expect(hierarchy?.state?.slug).toBe("telangana");
    expect(hierarchy?.city?.slug).toBe("hyderabad");
    expect(hierarchy?.village).toBeUndefined();
  });

  it("returns no nearby spots when nothing has coordinates yet", async () => {
    const repository = makePlaceRepository(db);
    const nearby = await repository.getNearby(17.385, 78.4867, { radiusKm: 10, limit: 20 });
    expect(nearby).toEqual([]);
  });

  it("computes haversine distances", () => {
    // Delhi -> Mumbai is roughly 1,167 km.
    const km = haversineKm(28.6139, 77.209, 19.076, 72.8777);
    expect(km).toBeGreaterThan(1100);
    expect(km).toBeLessThan(1250);
  });
});

afterAll(async () => {
  await closeDb();
});
