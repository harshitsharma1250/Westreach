// Procedural, locally drawn landscape: sea, mountains, river, farmland and forests.
// Depends only on the world seed and the (stable) city positions.
import { fbm, mulberry32 } from "./rng";

export const MAP_W = 2400;
export const MAP_H = 1500;
export interface Pt { x: number; y: number }
export interface Terrain { canvas: HTMLCanvasElement; river: Pt[] }

const GW = MAP_W / 2, GH = MAP_H / 2; // elevation grid is half resolution, drawn smoothed
const RIVER_WAYPOINTS: Pt[] = [
  { x: 0.42, y: -0.03 }, { x: 0.40, y: 0.18 }, { x: 0.47, y: 0.32 }, { x: 0.43, y: 0.48 },
  { x: 0.48, y: 0.62 }, { x: 0.45, y: 0.78 }, { x: 0.50, y: 0.95 },
];
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const coastY = (nx: number, seed: number) => 0.935 + 0.03 * (fbm(nx * 6, 3.3, seed + 5, 3) - 0.5) * 2;

function riverPolyline(seed: number): Pt[] {
  const rnd = mulberry32(seed + 31);
  const w = RIVER_WAYPOINTS.map((p, i) => ({
    x: (p.x + (i > 0 && i < RIVER_WAYPOINTS.length - 1 ? (rnd() - 0.5) * 0.03 : 0)) * MAP_W, y: p.y * MAP_H,
  }));
  const out: Pt[] = [];
  for (let i = 0; i < w.length - 1; i++) { // Catmull-Rom through the waypoints
    const p0 = w[Math.max(0, i - 1)], p1 = w[i], p2 = w[i + 1], p3 = w[Math.min(w.length - 1, i + 2)];
    for (let s = 0; s < 14; s++) {
      const t = s / 14, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  out.push(w[w.length - 1]);
  return out;
}

export function distToPolyline(p: Pt, poly: Pt[]): number {
  let best = Infinity;
  for (let i = 0; i < poly.length - 1; i++) {
    const a = poly[i], b = poly[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    best = Math.min(best, Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy)));
  }
  return best;
}

export function buildTerrain(seed: number, cityPos: Pt[]): Terrain {
  const cities = cityPos.map((c) => ({ x: c.x * MAP_W, y: c.y * MAP_H }));
  const river = riverPolyline(seed);
  const dCity = (px: number, py: number) => Math.min(...cities.map((c) => Math.hypot(px - c.x, py - c.y)));

  // 1. Elevation grid
  const elev = new Float32Array(GW * GH);
  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      const nx = gx / GW, ny = gy / GH;
      let e = 0.30 + 0.45 * fbm(nx * 4.5, ny * 3, seed, 4);
      e += 0.5 * Math.max(0, 1 - Math.hypot((nx - 0.06) * MAP_W, (ny - 0.08) * MAP_H) / (MAP_W * 0.28)) ** 1.5;
      e += 0.32 * Math.max(0, 1 - Math.hypot((nx - 0.93) * MAP_W, (ny - 0.05) * MAP_H) / (MAP_W * 0.2));
      const d = dCity(nx * MAP_W, ny * MAP_H);
      const flat = clamp((280 - d) / 160, 0, 1); // blend smoothly to gentle land around settlements
      e = e * (1 - flat) + Math.min(e, 0.52) * flat;
      elev[gy * GW + gx] = e;
    }
  }

  // 2. Base colours with simple relief shading
  const low = document.createElement("canvas");
  low.width = GW; low.height = GH;
  const lctx = low.getContext("2d")!;
  const img = lctx.createImageData(GW, GH);
  const at = (x: number, y: number) => elev[clamp(y, 0, GH - 1) * GW + clamp(x, 0, GW - 1)];
  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      const nx = gx / GW, ny = gy / GH;
      const e = elev[gy * GW + gx];
      const coast = coastY(nx, seed);
      let col: number[];
      if (ny > coast) {
        col = mix([84, 134, 170], [46, 90, 130], clamp((ny - coast) / 0.06, 0, 1));
      } else if (ny > coast - 0.012) {
        col = [216, 203, 154];
      } else {
        const shade = clamp((at(gx + 1, gy) - at(gx - 1, gy) + at(gx, gy + 1) - at(gx, gy - 1)) * 14, -0.3, 0.3);
        const mo = fbm(nx * 7 + 10, ny * 7 + 3, seed + 7, 3);
        if (e < 0.62) {
          col = mix(mix([138, 168, 92], [100, 142, 74], mo), [160, 156, 102], clamp((e - 0.45) / 0.17, 0, 1) * 0.5);
        } else if (e < 0.74) {
          col = mix([150, 146, 104], [128, 122, 114], (e - 0.62) / 0.12);
        } else {
          col = e > 0.95 ? mix([128, 122, 114], [238, 240, 242], clamp((e - 0.95) / 0.06, 0, 1)) : [128, 122, 114];
        }
        col = col.map((v) => clamp(v * (1 + shade), 0, 255));
      }
      const i = (gy * GW + gx) * 4;
      img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = 255;
    }
  }
  lctx.putImageData(img, 0, 0);

  const canvas = document.createElement("canvas");
  canvas.width = MAP_W; canvas.height = MAP_H;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(low, 0, 0, MAP_W, MAP_H);

  const elevAt = (px: number, py: number) => at(Math.floor(px / 2), Math.floor(py / 2));
  const isLand = (px: number, py: number) => py / MAP_H < coastY(px / MAP_W, seed) - 0.015;

  // 3. Farmland patches around settlements
  const rnd = mulberry32(seed + 777);
  const fields: { x: number; y: number; w: number; h: number }[] = [];
  const palette = [[198, 186, 104], [168, 190, 96], [212, 198, 122], [150, 178, 92], [186, 170, 96]];
  cities.forEach((c, ci) => {
    const count = ci === 2 ? 22 : 12; // Corvale is the farming region
    for (let k = 0; k < count; k++) {
      const ang = rnd() * Math.PI * 2, dist = 190 + rnd() * 230;
      const w = 70 + rnd() * 70, h = 50 + rnd() * 45;
      const x = c.x + Math.cos(ang) * dist, y = c.y + Math.sin(ang) * dist;
      if (x < 40 || y < 40 || x > MAP_W - 40 || !isLand(x, y + h) || elevAt(x, y) > 0.5) continue;
      if (distToPolyline({ x, y }, river) < 60 || dCity(x, y) < 175) continue;
      if (fields.some((f) => Math.abs(f.x - x) < (f.w + w) / 2 + 4 && Math.abs(f.y - y) < (f.h + h) / 2 + 4)) continue;
      fields.push({ x, y, w, h });
      const col = palette[Math.floor(rnd() * palette.length)];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((rnd() - 0.5) * 0.3);
      ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = "rgba(70,60,30,0.14)";
      ctx.lineWidth = 1;
      for (let s = -h / 2 + 5; s < h / 2; s += 6) { ctx.beginPath(); ctx.moveTo(-w / 2, s); ctx.lineTo(w / 2, s); ctx.stroke(); }
      ctx.strokeStyle = "rgba(60,70,30,0.45)";
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }
  });

  // 4. River (widens toward the sea)
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const pass of [0, 1, 2]) {
    for (let i = 0; i < river.length - 1; i++) {
      const w = 7 + 14 * (i / (river.length - 1)) ** 1.5;
      ctx.strokeStyle = pass === 0 ? "rgba(70,86,50,0.4)" : pass === 1 ? "rgb(92,146,184)" : "rgba(190,222,238,0.55)";
      ctx.lineWidth = pass === 0 ? w + 6 : pass === 1 ? w : w * 0.3;
      ctx.beginPath(); ctx.moveTo(river[i].x, river[i].y); ctx.lineTo(river[i + 1].x, river[i + 1].y); ctx.stroke();
    }
  }

  // 5. Forests and scattered trees; peaks on high ground
  const tree = (x: number, y: number, r: number, tone: number) => {
    ctx.fillStyle = "rgba(20,40,20,0.22)";
    ctx.beginPath(); ctx.ellipse(x + r * 0.5, y + r * 0.6, r, r * 0.6, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = `rgb(${40 + tone * 14},${88 + tone * 22},${48 + tone * 10})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
    ctx.fillStyle = `rgba(150,200,110,0.35)`;
    ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.5, 0, 6.3); ctx.fill();
  };
  const inField = (x: number, y: number) => fields.some((f) => Math.abs(f.x - x) < f.w / 2 + 12 && Math.abs(f.y - y) < f.h / 2 + 12);
  for (let py = 6; py < MAP_H; py += 8) {
    for (let px = 6; px < MAP_W; px += 8) {
      const x = px + (rnd() - 0.5) * 8, y = py + (rnd() - 0.5) * 8;
      if (!isLand(x, y)) continue;
      const e = elevAt(x, y);
      if (dCity(x, y) < 150 || inField(x, y) || distToPolyline({ x, y }, river) < 24) continue;
      if (e > 0.74) {
        if (rnd() < 0.05) { // rocky peak
          const s = 7 + rnd() * 8;
          ctx.fillStyle = "rgba(70,66,62,0.55)";
          ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.8, y + s * 0.5); ctx.lineTo(x - s * 0.8, y + s * 0.5); ctx.fill();
          ctx.fillStyle = e > 0.95 ? "rgba(255,255,255,0.9)" : "rgba(210,205,196,0.7)";
          ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.3, y - s * 0.4); ctx.lineTo(x - s * 0.3, y - s * 0.4); ctx.fill();
        }
        continue;
      }
      const forest = fbm(x / MAP_W * 6 + 40, y / MAP_H * 6 + 9, seed + 13, 3);
      const p = e < 0.64 && forest > 0.54 ? 0.25 + (forest - 0.54) * 3.2 : e < 0.7 ? 0.015 : 0;
      if (rnd() < p) tree(x, y, 4.5 + rnd() * 3.5, rnd());
    }
  }
  return { canvas, river };
}
