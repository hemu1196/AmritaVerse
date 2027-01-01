import { campusColor } from '../data/visualPalette';
import { useEffect, useRef, useState } from 'react';
import { OSM_ATTRIBUTION, type OsmData, type OsmPlace } from '../gis/osm';

export interface MapView {
  cx: number; // centre, local metres
  cz: number;
  scale: number; // pixels per metre
}

const AREA_FILL: Record<string, string> = {
  green: '#b7dd9e', water: '#a8d8f0', parking: '#d8d8d8', sports: '#9fd08a', other: '#e6e0c8',
};
const ROAD_FILL: Record<string, string> = {
  motorway: '#f4a259', trunk: '#f7b267', primary: '#f9c74f', secondary: '#fbe3a1',
  tertiary: '#ffffff', residential: '#ffffff', unclassified: '#ffffff',
  living_street: '#f2ede2', service: '#f0f0ee', track: '#e3d3ae',
  pedestrian: '#efe3c2', footway: '#efe3c2', path: '#e8dcbc', cycleway: '#cde8d4', steps: '#e3d3ae',
};

/** Draw real OSM geometry as a familiar 2D street map. North is up. */
export function drawOsmMap(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  data: OsmData,
  view: MapView,
  opts: {
    route?: [number, number][] | null;
    selected?: { x: number; z: number } | null;
    player?: { x: number; z: number; headingDeg: number } | null;
    labels?: boolean;
  } = {},
) {
  const px = (x: number) => w / 2 + (x - view.cx) * view.scale;
  const pz = (z: number) => h / 2 + (z - view.cz) * view.scale;
  g.fillStyle = '#e9f2df';
  g.fillRect(0, 0, w, h);

  for (const area of data.areas) {
    g.fillStyle = AREA_FILL[area.kind] ?? AREA_FILL.other;
    g.beginPath();
    area.polygon.forEach((p, i) => (i === 0 ? g.moveTo(px(p.x), pz(p.z)) : g.lineTo(px(p.x), pz(p.z))));
    g.closePath();
    g.fill();
  }

  // Roads: casing pass, then surface pass (paths dashed).
  for (const pass of ['casing', 'surface'] as const) {
    for (const road of data.roads) {
      const isPath = !road.drivable;
      if (pass === 'casing' && isPath) continue;
      g.strokeStyle = pass === 'casing' ? '#c9c9c9' : ROAD_FILL[road.highway] ?? '#ffffff';
      g.lineWidth = Math.max(isPath ? 1 : 1.6, road.width * view.scale + (pass === 'casing' ? 2 : 0));
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.setLineDash(pass === 'surface' && isPath ? [4, 3] : []);
      g.beginPath();
      road.points.forEach((p, i) => (i === 0 ? g.moveTo(px(p.x), pz(p.z)) : g.lineTo(px(p.x), pz(p.z))));
      g.stroke();
    }
  }
  g.setLineDash([]);

  // The same public mapped railway appears in the 2D view.
  for (const track of data.railways ?? []) {
    if(track.points.length<2)continue;
    g.beginPath();
    track.points.forEach((p,i)=>i===0?g.moveTo(px(p.x),pz(p.z)):g.lineTo(px(p.x),pz(p.z)));
    g.strokeStyle='#62636a';g.lineWidth=Math.max(1.6,view.scale*2.8);g.setLineDash([]);g.stroke();
    g.strokeStyle='#fbf1db';g.lineWidth=Math.max(.7,view.scale);g.setLineDash([3,5]);g.stroke();
    g.setLineDash([]);
  }

  if (data.campusBoundary) {
    g.strokeStyle = '#527c8a';
    g.lineWidth = 2;
    g.setLineDash([6, 4]);
    g.beginPath();
    data.campusBoundary.polygon.forEach((p, i) => i === 0 ? g.moveTo(px(p.x), pz(p.z)) : g.lineTo(px(p.x), pz(p.z)));
    g.closePath();
    g.stroke();
    g.setLineDash([]);
  }

  for (const b of data.buildings) {
    g.fillStyle = campusColor(b.category) + 'b5';
    g.strokeStyle = '#657b83';
    g.lineWidth = 0.7;
    g.beginPath();
    b.polygon.forEach((p, i) => (i === 0 ? g.moveTo(px(p.x), pz(p.z)) : g.lineTo(px(p.x), pz(p.z))));
    g.closePath();
    g.fill();
    g.stroke();
  }

  if (opts.route && opts.route.length > 1) {
    g.strokeStyle = '#1a73e8';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    opts.route.forEach(([x, z], i) => (i === 0 ? g.moveTo(px(x), pz(z)) : g.lineTo(px(x), pz(z))));
    g.stroke();
    const [sx, sz] = opts.route[0];
    const [ex, ez] = opts.route[opts.route.length - 1];
    for (const [x, z, color] of [[sx, sz, '#2e9e5b'], [ex, ez, '#d64545']] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(px(x), pz(z), 6, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#fff';
      g.lineWidth = 2;
      g.stroke();
    }
  }

  if (opts.labels !== false && view.scale > 0.16) {
    // Declutter with a coarse occupancy grid, hostels/academic first.
    const priority = (c: string) => (c === 'hostel' || c === 'academic' || c === 'library' ? 0 : c === 'road' ? 2 : 1);
    const occupied = new Set<string>();
    g.font = '600 11px system-ui, sans-serif';
    g.textAlign = 'center';
    for (const place of [...data.places].sort((a, b) => priority(a.category) - priority(b.category))) {
      const x = px(place.x);
      const y = pz(place.z);
      if (x < -40 || x > w + 40 || y < 0 || y > h) continue;
      const cell = `${Math.floor(x / 92)},${Math.floor(y / 26)}`;
      if (occupied.has(cell)) continue;
      occupied.add(cell);
      g.fillStyle = place.category === 'hostel' ? '#7c2d12' : '#3c4a42';
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 3;
      g.strokeText(place.name, x, y - 5);
      g.fillText(place.name, x, y - 5);
      g.fillStyle = '#7c2d12';
      g.beginPath();
      g.arc(x, y, 2.6, 0, Math.PI * 2);
      g.fill();
    }
  }

  if (opts.selected) {
    const x = px(opts.selected.x);
    const y = pz(opts.selected.z);
    g.fillStyle = '#d64545';
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y - 12, 8, Math.PI * 0.75, Math.PI * 2.25);
    g.lineTo(x, y + 2);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(x, y - 12, 3.2, 0, Math.PI * 2);
    g.fill();
  }

  if (opts.player) {
    const rad = (opts.player.headingDeg * Math.PI) / 180;
    const cx = px(opts.player.x);
    const cy = pz(opts.player.z);
    g.fillStyle = '#1a73e8';
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx + Math.sin(rad) * 10, cy - Math.cos(rad) * 10);
    g.lineTo(cx + Math.sin(rad + 2.5) * 7, cy - Math.cos(rad + 2.5) * 7);
    g.lineTo(cx + Math.sin(rad - 2.5) * 7, cy - Math.cos(rad - 2.5) * 7);
    g.closePath();
    g.fill();
    g.stroke();
  }
}

