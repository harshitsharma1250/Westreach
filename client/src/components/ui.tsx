import type { ReactNode } from "react";

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0 px-3 py-1.5">
      <div className="truncate text-[11px] font-medium uppercase tracking-wide text-stone-500">{label}</div>
      <div className="truncate text-base font-semibold tabular-nums text-stone-900" title={hint}>{value}</div>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-stone-200 px-4 py-3">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">{title}</h2>
      {children}
    </section>
  );
}

export function ErrorBox({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return (
    <div role="alert" className="flex items-start justify-between gap-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      <span>{message}</span>
      {onDismiss && <button onClick={onDismiss} className="text-red-600 hover:text-red-900" aria-label="Dismiss">✕</button>}
    </div>
  );
}

export const primaryButton =
  "rounded bg-moss-700 px-4 py-2 text-sm font-medium text-white hover:bg-moss-800 disabled:cursor-not-allowed disabled:opacity-50";
export const secondaryButton =
  "rounded border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-50";
export const inputClass = "w-full rounded border border-stone-300 bg-white px-3 py-1.5 text-sm";
