// Settlement drawing. Everything visible comes from saved city state (stage, development, sector levels);
// building positions are fixed per city so nothing jumps around between updates.
import type { CityView } from "../../types";
import { mulberry32 } from "./rng";

interface Building { x: number; y: number; w: number; h: number; roof: number; tall: number }

const ROOFS = ["#b5543a", "#a24b34", "#c26a3f", "#8d5a45", "#9a6b4b", "#6f7c8a", "#c9a15a"];
const MAX_BUILDINGS = 76;
const layouts = new Map<string, Building[]>();

function layoutFor(cityId: number, seed: number): Building[] {
  const key = `${seed}:${cityId}`;
  let b = layouts.get(key);
  if (!b) {
    const rnd = mulberry32(seed * 31 + cityId * 7919);
    b = [];
    for (let i = 0; i < MAX_BUILDINGS; i++) {
      const r = 13 + Math.sqrt(i) * 10.5 + rnd() * 5;
      const a = i * 2.39996 + rnd() * 0.3; // golden angle spiral keeps the layout evenly filled
      b.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.82, w: 9 + rnd() * 6, h: 8 + rnd() * 5, roof: Math.floor(rnd() * ROOFS.length), tall: rnd() });
    }
    layouts.set(key, b);
  }
  return b;
}

const STAGE_RADIUS = { 1: 44, 2: 78, 3: 110 } as const;
export const hitRadius = (stage: 1 | 2 | 3) => STAGE_RADIUS[stage] * 0.8 + 14;
export const STAGE_NAME = { 1: "Village", 2: "Town", 3: "City" } as const;

function building(ctx: CanvasRenderingContext2D, bd: Building, stage: 1 | 2 | 3) {
  const w = bd.w * (stage === 1 ? 0.85 : 1), h = bd.h * (stage === 1 ? 0.85 : 1);
  const height = stage === 3 ? 4 + bd.tall * 14 : stage === 2 ? (bd.tall > 0.7 ? 5 : 0) : 0;
  ctx.fillStyle = "rgba(30,30,20,0.22)";
  ctx.fillRect(bd.x - w / 2 + 2 + height * 0.3, bd.y - h / 2 + 2 + height * 0.3, w, h);
  if (height > 0) {
    ctx.fillStyle = stage === 3 ? "#cfc8b8" : "#d8cdb4";
    ctx.fillRect(bd.x - w / 2, bd.y - h / 2 - height + h * 0.5, w, height + h * 0.5);
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(bd.x - w / 2, bd.y - h / 2 - height + h * 0.5, w * 0.35, height + h * 0.5);
  }
  const top = bd.y - h / 2 - height;
  ctx.fillStyle = stage === 3 && bd.tall > 0.55 ? "#8f98a3" : ROOFS[bd.roof];
  ctx.fillRect(bd.x - w / 2, top, w, h);
  ctx.fillStyle = "rgba(0,0,0,0.2)";
  ctx.fillRect(bd.x - w / 2, top + h / 2, w, h / 2);
}

function factory(ctx: CanvasRenderingContext2D, x: number, y: number, big: boolean) {
  const s = big ? 1.4 : 1;
  ctx.fillStyle = "rgba(30,30,20,0.25)"; ctx.fillRect(x - 12 * s + 3, y - 8 * s + 3, 26 * s, 17 * s);
  ctx.fillStyle = "#7d858c"; ctx.fillRect(x - 13 * s, y - 8 * s, 26 * s, 16 * s);
  ctx.fillStyle = "#5c646b";
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x - 13 * s + i * 8.7 * s, y + 8 * s); ctx.lineTo(x - 13 * s + i * 8.7 * s, y - 8 * s); ctx.lineTo(x - 13 * s + (i + 1) * 8.7 * s, y - 2 * s); ctx.lineTo(x - 13 * s + (i + 1) * 8.7 * s, y + 8 * s); ctx.fill(); }
  ctx.fillStyle = "#6b4f45"; ctx.fillRect(x + 8 * s, y - 20 * s, 5 * s, 14 * s);
  ctx.fillStyle = "rgba(235,235,235,0.7)";
  ctx.beginPath(); ctx.arc(x + 11 * s, y - 24 * s, 4 * s, 0, 6.3); ctx.arc(x + 15 * s, y - 29 * s, 5 * s, 0, 6.3); ctx.fill();
}

function hospital(ctx: CanvasRenderingContext2D, x: number, y: number, big: boolean) {
  const s = big ? 1.4 : 1;
  ctx.fillStyle = "rgba(30,30,20,0.25)"; ctx.fillRect(x - 11 * s + 3, y - 10 * s + 3, 22 * s, 20 * s);
  ctx.fillStyle = "#f2f0ea"; ctx.fillRect(x - 11 * s, y - 10 * s, 22 * s, 20 * s);
  ctx.strokeStyle = "#a8a498"; ctx.lineWidth = 1; ctx.strokeRect(x - 11 * s, y - 10 * s, 22 * s, 20 * s);
  ctx.fillStyle = "#c0392b"; ctx.fillRect(x - 2 * s, y - 7 * s, 4 * s, 14 * s); ctx.fillRect(x - 7 * s, y - 2 * s, 14 * s, 4 * s);
}

