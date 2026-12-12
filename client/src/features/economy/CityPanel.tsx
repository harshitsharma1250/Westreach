import { formatInt, formatMoney, formatPct } from "../../components/format";
import { Section } from "../../components/ui";
import type { CityView, Sector, World } from "../../types";
import { STAGE_NAME } from "../world-map/settlements";

const LABEL: Record<Sector, string> = { infrastructure: "Infrastructure", education: "Education", healthcare: "Healthcare", industry: "Industry" };

export default function CityPanel({ city, world }: { city: CityView; world: World }) {
  const u = world.money_unit;
  const rows: [string, string][] = [
    ["Population", formatInt(city.population)],
    ["Output / month", formatMoney(city.output, u)],
    ["Unemployment", formatPct(city.unemployment)],
    ["Inflation (annualised)", formatPct(city.inflation_annualised)],
    ["Price index", city.price_index.toFixed(1)],
    ["Invested so far", formatMoney(city.invested_total, u)],
    ["Funds still taking effect", formatMoney(city.pending_effect, u)],
  ];
  return (
    <>
      <div className="border-b border-stone-200 px-4 py-3">
        <div className="flex items-baseline justify-between">
          <h1 className="text-lg font-semibold text-stone-900">{city.name}</h1>
          <span className="rounded bg-stone-200 px-2 py-0.5 text-xs font-medium text-stone-700">{STAGE_NAME[city.stage]}</span>
        </div>
        <div className="text-xs text-stone-500">Development index {city.development.toFixed(1)} / 100</div>
      </div>
      <Section title="Indicators">
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="contents"><dt className="text-stone-500">{k}</dt><dd className="text-right font-medium tabular-nums">{v}</dd></div>
          ))}
        </dl>
        <p className="mt-2 text-[11px] text-stone-400">Simplified model indicators, not real-world estimates.</p>
      </Section>
      <Section title="Sector development">
        <div className="space-y-2">
          {world.sectors.map((s) => (
            <div key={s}>
              <div className="flex justify-between text-xs"><span>{LABEL[s]}</span><span className="tabular-nums text-stone-600">{city.sectors[s].toFixed(1)}</span></div>
              <div className="mt-0.5 h-2 rounded bg-stone-200"><div className="h-2 rounded bg-moss-700" style={{ width: `${city.sectors[s]}%` }} /></div>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
