import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatInt, formatMoney, monthName } from "../../components/format";
import type { CityView, History, World } from "../../types";

type Metric = "treasury" | "output" | "unemployment" | "population" | "inflation" | "development";
const METRICS: { key: Metric; label: string; national: boolean }[] = [
  { key: "treasury", label: "Treasury", national: true },
  { key: "output", label: "Output", national: false },
  { key: "unemployment", label: "Unemployment %", national: false },
  { key: "population", label: "Population", national: false },
  { key: "inflation", label: "Inflation (monthly %)", national: false },
  { key: "development", label: "Development", national: false },
];

export default function HistoryChart({ history, world, city }: { history: History; world: World; city: CityView | null }) {
  const [metric, setMetric] = useState<Metric>("output");
  const [scope, setScope] = useState<"national" | "city">("national");
  const cityScope = scope === "city" && city !== null;
  const available = METRICS.filter((m) => (cityScope ? m.key !== "treasury" : m.key !== "development"));
  const active = available.some((m) => m.key === metric) ? metric : available[0].key;

  const data = useMemo(() => history.snapshots.map((s) => {
    const src = cityScope ? s.cities[String(city!.id)] : s.national;
    const v = active === "treasury" ? s.treasury : (src as unknown as Record<string, number>)[active];
    return { step: s.step, label: `Y${s.year} ${monthName(s.month)}`, value: v };
  }), [history, active, cityScope, city]);

  const fmt = (v: number) =>
    active === "treasury" || active === "output" ? formatMoney(v, world.money_unit)
      : active === "population" ? formatInt(v) : v.toFixed(2);

  return (
    <div className="flex min-w-0 flex-1 flex-col p-3">
      <div className="mb-1 flex flex-wrap items-center gap-1.5 text-xs">
        {available.map((m) => (
          <button key={m.key} onClick={() => setMetric(m.key)}
            className={`rounded px-2 py-1 ${active === m.key ? "bg-moss-700 text-white" : "bg-stone-200 text-stone-700 hover:bg-stone-300"}`}>{m.label}</button>
        ))}
        <span className="ml-auto flex overflow-hidden rounded border border-stone-300">
          <button onClick={() => setScope("national")} className={`px-2 py-1 ${!cityScope ? "bg-stone-700 text-white" : "bg-white"}`}>National</button>
          <button onClick={() => setScope("city")} disabled={!city} className={`px-2 py-1 disabled:opacity-40 ${cityScope ? "bg-stone-700 text-white" : "bg-white"}`}>{city ? city.name : "City"}</button>
        </span>
      </div>
      <div className="min-h-0 flex-1">
        {data.length < 2 ? (
          <div className="flex h-full items-center justify-center text-sm text-stone-500">Advance time to build a history.</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
              <XAxis dataKey="step" tick={{ fontSize: 11 }} tickFormatter={(s) => `M${s}`} />
              <YAxis tick={{ fontSize: 11 }} width={64} tickFormatter={(v) => fmt(Number(v))} domain={["auto", "auto"]} />
              <Tooltip formatter={(v) => fmt(Number(v))} labelFormatter={(_, p) => p?.[0]?.payload?.label ?? ""} />
              <Line type="monotone" dataKey="value" stroke="#3f5d3a" strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