function school(ctx: CanvasRenderingContext2D, x: number, y: number, big: boolean) {
  const s = big ? 1.4 : 1;
  ctx.fillStyle = "rgba(30,30,20,0.25)"; ctx.fillRect(x - 13 * s + 3, y - 7 * s + 3, 26 * s, 15 * s);
  ctx.fillStyle = "#c9b27c"; ctx.fillRect(x - 13 * s, y - 7 * s, 26 * s, 15 * s);
  ctx.fillStyle = "#3f6f9f"; ctx.fillRect(x - 13 * s, y - 7 * s, 26 * s, 6 * s);
  ctx.fillStyle = "#e8dfc4"; ctx.beginPath(); ctx.arc(x, y - 2 * s, 5 * s, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = "#5a4a3a"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y - 7 * s); ctx.lineTo(x, y - 17 * s); ctx.stroke();
  ctx.fillStyle = "#c0392b"; ctx.fillRect(x, y - 17 * s, 7 * s, 4 * s);
}

function depot(ctx: CanvasRenderingContext2D, x: number, y: number, big: boolean) {
  const s = big ? 1.4 : 1;
  ctx.fillStyle = "rgba(30,30,20,0.25)"; ctx.fillRect(x - 14 * s + 3, y - 6 * s + 3, 28 * s, 13 * s);
  ctx.fillStyle = "#8a8f94"; ctx.fillRect(x - 14 * s, y - 6 * s, 28 * s, 13 * s);
  ctx.fillStyle = "#e0b43c";
  for (let i = 0; i < 4; i++) ctx.fillRect(x - 12 * s + i * 7 * s, y + 3 * s, 4 * s, 3 * s);
  ctx.fillStyle = "#4a4f55"; ctx.fillRect(x - 14 * s, y - 6 * s, 28 * s, 3 * s);
}

export function drawSettlement(ctx: CanvasRenderingContext2D, city: CityView, cx: number, cy: number, seed: number) {
  const stage = city.stage, R = STAGE_RADIUS[stage];
  const n = Math.round(6 + (MAX_BUILDINGS - 6) * (city.development / 100));
  const list = layoutFor(city.id, seed);

  ctx.save();
  ctx.translate(cx, cy);

  // Ground: grows from a worn patch to a paved urban footprint
  const g = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 1.05);
  const ground = stage === 1 ? "190,170,120" : stage === 2 ? "176,160,126" : "150,150,144";
  g.addColorStop(0, `rgba(${ground},${stage === 1 ? 0.45 : 0.75})`);
  g.addColorStop(1, `rgba(${ground},0)`);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 0, R * 1.05, R * 0.9, 0, 0, 6.3); ctx.fill();

  if (stage >= 2) { // street network
    ctx.strokeStyle = stage === 3 ? "#7a7a78" : "#b6a27a";
    ctx.lineWidth = stage === 3 ? 4 : 3;
    for (const a of stage === 3 ? [0, 0.79, 1.57, 2.36] : [0, 1.57]) {
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * -R * 0.95, Math.sin(a) * -R * 0.8); ctx.lineTo(Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.8); ctx.stroke();
    }
    if (stage === 3) { ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(0, 0, R * 0.62, R * 0.52, 0, 0, 6.3); ctx.stroke(); }
    ctx.fillStyle = stage === 3 ? "#b9b6aa" : "#d3c49b";
    ctx.beginPath(); ctx.arc(0, 0, stage === 3 ? 13 : 9, 0, 6.3); ctx.fill();
  }

  for (let i = 0; i < Math.min(n, list.length); i++) building(ctx, list[i], stage);

  // Sector facilities appear and grow with their saved level
  const s = city.sectors, off = R + 16;
  if (s.industry >= 35) factory(ctx, off * 0.8, off * 0.55, s.industry >= 70);
  if (s.healthcare >= 35) hospital(ctx, off * 0.8, -off * 0.6, s.healthcare >= 70);
  if (s.education >= 35) school(ctx, -off * 0.8, -off * 0.6, s.education >= 70);
  if (s.infrastructure >= 35) depot(ctx, -off * 0.8, off * 0.55, s.infrastructure >= 70);
  if (s.infrastructure >= 50) { // street lights
    ctx.fillStyle = "rgba(255,226,140,0.95)";
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.75, 2, 0, 6.3); ctx.fill(); }
  }
  ctx.restore();
}
