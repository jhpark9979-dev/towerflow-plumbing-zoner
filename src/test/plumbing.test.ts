import { describe, it, expect } from "vitest";
import { compute, resolveZoneFloors, unitLoads, DEFAULT_FIXTURES, lpm } from "../lib/plumbing";

const base = { totalFloors: 29, startFloor: 4, floorHeight: 2.9, unitsPerFloor: 11, fu: 10, dfu: 12, soilDfu: 6, maxPressure: 0.45, maxVelocity: 1.8, drain: "single" as const };

describe("plumbing", () => {
  it("default fixture loads", () => {
    expect(unitLoads(DEFAULT_FIXTURES["59"])).toMatchObject({ fu: 10, dfu: 12, soilDfu: 6, wasteDfu: 6 });
    expect(unitLoads(DEFAULT_FIXTURES["84"])).toMatchObject({ fu: 12, dfu: 15, soilDfu: 6, wasteDfu: 9 });
  });
  it("hunter approx", () => { expect(lpm(110)).toBe(171); expect(lpm(1430)).toBe(683); });
  it("default zoning and sizes", () => {
    const r = compute(base);
    expect(r.typical).toBe(26);
    expect(r.unsplit).toBeCloseTo(0.739, 2);
    expect(r.zones.map((z) => [z.top, z.bottom])).toEqual([[29, 17], [16, 4]]);
    expect(r.totalUnits).toBe(286);
    expect(r.maxSupply).toBe(100);
    expect(r.maxFlow).toBe(683);
    expect(r.totalDFU).toBe(3432);
    expect(r.maxDrain).toBe(125);
    expect(r.totalSoil).toBe(1716);
    expect(r.totalWaste).toBe(1716);
    expect(r.rows.find((x) => x.floor === 16)?.cumFU).toBe(110);
  });
  it("manual zoning by floor counts", () => {
    const r = compute({ ...base, zoneFloors: [10, 8, 8] });
    expect(r.zones.map((z) => [z.top, z.bottom])).toEqual([[29, 20], [19, 12], [11, 4]]);
    expect(r.zones.map((z) => z.name)).toEqual(["고층부 존", "중층부 존", "저층부 존"]);
  });
  it("manual zoning: last zone absorbs height change, invalid falls back to auto", () => {
    expect(resolveZoneFloors(26, 2, [10, 10])).toEqual([10, 16]);
    expect(resolveZoneFloors(26, 2, [30, 5])).toEqual([13, 13]);
  });
});
