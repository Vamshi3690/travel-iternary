import { afterAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { closeDb, initDb, schema } from "@/server/db";
import {
  computeH3Disk,
  computeH3Index,
  findSpotsInH3Disk,
  insertSpotWithH3,
} from "@/server/services/h3.service";

describe("Uber H3 spatial indexing service", () => {
  it("computes resolution-9 cell and 19-cell k=2 disk", () => {
    const cell = computeH3Index(17.3616, 78.4747, 9);
    expect(cell.length).toBeLessThanOrEqual(15);
    expect(cell).toMatch(/^[0-9a-f]+$/);

    const disk = computeH3Disk(17.3616, 78.4747, 2);
    expect(disk.centerCell).toBe(cell);
    expect(disk.cells.length).toBe(19);
    expect(disk.cells).toContain(cell);
  });

  it("inserts with h3_index and queries nearby spots via WHERE h3_index IN (...)", async () => {
    const db = await initDb();

    const { spot: near, h3Index: nearIndex } = await insertSpotWithH3(db, {
      placeId: "hyderabad",
      name: "H3 Charminar Chai Point",
      category: "Cafe",
      description: "Close to Charminar.",
      lat: 17.362,
      lng: 78.475,
    });

    const { spot: far } = await insertSpotWithH3(db, {
      placeId: "hyderabad",
      name: "H3 Distant Hilltop",
      category: "Viewpoint",
      description: "Far away in another disk.",
      lat: 17.55,
      lng: 78.75,
    });

    expect(near.h3Index).toBe(nearIndex);

    const result = await findSpotsInH3Disk(db, { lat: 17.3616, lng: 78.4747, k: 2 });
    expect(result.cells.length).toBe(19);
    expect(result.spots.some((s) => s.id === near.id)).toBe(true);
    expect(result.spots.some((s) => s.id === far.id)).toBe(false);

    await db.delete(schema.spots).where(eq(schema.spots.id, near.id));
    await db.delete(schema.spots).where(eq(schema.spots.id, far.id));
  });
});

afterAll(async () => {
  await closeDb();
});