export function fitView(data: OsmData, w: number, h: number): MapView {
  const bw = data.bounds.maxX - data.bounds.minX;
  const bh = data.bounds.maxZ - data.bounds.minZ;
  return {
    cx: (data.bounds.minX + data.bounds.maxX) / 2,
    cz: (data.bounds.minZ + data.bounds.maxZ) / 2,
    scale: Math.min(w / bw, h / bh) * 0.98,
  };
}

export default function Map2D({
  data, route, selected, player, onPick,
}: {
  data: OsmData;
  route: [number, number][] | null;
  selected: { x: number; z: number } | null;
  player: { x: number; z: number; headingDeg: number };
  onPick: (place: OsmPlace) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<MapView | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const downAt = useRef({ x: 0, y: 0, t: 0 });
  const lastPinch = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    const v = view ?? fitView(data, rect.width, rect.height);
    if (!view) setView(v);
    const g = canvas.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawOsmMap(g, rect.width, rect.height, data, v, { route, selected, player });
  }, [data, view, route, selected, player]);

  const zoomAt = (factor: number, clientX?: number, clientY?: number) => {
    const canvas = canvasRef.current;
    if (!canvas || !view) return;
    const rect = canvas.getBoundingClientRect();
    const mx = clientX !== undefined ? clientX - rect.left - rect.width / 2 : 0;
    const mz = clientY !== undefined ? clientY - rect.top - rect.height / 2 : 0;
    const scale = Math.max(0.05, Math.min(6, view.scale * factor));
    const k = scale / view.scale;
    setView({
      scale,
      cx: view.cx + mx / view.scale - mx / scale,
      cz: view.cz + mz / view.scale - mz / scale,
    });
    void k;
  };

  // Scale bar: pick a round metre length near 90 px.
  const scale = view?.scale ?? 0.3;
  const targetM = 90 / scale;
  const niceM = [10, 20, 50, 100, 200, 500, 1000].reduce((best, m) =>
    Math.abs(m - targetM) < Math.abs(best - targetM) ? m : best, 100);

  return (
    <div className="map2d">
      <canvas
        ref={canvasRef}
        aria-label="2D map of Amrita Coimbatore from OpenStreetMap data"
        onWheel={(e) => zoomAt(e.deltaY < 0 ? 1.15 : 0.87, e.clientX, e.clientY)}
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          downAt.current = { x: e.clientX, y: e.clientY, t: performance.now() };
        }}
        onPointerMove={(e) => {
          const prev = pointers.current.get(e.pointerId);
          if (!prev || !view) return;
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointers.current.size === 2) {
            const [p1, p2] = [...pointers.current.values()];
            const pinch = Math.hypot(p1.x - p2.x, p1.y - p2.y);
            if (lastPinch.current > 0) zoomAt(pinch / lastPinch.current);
            lastPinch.current = pinch;
            return;
          }
          lastPinch.current = 0;
          setView({
            ...view,
            cx: view.cx - (e.clientX - prev.x) / view.scale,
            cz: view.cz - (e.clientY - prev.y) / view.scale,
          });
        }}
        onPointerUp={(e) => {
          const wasClick =
            pointers.current.size === 1 &&
            Math.hypot(e.clientX - downAt.current.x, e.clientY - downAt.current.y) < 6 &&
            performance.now() - downAt.current.t < 450;
          pointers.current.delete(e.pointerId);
          lastPinch.current = 0;
          if (wasClick && view && canvasRef.current) {
            const rect = canvasRef.current.getBoundingClientRect();
            const x = view.cx + (e.clientX - rect.left - rect.width / 2) / view.scale;
            const z = view.cz + (e.clientY - rect.top - rect.height / 2) / view.scale;
            let best: OsmPlace | null = null;
            let bestD = 22 / view.scale;
            for (const place of data.places) {
              const d = Math.hypot(place.x - x, place.z - z);
              if (d < bestD) { bestD = d; best = place; }
            }
            if (best) onPick(best);
          }
        }}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
      />
      <div className="map2d-controls">
        <button onClick={() => zoomAt(1.35)} aria-label="Zoom in">+</button>
        <button onClick={() => zoomAt(0.74)} aria-label="Zoom out">−</button>
        <button
          onClick={() => {
            const rect = canvasRef.current?.getBoundingClientRect();
            if (rect) setView(fitView(data, rect.width, rect.height));
          }}
        >
          Fit campus
        </button>
      </div>
      <div className="map2d-scale" style={{ width: niceM * scale }}>
        <span>{niceM >= 1000 ? `${niceM / 1000} km` : `${niceM} m`}</span>
      </div>
      <div className="map2d-north" aria-hidden>N ↑</div>
      <div className="map2d-attribution">{OSM_ATTRIBUTION}</div>
    </div>
  );
}
