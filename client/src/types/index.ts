// Mirrors the server API. Money is integer minor units; divide by world.money_unit for display.
export type Sector = "infrastructure" | "education" | "healthcare" | "industry";

export interface CityView {
  id: number; name: string; x: number; y: number;
  population: number; labour_force: number; output: number; unemployment: number;
  price_index: number; inflation_monthly: number; inflation_annualised: number;
  sectors: Record<Sector, number>; development: number; stage: 1 | 2 | 3;
  invested_total: number; pending_effect: number;
}

export interface NationalView {
  population: number; output: number; labour_force: number; unemployment: number;
  price_index: number; inflation_monthly: number; inflation_annualised: number;
}

export interface World {
  seed: number;
  date: { year: number; month: number; step: number };
  max_months: number; treasury: number; revenue_total: number; invested_total: number;
  money_unit: number; sectors: Sector[];
  national: NationalView; cities: CityView[]; roads: [number, number][];
}

export interface Investment {
  id: number; city_id: number; sector: Sector; amount: number;
  remaining: number; months_left: number; year: number; month: number; step: number;
}

export interface Snapshot {
  step: number; year: number; month: number; treasury: number;
  national: { population: number; output: number; unemployment: number; price_index: number; inflation: number };
  cities: Record<string, { population: number; output: number; unemployment: number; price_index: number; inflation: number; development: number }>;
}

export interface History { snapshots: Snapshot[]; investments: Investment[] }
