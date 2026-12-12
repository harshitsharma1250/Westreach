import type { History, Investment, Sector, World } from "../types";

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, body === undefined ? undefined : {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError("network_error", "Cannot reach the Epoch server. Is the backend running?", 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error?.code ?? "error", data?.error?.message ?? `Request failed (${res.status})`, res.status);
  return data as T;
}

export const api = {
  getWorld: () => request<World>("/world"),
  getHistory: () => request<History>("/history"),
  invest: (city_id: number, sector: Sector, amount: number) =>
    request<{ investment: Investment; treasury: number }>("/investments", { city_id, sector, amount }),
  advance: (months: 1 | 12, expected_step: number) => request<World>("/world/advance", { months, expected_step }),
};
