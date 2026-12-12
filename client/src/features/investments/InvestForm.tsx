import { useState, type FormEvent } from "react";
import { api, ApiError } from "../../api/client";
import { formatMoneyFull } from "../../components/format";
import { ErrorBox, Section, inputClass, primaryButton } from "../../components/ui";
import type { CityView, Sector, World } from "../../types";

const LABEL: Record<Sector, string> = { infrastructure: "Infrastructure", education: "Education", healthcare: "Healthcare", industry: "Industry" };

export default function InvestForm({ city, world, onDone }: { city: CityView; world: World; onDone: () => Promise<void> }) {
  const [sector, setSector] = useState<Sector>("infrastructure");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null); setOk(null);
    const units = Number(amount);
    if (!amount.trim() || !Number.isFinite(units) || units <= 0) return setError("Enter a positive amount.");
    const minor = Math.round(units * world.money_unit);
    if (minor < 1) return setError("Amount is too small.");
    setBusy(true);
    try {
      await api.invest(city.id, sector, minor);
      setOk(`Allocated ${formatMoneyFull(minor, world.money_unit)} to ${LABEL[sector]} in ${city.name}.`);
      setAmount("");
      await onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Allocation failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Allocate public funds">
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Sector">
          {world.sectors.map((s) => (
            <button
              key={s} type="button" role="radio" aria-checked={sector === s} onClick={() => setSector(s)}
              className={`rounded border px-2 py-1.5 text-sm ${sector === s ? "border-moss-700 bg-moss-700 text-white" : "border-stone-300 bg-white hover:bg-stone-100"}`}
            >{LABEL[s]}</button>
          ))}
        </div>
        <label className="block text-xs text-stone-500">
          Amount (currency units) · available {formatMoneyFull(world.treasury, world.money_unit)}
          <input className={`${inputClass} mt-1`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 25000000" aria-label="Amount" />
        </label>
        <button className={`${primaryButton} w-full`} disabled={busy} type="submit">{busy ? "Allocating…" : `Allocate to ${city.name}`}</button>
        {error && <ErrorBox message={error} onDismiss={() => setError(null)} />}
        {ok && <p role="status" className="text-xs text-moss-800">{ok}</p>}
        <p className="text-[11px] text-stone-400">Funds are spent once, now. Their effect builds over the next 12 months.</p>
      </form>
    </Section>
  );
}
