import { formatMoneyFull, monthName } from "../../components/format";
import { Section } from "../../components/ui";
import type { Investment, World } from "../../types";

export default function InvestmentList({ investments, world }: { investments: Investment[]; world: World }) {
  return (
    <Section title="Investment history">
      {investments.length === 0 ? (
        <p className="text-sm text-stone-500">No investments in this city yet.</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {investments.slice(0, 8).map((i) => (
            <li key={i.id} className="flex justify-between gap-2">
              <span className="capitalize">{i.sector} <span className="text-xs text-stone-400">Y{i.year} {monthName(i.month)}</span></span>
              <span className="text-right tabular-nums">
                {formatMoneyFull(i.amount, world.money_unit)}
                <span className="block text-[11px] text-stone-400">{i.months_left === 0 ? "fully applied" : `${12 - i.months_left}/12 months applied`}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
