import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

type UnitDef = { id: string; label: string; fixtures: FixtureCounts; builtIn?: boolean };
const BUILTIN_TYPES: UnitDef[] = [
  { id: "59", label: "59㎡ 타입", fixtures: DEFAULT_FIXTURES["59"], builtIn: true },
  { id: "84", label: "84㎡ 타입", fixtures: DEFAULT_FIXTURES["84"], builtIn: true },
];
import { X, Building2, Droplets, Gauge, Download, RotateCcw, Minus, Plus, Layers, AlertTriangle, CheckCircle2, Waves, Ruler } from "lucide-react";
import { autoZoneFloors, compute, unitLoads, toCSV, DEFAULT_FIXTURES, FIXTURES, type DrainSystem, type Material, type FixtureCounts } from "../lib/plumbing";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "고층 공동주택 급수 조닝·배관 구경 산정 대시보드 | KDS 31 30" },
      { name: "description", content: "KDS 31 30 기준 급수 조닝 자동 분할과 급수·배수 입상관경 실시간 산정" },
      { property: "og:title", content: "급수 조닝 및 오·배수 배관 구경 산정 대시보드" },
      { property: "og:description", content: "KDS 31 30 기준 급수 조닝 자동 분할과 급수·배수 입상관경 실시간 산정" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const DEFAULTS = { totalFloors: 29, startFloor: 4, floorHeight: 2.9, unitsPerFloor: 11, unitType: "59", types: BUILTIN_TYPES,
  fixtures: DEFAULT_FIXTURES["59"], maxPressure: 0.45, maxVelocity: 1.8, material: "STS304" as Material, drain: "dual" as DrainSystem, zoneMode: "auto" as "auto" | "manual", zoneFloors: [] as number[] };
const MATERIALS: { v: Material; l: string }[] = [{ v: "STS304", l: "스테인리스관(STS304)" }, { v: "Copper", l: "동관" }, { v: "PB", l: "PB관" }];
const ZONE_COLORS = ["var(--zone-1)", "var(--zone-2)", "var(--zone-3)", "var(--zone-4)", "var(--zone-5)"];
const zc = (i: number) => ZONE_COLORS[i % ZONE_COLORS.length]!;

function NumField({ label, value, onChange, step = 1, min = 1, unit }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; unit?: string }) {
  return (
    <label className="block">
      <span className="text-xs text-sidebar-foreground/70">{label}{unit && ` (${unit})`}</span>
      <input type="number" value={value} step={step} min={min}
        onChange={(e) => { const n = parseFloat(e.target.value); if (!Number.isNaN(n)) onChange(Math.max(min, n)); }}
        className="mt-1 w-full rounded-md border border-sidebar-border bg-sidebar-accent px-3 py-1.5 text-sm text-sidebar-foreground outline-hidden focus:border-sidebar-primary" />
    </label>
  );
}
function Section({ icon: Icon, title, children }: { icon: typeof Building2; title: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-sidebar-border px-5 py-4">
      <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sidebar-primary"><Icon className="h-4 w-4" />{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
function Seg<T extends string>({ value, options, onChange }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-1 rounded-md bg-sidebar-accent p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      {options.map((o) => (
        <button key={o.v} type="button" onClick={() => onChange(o.v)}
          className={`rounded px-2 py-1.5 text-xs font-medium transition-colors ${value === o.v ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground/70 hover:text-sidebar-foreground"}`}>{o.l}</button>
      ))}
    </div>
  );
}

function Index() {
  const [s, setS] = useState(DEFAULTS);
  const set = <K extends keyof typeof DEFAULTS>(k: K, v: (typeof DEFAULTS)[K]) => setS((p) => ({ ...p, [k]: v }));
  const loads = unitLoads(s.fixtures);
  const r = useMemo(() => compute({ ...s, fu: loads.fu, dfu: loads.dfu, soilDfu: loads.soilDfu, ...(s.zoneMode === "manual" ? { zoneFloors: s.zoneFloors } : {}) }), [s, loads.fu, loads.dfu, loads.soilDfu]);
  const visibleFixtures = FIXTURES;
  const [newType, setNewType] = useState("");
  const counts = r.zones.map((z) => z.floors);
  const setCounts = (c: number[]) => setS((p) => ({ ...p, zoneMode: "manual", zoneFloors: c }));
  // Moving a boundary trades one floor with the neighbouring zone below (the last zone trades with the one above).
  const shift = (i: number, d: number) => {
    const c = [...counts]; const j = i === c.length - 1 ? i - 1 : i + 1;
    if (j < 0 || (c[i] ?? 0) + d < 1 || (c[j] ?? 0) - d < 1) return;
    c[i] = (c[i] ?? 0) + d; c[j] = (c[j] ?? 0) - d; setCounts(c);
  };
  const addZone = () => { if (counts.length < r.typical) setCounts(autoZoneFloors(r.typical, counts.length + 1)); };
  const removeZone = () => { if (counts.length > 1) { const c = counts.slice(0, -1); c[c.length - 1] = (c[c.length - 1] ?? 0) + (counts[counts.length - 1] ?? 0); setCounts(c); } };
  const setFixture = (key: keyof FixtureCounts, n: number) => setS((p) => {
    const fixtures = { ...p.fixtures, [key]: Math.max(0, n) };
    return { ...p, fixtures, types: p.types.map((t) => (t.id === p.unitType && !t.builtIn ? { ...t, fixtures } : t)) };
  });
  const addType = () => {
    const raw = newType.trim(); if (!raw) return;
    const label = /^\d+(\.\d+)?$/.test(raw) ? `${raw}㎡ 타입` : raw;
    const id = `c${Date.now()}`;
    setS((p) => ({ ...p, unitType: id, types: [...p.types, { id, label, fixtures: p.fixtures }] }));
    setNewType("");
  };
  const removeType = (id: string) => setS((p) => {
    const types = p.types.filter((t) => t.id !== id);
    if (p.unitType !== id) return { ...p, types };
    const first = types[0]!;
    return { ...p, types, unitType: first.id, fixtures: first.fixtures };
  });

  const downloadCSV = () => {
    const blob = new Blob([toCSV(r.rows)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `층별_급배수_산출표_${s.totalFloors}F.csv`; a.click(); URL.revokeObjectURL(a.href);
  };

  const sizeChain = r.zones.map((z) => `${z.maxSize}A`).join(" / ");
  const maxP = Math.max(r.unsplit, s.maxPressure, 0.01) * 1.1;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex h-14 items-center justify-between bg-sidebar px-5 text-sidebar-foreground">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded bg-sidebar-primary"><Droplets className="h-4 w-4 text-sidebar-primary-foreground" /></div>
          <div className="min-w-0"><h1 className="truncate text-sm font-semibold">고층 공동주택 급수 조닝 및 오·배수 배관 구경 자동 산정</h1>
            <p className="text-[11px] text-sidebar-foreground/60">KDS 31 30 건축기계설비 설계기준 · 실시간 연산</p></div>
        </div>
        <span className="hidden rounded border border-sidebar-border px-2 py-1 font-mono text-[11px] text-sidebar-foreground/70 sm:block">{MATERIALS.find((m) => m.v === s.material)?.l}</span>
      </header>
      <div className="flex flex-col lg:flex-row">
        <aside className="w-full shrink-0 bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:h-[calc(100vh-3.5rem)] lg:w-80 lg:overflow-y-auto">
          <Section icon={Building2} title="건물 규모 설정">
            <div className="grid grid-cols-2 gap-3">
              <NumField label="총 지상 층수" value={s.totalFloors} onChange={(v) => set("totalFloors", Math.round(v))} />
              <NumField label="기준층 시작 층" value={s.startFloor} onChange={(v) => set("startFloor", Math.round(v))} />
              <NumField label="평균 층고" unit="m" value={s.floorHeight} step={0.1} min={2} onChange={(v) => set("floorHeight", v)} />
              <NumField label="기준층당 세대수" value={s.unitsPerFloor} onChange={(v) => set("unitsPerFloor", Math.round(v))} />
            </div>
          </Section>
          <Section icon={Layers} title="세대 평형 및 위생기구">
            <div className="grid grid-cols-2 gap-1 rounded-md bg-sidebar-accent p-1">
              {s.types.map((t) => (
                <div key={t.id} className={`flex items-center rounded ${s.unitType === t.id ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground/70 hover:text-sidebar-foreground"}`}>
                  <button type="button" onClick={() => setS((p) => ({ ...p, unitType: t.id, fixtures: t.fixtures }))} className="min-w-0 flex-1 truncate px-2 py-1.5 text-xs font-medium">{t.label}</button>
                  {!t.builtIn && <button type="button" aria-label={`${t.label} 삭제`} onClick={() => removeType(t.id)} className="shrink-0 pr-1.5 opacity-70 hover:opacity-100"><X className="h-3 w-3" /></button>}
                </div>
              ))}
            </div>
            <div className="flex gap-1">
              <input value={newType} onChange={(e) => setNewType(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addType(); }}
                placeholder="새 타입 (예: 74 또는 114㎡ A형)" aria-label="새 평형 타입 이름"
                className="min-w-0 flex-1 rounded-md border border-sidebar-border bg-sidebar-accent px-2 py-1.5 text-xs text-sidebar-foreground outline-hidden placeholder:text-sidebar-foreground/40 focus:border-sidebar-primary" />
              <button type="button" onClick={addType} className="flex shrink-0 items-center gap-1 rounded-md bg-sidebar-primary px-2 text-xs font-medium text-sidebar-primary-foreground"><Plus className="h-3 w-3" />타입 추가</button>
            </div>
            <p className="text-[10px] text-sidebar-foreground/50">새 타입은 현재 위생기구 구성으로 시작하며, 아래에서 수량을 조정하면 해당 타입에 저장돼요.</p>
            <div className="space-y-1.5">
              {visibleFixtures.map((f) => (
                <div key={f.key} className="flex items-center justify-between text-sm">
                  <span className="text-sidebar-foreground/80">{f.name} <span className="font-mono text-[10px] text-sidebar-foreground/50">{f.fu}FU·{f.dfu}DFU</span></span>
                  <div className="flex items-center gap-1">
                    <button type="button" aria-label={`${f.name} 감소`} className="grid h-6 w-6 place-items-center rounded bg-sidebar-accent hover:bg-sidebar-border"
                      onClick={() => setFixture(f.key, s.fixtures[f.key] - 1)}><Minus className="h-3 w-3" /></button>
                    <span className="w-6 text-center font-mono">{s.fixtures[f.key]}</span>
                    <button type="button" aria-label={`${f.name} 증가`} className="grid h-6 w-6 place-items-center rounded bg-sidebar-accent hover:bg-sidebar-border"
                      onClick={() => setFixture(f.key, s.fixtures[f.key] + 1)}><Plus className="h-3 w-3" /></button>
                  </div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-md bg-sidebar-accent p-2 text-center">
              <div><div className="text-[10px] text-sidebar-foreground/60">세대 급수</div><div className="font-mono text-base font-semibold text-sidebar-primary">{loads.fu} FU</div></div>
              <div><div className="text-[10px] text-sidebar-foreground/60">세대 배수</div><div className="font-mono text-base font-semibold text-sidebar-primary">{loads.dfu} DFU</div></div>
            </div>
          </Section>
          <Section icon={Layers} title="급수 조닝 설정">
            <Seg value={s.zoneMode} options={[{ v: "auto", l: "자동 분할" }, { v: "manual", l: "직접 설정" }]}
              onChange={(v) => setS((p) => ({ ...p, zoneMode: v, zoneFloors: v === "manual" ? counts : [] }))} />
            {s.zoneMode === "auto" ? (
              <p className="text-[11px] text-sidebar-foreground/60">허용 수압 기준 자동 분할: 존당 최대 {r.perZoneMax}개 층 · {r.autoCount}개 존</p>
            ) : (<>
              <div className="space-y-1.5">
                {r.zones.map((z, i) => {
                  const over = z.maxPressure > s.maxPressure;
                  return (
                    <div key={z.idx} className="flex items-center justify-between rounded bg-sidebar-accent px-2 py-1.5 text-xs">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-medium"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: zc(i) }} />{z.name}</div>
                        <div className={`font-mono text-[10px] ${over ? "text-destructive" : "text-sidebar-foreground/60"}`}>{z.bottom}~{z.top}F · {z.maxPressure.toFixed(3)} MPa{over ? " 초과" : ""}</div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button type="button" aria-label={`${z.name} 층수 감소`} onClick={() => shift(i, -1)} className="grid h-6 w-6 place-items-center rounded bg-sidebar hover:bg-sidebar-border"><Minus className="h-3 w-3" /></button>
                        <span className="w-8 text-center font-mono">{z.floors}층</span>
                        <button type="button" aria-label={`${z.name} 층수 증가`} onClick={() => shift(i, 1)} className="grid h-6 w-6 place-items-center rounded bg-sidebar hover:bg-sidebar-border"><Plus className="h-3 w-3" /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-3 gap-1 text-xs">
                <button type="button" onClick={addZone} className="rounded-md border border-sidebar-border py-1.5 hover:bg-sidebar-accent">존 추가</button>
                <button type="button" onClick={removeZone} className="rounded-md border border-sidebar-border py-1.5 hover:bg-sidebar-accent">존 삭제</button>
                <button type="button" onClick={() => setCounts(autoZoneFloors(r.typical, r.autoCount))} className="rounded-md border border-sidebar-border py-1.5 hover:bg-sidebar-accent">자동값으로</button>
              </div>
              <p className="text-[10px] text-sidebar-foreground/50">± 버튼은 아래 존과의 경계를 한 층씩 옮겨요 (최하단 존은 위 존과).</p>
            </>)}
          </Section>
          <Section icon={Gauge} title="수압·유속 및 배관 계통">
            <label className="block">
              <div className="flex justify-between text-xs"><span className="text-sidebar-foreground/70">급수 조닝 허용 최대 수압</span><span className="font-mono text-sidebar-primary">{s.maxPressure.toFixed(2)} MPa</span></div>
              <input type="range" min={0.3} max={0.6} step={0.01} value={s.maxPressure} onChange={(e) => set("maxPressure", parseFloat(e.target.value))} className="mt-2 w-full accent-sidebar-primary" />
            </label>
            <label className="block">
              <div className="flex justify-between text-xs"><span className="text-sidebar-foreground/70">급수관 허용 최대 유속</span><span className="font-mono text-sidebar-primary">{s.maxVelocity.toFixed(1)} m/s</span></div>
              <input type="range" min={1.2} max={2.5} step={0.1} value={s.maxVelocity} onChange={(e) => set("maxVelocity", parseFloat(e.target.value))} className="mt-2 w-full accent-sidebar-primary" />
            </label>
            <label className="block"><span className="text-xs text-sidebar-foreground/70">급수 배관 재질</span>
              <select value={s.material} onChange={(e) => set("material", e.target.value as Material)} className="mt-1 w-full rounded-md border border-sidebar-border bg-sidebar-accent px-3 py-1.5 text-sm text-sidebar-foreground">
                {MATERIALS.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}
              </select></label>
          </Section>
          <div className="p-5">
            <button type="button" onClick={() => setS(DEFAULTS)} className="flex w-full items-center justify-center gap-2 rounded-md border border-sidebar-border py-2 text-sm hover:bg-sidebar-accent"><RotateCcw className="h-4 w-4" />기본값 초기화</button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 space-y-5 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi icon={Building2} label="총 적용 세대수" value={`${r.totalUnits.toLocaleString()} 세대`} sub={`기준층 ${r.typical}개 층 × ${s.unitsPerFloor}세대`} />
            <Kpi icon={Layers} label="급수 조닝 분할 결과" value={`${r.zoneCount}개 존 분할`} sub={r.zones.map((z) => `${z.name.replace(" 존", "")} ${z.bottom}~${z.top}F`).join(", ")} />
            <Kpi icon={Droplets} label="최대 급수 입상관경" value={`${r.maxSupply}A`} sub={`최대 유량 ${r.maxFlow.toLocaleString()} LPM`} accent />
            {s.drain === "dual"
              ? <Kpi icon={Waves} label="최대 오수 / 배수 입상관경" value={`${r.maxSoil}A / ${r.maxWaste}A`} sub={`오수 ${r.totalSoil.toLocaleString()} · 배수 ${r.totalWaste.toLocaleString()} DFU`} accent />
              : <Kpi icon={Waves} label="최대 배수 입상관경" value={`${r.maxDrain}A`} sub={`총 배수부하 ${r.totalDFU.toLocaleString()} DFU`} accent />}
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <Card title="수직 급수 조닝 계통도" sub={`구간별 최대 관경: ${sizeChain}`}>
              <div className="flex gap-4">
                <div className="min-w-0 flex-1">
                  {r.zones.map((z, zi) => {
                    const zrows = r.rows.filter((x) => x.zone === zi);
                    return (
                      <div key={z.idx}>
                        {zi > 0 && (
                          <div className="relative my-2 border-t-2 border-dashed border-destructive">
                            <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-destructive px-2 text-[10px] font-medium text-destructive-foreground">조닝 분리 경계 (감압/계통분리)</span>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <div className="flex-1">
                            {zrows.map((row) => (
                              <div key={row.floor} className="mb-px flex h-3 items-center justify-between rounded-[2px] px-1.5 text-[9px] font-mono" style={{ background: `color-mix(in oklab, ${zc(zi)} ${row.isZoneBottom ? 85 : 35}%, transparent)` }}>
                                <span className="text-foreground">{row.floor}F</span><span className="text-foreground/70">{row.supply}A</span>
                              </div>
                            ))}
                          </div>
                          <div className="flex w-24 shrink-0 flex-col justify-center rounded border-l-4 bg-muted px-2 py-1 text-[11px]" style={{ borderColor: zc(zi) }}>
                            <b>{z.name}</b><span className="text-muted-foreground">{z.bottom}~{z.top}F · {z.floors}개층</span>
                            <span className="font-mono">{z.maxPressure.toFixed(3)} MPa</span><span className="font-mono font-semibold" style={{ color: zc(zi) }}>→ {z.maxSize}A</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {s.startFloor > 1 && <div className="mt-2 rounded bg-secondary py-1.5 text-center text-[11px] text-muted-foreground">1~{s.startFloor - 1}F 로비/부대시설 (산정 제외) · 기계실 급수 펌프</div>}
                </div>
              </div>
            </Card>

            <Card title="조닝 분할 전·후 최대 수압 비교" sub={`1개 층당 정수두 ${r.perFloor.toFixed(4)} MPa · 존당 최대 ${r.perZoneMax}개 층`}>
              <div className="relative space-y-4 pt-6">
                <div className="absolute inset-y-0 border-l-2 border-dashed border-destructive" style={{ left: `calc(7.5rem + (100% - 13rem) * ${s.maxPressure / maxP})` }}>
                  <span className="absolute -top-0 left-1 whitespace-nowrap text-[10px] font-medium text-destructive">허용 한계 {s.maxPressure.toFixed(2)} MPa</span>
                </div>
                <Bar label="단일 계통 (미분할)" value={r.unsplit} max={maxP} color="var(--destructive)" ok={r.unsplit <= s.maxPressure} />
                {r.zones.map((z, i) => <Bar key={z.idx} label={`${z.name} (${z.bottom}~${z.top}F)`} value={z.maxPressure} max={maxP} color={zc(i)} ok={z.maxPressure <= s.maxPressure} />)}
              </div>
              <p className="mt-6 rounded bg-muted p-3 text-xs text-muted-foreground">
                미분할 시 최하층 정수두 <b className="text-foreground">{r.unsplit.toFixed(3)} MPa</b>{r.unsplit > s.maxPressure ? `로 허용치를 ${(r.unsplit - s.maxPressure).toFixed(3)} MPa 초과합니다. ` : "로 허용치 이내입니다. "}
                {r.zoneCount}개 존 분할 후 최대 {Math.max(0, ...r.zones.map((z) => z.maxPressure)).toFixed(3)} MPa로 관리됩니다.
              </p>
            </Card>
          </div>

          <Card title="층별 산출 데이터" sub={`최상층 → 기준층 최하층 · ${r.rows.length}개 층`}
            action={<button type="button" onClick={downloadCSV} className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"><Download className="h-3.5 w-3.5" />CSV 다운로드</button>}>
            <div className="max-h-[560px] overflow-auto rounded border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-secondary text-xs text-secondary-foreground">
                  <tr>{["층별", "급수 조닝 구분", "존 내 수두압(MPa)", "누적 급수 부하(FU)", "설계 유량(LPM)", "급수 입상관경(A)"].map((h) => <th key={h} className="whitespace-nowrap px-3 py-2 text-left font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody className="font-mono">
                  {r.rows.map((row) => (
                    <tr key={row.floor} className={`border-t ${row.isZoneBottom ? "bg-accent font-semibold" : ""}`}>
                      <td className="px-3 py-1.5">{row.floor}F</td>
                      <td className="px-3 py-1.5 font-sans"><span className="rounded-full px-2 py-0.5 text-[11px] font-medium text-primary-foreground" style={{ background: zc(row.zone) }}>{row.zoneName}</span></td>
                      <td className="px-3 py-1.5">{row.pressure.toFixed(3)}</td>
                      <td className="px-3 py-1.5">{row.cumFU.toLocaleString()}</td>
                      <td className="px-3 py-1.5">{row.flow.toLocaleString()}</td>
                      <td className="px-3 py-1.5 text-primary">{row.supply}A</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </main>
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, sub, accent }: { icon: typeof Building2; label: string; value: string; sub: string; accent?: boolean }) {
  return (
    <div className="rounded-lg border bg-card p-4 shadow-xs">
      <div className="flex items-center justify-between text-xs text-muted-foreground">{label}<Icon className={`h-4 w-4 ${accent ? "text-teal" : "text-primary"}`} /></div>
      <div className="mt-2 font-mono text-2xl font-bold">{value}</div>
      <div className="mt-1 truncate text-xs text-muted-foreground" title={sub}>{sub}</div>
    </div>
  );
}
function Card({ title, sub, action, children }: { title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-5 shadow-xs">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0"><h3 className="flex items-center gap-2 font-semibold"><Ruler className="h-4 w-4 text-teal" />{title}</h3>{sub && <p className="text-xs text-muted-foreground">{sub}</p>}</div>
        {action}
      </div>
      {children}
    </section>
  );
}
function Bar({ label, value, max, color, ok }: { label: string; value: number; max: number; color: string; ok: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-28 shrink-0 text-xs leading-tight">{label}</span>
      <div className="relative h-8 flex-1 rounded bg-muted">
        <div className="flex h-full items-center justify-end rounded pr-2 font-mono text-xs font-semibold text-primary-foreground transition-all duration-300" style={{ width: `${Math.min(100, (value / max) * 100)}%`, background: color }}>{value.toFixed(3)}</div>
      </div>
      <span className={`flex w-20 shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${ok ? "bg-teal/15 text-teal" : "bg-destructive/15 text-destructive"}`}>
        {ok ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}{ok ? "안전 충족" : "허용 초과"}</span>
    </div>
  );
}
