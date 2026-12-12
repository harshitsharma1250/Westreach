const full = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Minor units -> compact currency units, e.g. 1.23B, 45.6M. */
export function formatMoney(minor: number, unit: number): string {
  const v = minor / unit;
  const a = Math.abs(v);
  if (a >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (a >= 1e4) return `${(v / 1e3).toFixed(1)}K`;
  return full.format(v);
}

export const formatMoneyFull = (minor: number, unit: number) => full.format(minor / unit);
export const formatInt = (n: number) => full.format(n);
export const formatPct = (n: number, digits = 1) => `${n.toFixed(digits)}%`;
export const monthName = (m: number) => ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1];
export const formatDate = (d: { year: number; month: number }) => `Year ${d.year} · ${monthName(d.month)}`;
