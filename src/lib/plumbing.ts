export type UnitType = "59" | "84";
export type DrainSystem = "single" | "dual";
export type Material = "STS304" | "Copper" | "PB";

export const FIXTURES = [
  { key: "wc", name: "양변기", fu: 3, dfu: 3 },
  { key: "lav", name: "세면기", fu: 0.5, dfu: 1 },
  { key: "tub", name: "욕조", fu: 2, dfu: 3 },
  { key: "shower", name: "샤워부스", fu: 2, dfu: 1 },
  { key: "sink", name: "주방싱크", fu: 1, dfu: 2 },
  { key: "washer", name: "세탁기", fu: 0, dfu: 1 },
] as const;
export type FixtureKey = (typeof FIXTURES)[number]["key"];
export type FixtureCounts = Record<FixtureKey, number>;


export const DEFAULT_FIXTURES: Record<UnitType, FixtureCounts> = {
  "59": { wc: 2, lav: 2, tub: 0, shower: 1, sink: 1, washer: 1 },
  "84": { wc: 2, lav: 2, tub: 1, shower: 1, sink: 1, washer: 1 },
};

export function unitLoads(c: FixtureCounts) {
  let fu = 0, dfu = 0;
  for (const f of FIXTURES) { fu += f.fu * c[f.key]; dfu += f.dfu * c[f.key]; }
  // 오수 = 양변기(대변기) 계통, 배수(잡배수) = 그 외 기구
  const soilDfu = FIXTURES.filter((f) => f.key === "wc").reduce((a, f) => a + f.dfu * c[f.key], 0);
  return { fu, dfu, soilDfu, wasteDfu: dfu - soilDfu };
}

export const KS_SIZES = [15, 20, 25, 32, 40, 50, 65, 80, 100, 125, 150];
const DRAIN_LIMITS: Record<DrainSystem, [number, number][]> = {
  single: [[75, 300], [100, 1500], [125, 3600]],
  dual: [[75, 500], [100, 2000], [125, 4800]],
};

export const PRESSURE_PER_M = 0.0098;
export const lpm = (fu: number) => (fu <= 0 ? 0 : Math.round(13.5 * Math.pow(fu, 0.54)));
export function supplySize(q: number, v: number) {
  const d = Math.sqrt((4 * (q / 60000)) / (Math.PI * v)) * 1000;
  return KS_SIZES.find((s) => s >= d) ?? 150;
}
export function drainSize(dfu: number, sys: DrainSystem) {
  for (const [s, max] of DRAIN_LIMITS[sys]) if (dfu <= max) return s;
  return 150;
}

export interface Inputs {
  totalFloors: number; startFloor: number; floorHeight: number; unitsPerFloor: number;
  fu: number; dfu: number; soilDfu: number; zoneFloors?: number[]; maxPressure: number; maxVelocity: number; drain: DrainSystem;
}
export interface Zone { idx: number; name: string; top: number; bottom: number; floors: number; maxPressure: number; maxSize: number; maxFlow: number }
export interface FloorRow { floor: number; zone: number; zoneName: string; pressure: number; cumFU: number; flow: number; supply: number; cumDFU: number; drain: number; cumSoil: number; soilSize: number; cumWaste: number; wasteSize: number; isZoneBottom: boolean }

export function zoneNames(n: number) {
  if (n === 1) return ["단일 존"];
  if (n === 2) return ["고층부 존", "저층부 존"];
  return Array.from({ length: n }, (_, i) => i === 0 ? "고층부 존" : i === n - 1 ? "저층부 존" : n === 3 ? "중층부 존" : `중층부 ${i}존`);
}

export function autoZoneFloors(typical: number, count: number) {
  if (!count) return [];
  const base = Math.floor(typical / count), extra = typical % count;
  return Array.from({ length: count }, (_, z) => base + (z < extra ? 1 : 0));
}

/** Manual counts (top→bottom) are used when valid; the last zone absorbs any change in building height. */
export function resolveZoneFloors(typical: number, autoCount: number, manual?: number[]) {
  if (!manual || manual.length === 0 || typical === 0) return autoZoneFloors(typical, autoCount);
  const out = manual.map((n) => Math.max(1, Math.round(n)));
  const diff = typical - out.reduce((a, b) => a + b, 0);
  out[out.length - 1] = (out[out.length - 1] ?? 0) + diff;
  if ((out[out.length - 1] ?? 0) < 1 || out.length > typical) return autoZoneFloors(typical, autoCount);
  return out;
}

export function compute(i: Inputs) {
  const typical = Math.max(0, i.totalFloors - i.startFloor + 1);
  const perFloor = i.floorHeight * PRESSURE_PER_M;
  const unsplit = typical * perFloor;
  const perZoneMax = Math.max(1, Math.floor(i.maxPressure / perFloor));
  const autoCount = typical === 0 ? 0 : Math.ceil(typical / perZoneMax);
  const counts = resolveZoneFloors(typical, autoCount, i.zoneFloors);
  const zoneCount = counts.length;
  const names = zoneNames(zoneCount);
  const zones: Zone[] = [];
  const rows: FloorRow[] = [];
  let top = i.totalFloors, cumDFU = 0, cumSoil = 0;
  for (let z = 0; z < zoneCount; z++) {
    const n = counts[z] ?? 0;
    const bottom = top - n + 1;
    let cumFU = 0;
    for (let f = top; f >= bottom; f--) {
      cumFU += i.fu * i.unitsPerFloor;
      cumDFU += i.dfu * i.unitsPerFloor;
      cumSoil += i.soilDfu * i.unitsPerFloor;
      const cumWaste = cumDFU - cumSoil;
      const flow = lpm(cumFU);
      rows.push({ floor: f, zone: z, zoneName: names[z] ?? "", pressure: (top - f + 1) * perFloor, cumFU, flow,
        supply: flow ? supplySize(flow, i.maxVelocity) : 15, cumDFU, drain: drainSize(cumDFU, i.drain), cumSoil, soilSize: drainSize(cumSoil, "dual"), cumWaste, wasteSize: drainSize(cumWaste, "dual"), isZoneBottom: f === bottom });
    }
    const last = rows[rows.length - 1]!;
    zones.push({ idx: z, name: names[z] ?? "", top, bottom, floors: n, maxPressure: n * perFloor, maxSize: last.supply, maxFlow: last.flow });
    top = bottom - 1;
  }
  const maxZone = zones.reduce<Zone | undefined>((a, b) => (!a || b.maxFlow > a.maxFlow ? b : a), undefined);
  return { typical, perFloor, unsplit, perZoneMax, autoCount, zoneCount, zones, rows, totalUnits: typical * i.unitsPerFloor,
    totalDFU: cumDFU, maxSupply: maxZone?.maxSize ?? 0, maxFlow: maxZone?.maxFlow ?? 0, maxDrain: rows[rows.length - 1]?.drain ?? 0,
    totalSoil: cumSoil, totalWaste: cumDFU - cumSoil, maxSoil: rows[rows.length - 1]?.soilSize ?? 0, maxWaste: rows[rows.length - 1]?.wasteSize ?? 0 };
}

export function toCSV(rows: FloorRow[]) {
  const h = ["층", "급수 조닝", "존 내 수두압(MPa)", "누적 급수부하(FU)", "설계유량(LPM)", "급수 입상관경(A)"];
  const lines = rows.map((r) => [`${r.floor}F`, r.zoneName, r.pressure.toFixed(3), r.cumFU, r.flow, r.supply].join(","));
  return "\uFEFF" + [h.join(","), ...lines].join("\r\n");
}
