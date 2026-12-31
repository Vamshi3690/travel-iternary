import { afterAll, describe, expect, it } from "vitest";
import { closeDb, initDb } from "@/server/db";
import {
  getCountryBySlug,
  listCities,
  listFeaturedCountries,
  listTrendingTemplates,
  searchGlobalDiscovery,
} from "@/server/db/repositories/discovery-repository";

describe("FEAT-010 global discovery repository", () => {
  it("seeds featured countries and global cities with Hyderabad curated", async () => {
    const db = await initDb();

    const countries = await listFeaturedCountries(db);
    expect(countries.length).toBeGreaterThanOrEqual(6);
    expect(countries.some((c) => c.slug === "india" && c.activeCityCount >= 2)).toBe(true);

    const india = await getCountryBySlug(db, "india");
    expect(india?.name).toBe("India");

    const cities = await listCities(db);
    expect(cities[0]?.slug).toBe("hyderabad");
    expect(cities[0]?.isCurated).toBe(true);
    expect(cities[0]?.placesCount).toBe(53);
  });

  it("filters cities by vibe and country and returns templates", async () => {
    const db = await initDb();

    const coastal = await listCities(db, { vibe: "Coastal Escapes" });
    expect(coastal.some((c) => c.slug === "amalfi")).toBe(true);

    const japan = await listCities(db, { countrySlug: "japan" });
    expect(japan.map((c) => c.slug).sort()).toEqual(["kyoto", "tokyo"]);

    const search = await searchGlobalDiscovery(db, "kyoto");
    expect(search.cities.some((c) => c.slug === "kyoto")).toBe(true);

    const miss = await searchGlobalDiscovery(db, "zzznonexistentcity");
    expect(miss.cities).toEqual([]);
    expect(miss.countries).toEqual([]);

    const templates = await listTrendingTemplates(db, 3);
    expect(templates.length).toBe(3);
    expect(templates[0]?.tripSnapshot.stops.length).toBeGreaterThan(0);
  });
});

afterAll(async () => {
  await closeDb();
});
