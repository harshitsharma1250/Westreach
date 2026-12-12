import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { World } from "../../types";
import { buildRoads, type RoadGeom } from "./roads";
import { drawSettlement, hitRadius } from "./settlements";
import { MAP_H, MAP_W, buildTerrain, type Terrain } from "./terrain";
import { secondaryButton } from "../../components/ui";

interface Camera { scale: number; tx: number; ty: number }
const MAX_SCALE = 3.2;

export default function WorldMap({ world, selectedId, onSelect }: { world: World; selectedId: number | null; onSelect: (id: number) => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cam = useRef<Camera>({ scale: 1, tx: 0, ty: 0 });
  const fitScale = useRef(1);
  const size = useRef({ w: 0, h: 0, dpr: 1 });
  const frame = useRef(0);
  const hover = useRef<number | null>(null);
  const [terrain, setTerrain] = useState<Terrain | null>(null);

  // City positions are stable for a given saved world, so the terrain is built once.
  const positions = useMemo(() => world.cities.map((c) => ({ x: c.x, y: c.y })), [world.cities.length, world.seed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setTerrain(null);
    const id = setTimeout(() => setTerrain(buildTerrain(world.seed, positions)), 30);
    return () => clearTimeout(id);
  }, [world.seed, positions]);

  const roads: RoadGeom[] = useMemo(() => {
    if (!terrain) return [];
    const pos = new Map(world.cities.map((c) => [c.id, { x: c.x * MAP_W, y: c.y * MAP_H }]));
    return buildRoads(world.roads, pos, terrain.river);
  }, [terrain, world.roads, world.cities.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const latest = useRef({ world, selectedId, terrain, roads });
  latest.current = { world, selectedId, terrain, roads };

  const clampCam = useCallback(() => {
    const { w, h } = size.current, c = cam.current;
    const mw = MAP_W * c.scale, mh = MAP_H * c.scale;
    c.tx = mw <= w ? (w - mw) / 2 : Math.min(0, Math.max(w - mw, c.tx));
    c.ty = mh <= h ? (h - mh) / 2 : Math.min(0, Math.max(h - mh, c.ty));
  }, []);

  const draw = useCallback(() => {
    frame.current = 0;
    const canvas = canvasRef.current, { world, selectedId, terrain, roads } = latest.current;
    if (!canvas || !terrain) return;
    const ctx = canvas.getContext("2d")!, { w, h, dpr } = size.current, c = cam.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#2e5a82";
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(dpr * c.scale, 0, 0, dpr * c.scale, dpr * c.tx, dpr * c.ty);
    ctx.drawImage(terrain.canvas, 0, 0);

    const infra = new Map(world.cities.map((ct) => [ct.id, ct.sectors.infrastructure]));
    for (const r of roads) { // road quality follows infrastructure of the two connected cities
      const q = Math.min(infra.get(r.a)!, infra.get(r.b)!);
      const path = () => { ctx.beginPath(); r.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); };
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      if (q < 35) { path(); ctx.strokeStyle = "rgba(130,98,64,0.85)"; ctx.lineWidth = 3; ctx.stroke(); }
      else if (q < 67) { path(); ctx.strokeStyle = "#8c7b5c"; ctx.lineWidth = 6; ctx.stroke(); path(); ctx.strokeStyle = "#c9b98f"; ctx.lineWidth = 4; ctx.stroke(); }
      else {
        path(); ctx.strokeStyle = "#2f3033"; ctx.lineWidth = 8; ctx.stroke();
        path(); ctx.strokeStyle = "#55575c"; ctx.lineWidth = 6; ctx.stroke();
        path(); ctx.strokeStyle = "rgba(235,225,170,0.85)"; ctx.lineWidth = 1; ctx.setLineDash([8, 8]); ctx.stroke(); ctx.setLineDash([]);
      }
      for (const b of r.bridges) {
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle);
        ctx.fillStyle = "#6e665a"; ctx.fillRect(-22, -7, 44, 14);
        ctx.fillStyle = q < 67 ? "#a89878" : "#5a5c60"; ctx.fillRect(-22, -5, 44, 10);
        ctx.restore();
      }
    }

    const inv = 1 / Math.min(Math.max(c.scale, 0.45), 1.6);
    for (const city of world.cities) {
      const x = city.x * MAP_W, y = city.y * MAP_H;
      drawSettlement(ctx, city, x, y, world.seed);
      const R = hitRadius(city.stage);
      if (city.id === selectedId || city.id === hover.current) {
        ctx.save();
        ctx.strokeStyle = city.id === selectedId ? "#e0a21a" : "rgba(255,255,255,0.85)";
        ctx.lineWidth = (city.id === selectedId ? 4 : 2.5) * inv;
        ctx.setLineDash([10 * inv, 6 * inv]);
        ctx.beginPath(); ctx.ellipse(x, y, R + 24, (R + 24) * 0.85, 0, 0, 6.3); ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.font = `600 ${15 * inv}px system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.lineJoin = "round"; ctx.lineWidth = 4 * inv;
      ctx.strokeStyle = "rgba(255,255,255,0.92)"; ctx.fillStyle = "#2a2a26";
      const ly = y + R + 20 * inv;
      ctx.strokeText(city.name, x, ly); ctx.fillText(city.name, x, ly);
      ctx.font = `${12 * inv}px system-ui, sans-serif`;
      const pop = city.population.toLocaleString("en-US");
      ctx.strokeText(pop, x, ly + 15 * inv); ctx.fillText(pop, x, ly + 15 * inv);
      ctx.restore();
    }
  }, []);

  const schedule = useCallback(() => { if (!frame.current) frame.current = requestAnimationFrame(draw); }, [draw]);

  // Resize + initial fit
  useEffect(() => {
    const wrap = wrapRef.current!, canvas = canvasRef.current!;
    let first = true;
    const ro = new ResizeObserver(() => {
      const dpr = window.devicePixelRatio || 1, w = wrap.clientWidth, h = wrap.clientHeight;
      if (!w || !h) return;
      size.current = { w, h, dpr };
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      const fit = Math.max(w / MAP_W, h / MAP_H); // 'cover': the map always fills the view
      const wasFit = Math.abs(cam.current.scale - fitScale.current) < 1e-6;
      fitScale.current = fit;
      if (first || wasFit || cam.current.scale < fit) {
        cam.current.scale = fit; first = false;
        cam.current.tx = (w - MAP_W * fit) / 2; cam.current.ty = (h - MAP_H * fit) / 2; // centre the cropped map
      }
      clampCam(); schedule();
    });
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [clampCam, schedule]);

  useEffect(schedule, [world, selectedId, terrain, roads, schedule]);

  const zoomAt = useCallback((factor: number, sx: number, sy: number) => {
    const c = cam.current;
    const next = Math.min(MAX_SCALE, Math.max(fitScale.current, c.scale * factor));
    const wx = (sx - c.tx) / c.scale, wy = (sy - c.ty) / c.scale;
    c.scale = next; c.tx = sx - wx * next; c.ty = sy - wy * next;
    clampCam(); schedule();
  }, [clampCam, schedule]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const drag = useRef<{ x: number; y: number; moved: number } | null>(null);
  const cityAt = (sx: number, sy: number) => {
    const c = cam.current, wx = (sx - c.tx) / c.scale, wy = (sy - c.ty) / c.scale;
    return latest.current.world.cities.find((ct) => Math.hypot(wx - ct.x * MAP_W, (wy - ct.y * MAP_H) / 0.85) < hitRadius(ct.stage) + 10)?.id ?? null;
  };
  const local = (e: React.PointerEvent) => { const r = canvasRef.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-[#2e5a82]">
      <canvas
        ref={canvasRef}
        data-testid="world-map"
        className="absolute inset-0 h-full w-full touch-none"
        style={{ cursor: drag.current ? "grabbing" : hover.current ? "pointer" : "grab" }}
        onPointerDown={(e) => { canvasRef.current!.setPointerCapture(e.pointerId); const p = local(e); drag.current = { x: p.x, y: p.y, moved: 0 }; }}
        onPointerMove={(e) => {
          const p = local(e);
          if (drag.current) {
            const d = drag.current;
            d.moved += Math.abs(p.x - d.x) + Math.abs(p.y - d.y);
            cam.current.tx += p.x - d.x; cam.current.ty += p.y - d.y; d.x = p.x; d.y = p.y;
            clampCam(); schedule();
          } else {
            const h = cityAt(p.x, p.y);
            if (h !== hover.current) { hover.current = h; schedule(); }
          }
        }}
        onPointerUp={(e) => {
          const d = drag.current; drag.current = null;
          if (d && d.moved < 5) { const p = local(e); const id = cityAt(p.x, p.y); if (id !== null) onSelect(id); }
        }}
        onPointerLeave={() => { if (hover.current !== null) { hover.current = null; schedule(); } }}
      />
      {!terrain && <div className="absolute inset-0 flex items-center justify-center text-sm text-white/90">Drawing landscape…</div>}
      <div className="absolute right-3 top-3 flex flex-col gap-1">
        <button className={secondaryButton} aria-label="Zoom in" onClick={() => zoomAt(1.3, size.current.w / 2, size.current.h / 2)}>+</button>
        <button className={secondaryButton} aria-label="Zoom out" onClick={() => zoomAt(1 / 1.3, size.current.w / 2, size.current.h / 2)}>−</button>
        <button className={secondaryButton} aria-label="Fit map" onClick={() => { const { w, h } = size.current, f = fitScale.current; cam.current = { scale: f, tx: (w - MAP_W * f) / 2, ty: (h - MAP_H * f) / 2 }; clampCam(); schedule(); }}>⤢</button>
      </div>
      <div className="pointer-events-none absolute bottom-2 left-3 rounded bg-black/40 px-2 py-1 text-[11px] text-white">
        Drag to pan · scroll to zoom · click a settlement
      </div>
    </div>
  );
}
