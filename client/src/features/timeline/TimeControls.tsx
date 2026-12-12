import { formatDate } from "../../components/format";
import { primaryButton, secondaryButton } from "../../components/ui";
import type { World } from "../../types";

export default function TimeControls({ world, busy, onAdvance }: { world: World; busy: boolean; onAdvance: (months: 1 | 12) => void }) {
  const left = world.max_months - world.date.step;
  return (
    <div className="flex w-64 shrink-0 flex-col justify-center gap-2 border-r border-stone-200 p-4">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">Time</div>
        <div className="text-lg font-semibold">{formatDate(world.date)}</div>
        <div className="text-xs text-stone-500">Month {world.date.step} of {world.max_months} · {left} remaining</div>
      </div>
      <div className="flex gap-2">
        <button className={primaryButton} disabled={busy || left < 1} onClick={() => onAdvance(1)}>{busy ? "Working…" : "+1 month"}</button>
        <button className={secondaryButton} disabled={busy || left < 12} onClick={() => onAdvance(12)}>+12 months</button>
      </div>
      {left === 0 && <p className="text-xs text-stone-500">Time horizon of this version reached.</p>}
    </div>
  );
}
