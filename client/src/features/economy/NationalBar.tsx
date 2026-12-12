import { formatDate, formatInt, formatMoney, formatPct } from "../../components/format";
import { Stat } from "../../components/ui";
import type { World } from "../../types";

export default function NationalBar({ world }: { world: World }) {
  const n = world.national, u = world.money_unit;
  return (
    <header className="flex items-center gap-2 border-b border-stone-300 bg-white px-4">
      <div className="mr-4 py-2">
        <div className="text-lg font-bold tracking-wide text-moss-800">EPOCH</div>
        <div className="text-[11px] text-stone-500">Economic strategy platform</div>
      </div>
      <div className="grid flex-1 grid-cols-3 divide-x divide-stone-200 lg:grid-cols-6">
        <Stat label="Date" value={formatDate(world.date)} />
        <Stat label="Treasury" value={formatMoney(world.treasury, u)} />
        <Stat label="Population" value={formatInt(n.population)} />
        <Stat label="Output / month" value={formatMoney(n.output, u)} hint="Sum of city output (simplified model indicator)" />
        <Stat label="Unemployment" value={formatPct(n.unemployment)} hint="Labour-force weighted" />
        <Stat label="Inflation (annualised)" value={formatPct(n.inflation_annualised)} hint="From the monthly change of the price index" />
      </div>
    </header>
  );
}
