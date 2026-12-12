import type { Pt } from "./terrain";

export interface RoadGeom { a: number; b: number; points: Pt[]; bridges: { x: number; y: number; angle: number }[] }

function segIntersect(p: Pt, p2: Pt, q: Pt, q2: Pt): Pt | null {
  const r = { x: p2.x - p.x, y: p2.y - p.y }, s = { x: q2.x - q.x, y: q2.y - q.y };
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((q.x - p.x) * s.y - (q.y - p.y) * s.x) / den;
  const u = ((q.x - p.x) * r.y - (q.y - p.y) * r.x) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: p.x + t * r.x, y: p.y + t * r.y } : null;
}

/** Gently curved road between two settlements, plus bridge positions where it crosses the river. */
export function buildRoads(roads: [number, number][], pos: Map<number, Pt>, river: Pt[]): RoadGeom[] {
  return roads.map(([a, b], idx) => {
    const A = pos.get(a)!, B = pos.get(b)!;
    const len = Math.hypot(B.x - A.x, B.y - A.y);
    const side = idx % 2 ? 1 : -1;
    const c = { x: (A.x + B.x) / 2 - ((B.y - A.y) / len) * len * 0.09 * side, y: (A.y + B.y) / 2 + ((B.x - A.x) / len) * len * 0.09 * side };
    const points: Pt[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, u = 1 - t;
      points.push({ x: u * u * A.x + 2 * u * t * c.x + t * t * B.x, y: u * u * A.y + 2 * u * t * c.y + t * t * B.y });
    }
    const bridges: RoadGeom["bridges"] = [];
    for (let i = 0; i < points.length - 1; i++) {
      for (let j = 0; j < river.length - 1; j++) {
        const hit = segIntersect(points[i], points[i + 1], river[j], river[j + 1]);
        if (hit && !bridges.some((br) => Math.hypot(br.x - hit.x, br.y - hit.y) < 30)) {
          bridges.push({ ...hit, angle: Math.atan2(points[i + 1].y - points[i].y, points[i + 1].x - points[i].x) });
        }
      }
    }
    return { a, b, points, bridges };
  });
}

