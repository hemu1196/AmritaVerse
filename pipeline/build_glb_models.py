#!/usr/bin/env python3
"""
AmritaVerse v5.4 pure-Python multi-material glTF 2.0 (.glb) batch exporter.

Generates metric Y-up binary PBR .glb assets directly from verified
OpenStreetMap footprints in public/geojson/amrita-osm-snapshot.json with
zero third-party dependencies:
  - public/models/landmarks/pool-pavilion.glb  [LIVE INTEGRATED in manifest.json]
  - public/models/academic/auditorium.glb      [Offline-staged; curved barrel roof]
  - public/models/academic/central-library.glb [Offline-staged; hemispherical dome]
  - public/models/academic/ab1-footprint.glb   [Offline-staged; 6-wing footprint]
  - public/models/academic/ab2-courtyard.glb   [Offline-staged; stair towers]
  - public/models/academic/ab3-academic.glb    [Offline-staged; tilted solar racks]

When an entry has `enabled: true` and `replacesName`, `src/scene/glbLoader.ts`
loads the GLB at exact real-world `(centerLocal, rotationY)` and hides the
matching procedural group so zero duplicate geometry is rendered.
"""
import json
import math
import re
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SNAP = ROOT / "public" / "geojson" / "amrita-osm-snapshot.json"
GEOJSON = ROOT / "public" / "geojson" / "campus-metrics.geojson"
OUT_ACAD = ROOT / "public" / "models" / "academic"
OUT_LAND = ROOT / "public" / "models" / "landmarks"
MANIFEST = ROOT / "public" / "models" / "manifest.json"

ORIGIN_LAT = 10.9036
ORIGIN_LON = 76.8997
EARTH_R = 6_371_008.8

MATERIALS = [
    ("CreamMasonry", [0.97, 0.95, 0.91, 1.0], 0.0, 0.84),   # 0 white/ivory masonry
    ("TerracottaTile", [0.76, 0.35, 0.22, 1.0], 0.0, 0.78), # 1 terracotta clay tile
    ("SolarNavy", [0.10, 0.21, 0.36, 1.0], 0.58, 0.22),     # 2 PV solar glass
    ("CopperDome", [0.72, 0.41, 0.26, 1.0], 0.35, 0.48),    # 3 copper dome
    ("RoyalNavy", [0.08, 0.24, 0.54, 1.0], 0.14, 0.52),     # 4 royal-navy fascia
    ("SkyGlazing", [0.34, 0.60, 0.78, 1.0], 0.45, 0.16),    # 5 panoramic window glazing
    ("WarmStone", [0.88, 0.84, 0.76, 1.0], 0.0, 0.88),      # 6 plinth/steps stone
    ("SteelVault", [0.66, 0.70, 0.74, 1.0], 0.65, 0.42),    # 7 ribbed silver vault
    ("MutedGold", [0.83, 0.65, 0.23, 1.0], 0.78, 0.28),     # 8 finial accent
]


def latlon_to_local(lat: float, lon: float) -> tuple[float, float]:
    x = math.radians(lon - ORIGIN_LON) * EARTH_R * math.cos(math.radians(ORIGIN_LAT))
    z = -math.radians(lat - ORIGIN_LAT) * EARTH_R
    return x, z


class GlbBuilder:
    def __init__(self, name: str):
        self.name = name
        self.buckets: dict[int, tuple[list[float], list[float], list[int]]] = {}

    def _b(self, mat_idx: int):
        if mat_idx not in self.buckets:
            self.buckets[mat_idx] = ([], [], [])
        return self.buckets[mat_idx]

    def quad(self, mat_idx: int, p0, p1, p2, p3, n):
        pos, norm, idx = self._b(mat_idx)
        base = len(pos) // 3
        for p in (p0, p1, p2, p3):
            pos.extend(p)
            norm.extend(n)
        idx.extend([base, base + 1, base + 2, base, base + 2, base + 3])

    def tri(self, mat_idx: int, p0, p1, p2, n):
        pos, norm, idx = self._b(mat_idx)
        base = len(pos) // 3
        for p in (p0, p1, p2):
            pos.extend(p)
            norm.extend(n)
        idx.extend([base, base + 1, base + 2])

    def box(self, mat_idx: int, cx: float, cy: float, cz: float, w: float, h: float, d: float):
        hw, hh, hd = w / 2, h / 2, d / 2
        x0, x1 = cx - hw, cx + hw
        y0, y1 = cy - hh, cy + hh
        z0, z1 = cz - hd, cz + hd
        self.quad(mat_idx, (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), (0, 0, 1))
        self.quad(mat_idx, (x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0), (0, 0, -1))
        self.quad(mat_idx, (x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (1, 0, 0))
        self.quad(mat_idx, (x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0), (-1, 0, 0))
        self.quad(mat_idx, (x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0), (0, 1, 0))
        self.quad(mat_idx, (x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (0, -1, 0))

    def hip_roof(self, mat_idx: int, cx: float, y0: float, cz: float, w: float, d: float, h: float):
        hw, hd = w / 2, d / 2
        ridge_hw = max(0.2, hw - hd * 0.72)
        c0 = (cx - hw, y0, cz + hd)
        c1 = (cx + hw, y0, cz + hd)
        c2 = (cx + hw, y0, cz - hd)
        c3 = (cx - hw, y0, cz - hd)
        r0 = (cx - ridge_hw, y0 + h, cz)
        r1 = (cx + ridge_hw, y0 + h, cz)

        def face_n(a, b, c):
            ux, uy, uz = b[0]-a[0], b[1]-a[1], b[2]-a[2]
            vx, vy, vz = c[0]-a[0], c[1]-a[1], c[2]-a[2]
            nx, ny, nz = uy*vz - uz*vy, uz*vx - ux*vz, ux*vy - uy*vx
            ln = math.sqrt(nx*nx + ny*ny + nz*nz) or 1.0
            return (nx/ln, ny/ln, nz/ln)

        self.quad(mat_idx, c0, c1, r1, r0, face_n(c0, c1, r1))
        self.quad(mat_idx, c2, c3, r0, r1, face_n(c2, c3, r0))
        self.tri(mat_idx, c1, c2, r1, face_n(c1, c2, r1))
        self.tri(mat_idx, c3, c0, r0, face_n(c3, c0, r0))

    def barrel_roof(self, mat_idx: int, cx: float, y0: float, cz: float, length: float, span: float, rise: float, segs: int = 18):
        hl, hs = length / 2, span / 2
        for i in range(segs):
            a0 = (i / segs) * math.pi
            a1 = ((i + 1) / segs) * math.pi
            z0, y_0 = cz + math.cos(a0) * hs, y0 + math.sin(a0) * rise
            z1, y_1 = cz + math.cos(a1) * hs, y0 + math.sin(a1) * rise
            am = (a0 + a1) / 2
            ny, nz = math.sin(am), math.cos(am)
            ln = math.hypot(ny, nz) or 1.0
            self.quad(mat_idx, (cx - hl, y_0, z0), (cx + hl, y_0, z0), (cx + hl, y_1, z1), (cx - hl, y_1, z1), (0.0, ny/ln, nz/ln))
            self.tri(mat_idx, (cx - hl, y0, cz), (cx - hl, y_0, z0), (cx - hl, y_1, z1), (-1.0, 0.0, 0.0))
            self.tri(mat_idx, (cx + hl, y0, cz), (cx + hl, y_1, z1), (cx + hl, y_0, z0), (1.0, 0.0, 0.0))

    def dome(self, mat_idx: int, cx: float, y0: float, cz: float, r: float, rise: float, rings: int = 10, segs: int = 20):
        for ri in range(rings):
            p0 = (ri / rings) * (math.pi / 2)
            p1 = ((ri + 1) / rings) * (math.pi / 2)
            r0, yy0 = math.cos(p0) * r, y0 + math.sin(p0) * rise
            r1, yy1 = math.cos(p1) * r, y0 + math.sin(p1) * rise
            for si in range(segs):
                t0 = (si / segs) * math.tau
                t1 = ((si + 1) / segs) * math.tau
                a = (cx + math.cos(t0) * r0, yy0, cz + math.sin(t0) * r0)
                b = (cx + math.cos(t1) * r0, yy0, cz + math.sin(t1) * r0)
                c = (cx + math.cos(t1) * r1, yy1, cz + math.sin(t1) * r1)
                d = (cx + math.cos(t0) * r1, yy1, cz + math.sin(t0) * r1)
                pm, tm = (p0 + p1) / 2, (t0 + t1) / 2
                n = (math.cos(pm) * math.cos(tm), math.sin(pm), math.cos(pm) * math.sin(tm))
                self.quad(mat_idx, a, b, c, d, n)

    def cylinder(self, mat_idx: int, cx: float, y0: float, cz: float, r_bot: float, r_top: float, h: float, segs: int = 12):
        for i in range(segs):
            a0 = (i / segs) * math.tau
            a1 = ((i + 1) / segs) * math.tau
            x0b, z0b = cx + math.cos(a0) * r_bot, cz + math.sin(a0) * r_bot
            x1b, z1b = cx + math.cos(a1) * r_bot, cz + math.sin(a1) * r_bot
            x0t, z0t = cx + math.cos(a0) * r_top, cz + math.sin(a0) * r_top
            x1t, z1t = cx + math.cos(a1) * r_top, cz + math.sin(a1) * r_top
            am = (a0 + a1) / 2
            self.quad(mat_idx, (x0b, y0, z0b), (x1b, y0, z1b), (x1t, y0 + h, z1t), (x0t, y0 + h, z0t), (math.cos(am), 0.0, math.sin(am)))
            self.tri(mat_idx, (cx, y0 + h, cz), (x1t, y0 + h, z1t), (x0t, y0 + h, z0t), (0.0, 1.0, 0.0))

    def footprint_prism(self, pts_local: list[tuple[float, float]], h: float, wall_mat: int, roof_mat: int, eave_mat: int = 1):
        for i in range(len(pts_local)):
            x0, z0 = pts_local[i]
            x1, z1 = pts_local[(i + 1) % len(pts_local)]
            dx, dz = x1 - x0, z1 - z0
            ln = math.hypot(dx, dz) or 1.0
            nx, nz = -dz / ln, dx / ln
            self.quad(wall_mat, (x0, 0.0, z0), (x1, 0.0, z1), (x1, h, z1), (x0, h, z0), (nx, 0.0, nz))
            self.quad(eave_mat, (x0 + nx * 0.2, h, z0 + nz * 0.2), (x1 + nx * 0.2, h, z1 + nz * 0.2),
                      (x1 + nx * 0.2, h + 0.65, z1 + nz * 0.2), (x0 + nx * 0.2, h + 0.65, z0 + nz * 0.2), (nx, 0.0, nz))
        cx = sum(p[0] for p in pts_local) / len(pts_local)
        cz = sum(p[1] for p in pts_local) / len(pts_local)
        for i in range(len(pts_local)):
            x0, z0 = pts_local[i]
            x1, z1 = pts_local[(i + 1) % len(pts_local)]
            self.tri(roof_mat, (cx, h + 0.05, cz), (x1, h + 0.05, z1), (x0, h + 0.05, z0), (0.0, 1.0, 0.0))

    def write(self, out_path: Path) -> tuple[int, int, int]:
        out_path.parent.mkdir(parents=True, exist_ok=True)
        blob = bytearray()
        buffer_views, accessors, primitives = [], [], []
        total_verts = total_tris = 0

        for mat_idx, (pos, norm, idx) in sorted(self.buckets.items()):
            if not pos:
                continue
            vcount = len(pos) // 3
            total_verts += vcount
            total_tris += len(idx) // 3

            p_bytes = struct.pack(f"<{len(pos)}f", *pos)
            n_bytes = struct.pack(f"<{len(norm)}f", *norm)
            i_bytes = struct.pack(f"<{len(idx)}H", *idx)
            while len(i_bytes) % 4:
                i_bytes += b"\x00"

            p_off = len(blob); blob.extend(p_bytes)
            n_off = len(blob); blob.extend(n_bytes)
            i_off = len(blob); blob.extend(i_bytes)

            bv_p = len(buffer_views); buffer_views.append({"buffer": 0, "byteOffset": p_off, "byteLength": len(p_bytes), "target": 34962})
            bv_n = len(buffer_views); buffer_views.append({"buffer": 0, "byteOffset": n_off, "byteLength": len(n_bytes), "target": 34962})
            bv_i = len(buffer_views); buffer_views.append({"buffer": 0, "byteOffset": i_off, "byteLength": len(idx) * 2, "target": 34963})

            xs, ys, zs = pos[0::3], pos[1::3], pos[2::3]
            acc_p = len(accessors); accessors.append({"bufferView": bv_p, "componentType": 5126, "count": vcount, "type": "VEC3", "min": [min(xs), min(ys), min(zs)], "max": [max(xs), max(ys), max(zs)]})
            acc_n = len(accessors); accessors.append({"bufferView": bv_n, "componentType": 5126, "count": vcount, "type": "VEC3"})
            acc_i = len(accessors); accessors.append({"bufferView": bv_i, "componentType": 5123, "count": len(idx), "type": "SCALAR"})
            primitives.append({"attributes": {"POSITION": acc_p, "NORMAL": acc_n}, "indices": acc_i, "material": mat_idx})

        gltf = {
            "asset": {"version": "2.0", "generator": "AmritaVerse Python GLB Pipeline 5.4"},
            "scene": 0,
            "scenes": [{"nodes": [0]}],
            "nodes": [{"mesh": 0, "name": self.name}],
            "materials": [
                {"name": mname, "pbrMetallicRoughness": {"baseColorFactor": col, "metallicFactor": met, "roughnessFactor": rough}}
                for (mname, col, met, rough) in MATERIALS
            ],
            "meshes": [{"primitives": primitives}],
            "buffers": [{"byteLength": len(blob)}],
            "bufferViews": buffer_views,
            "accessors": accessors,
        }
        json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
        while len(json_bytes) % 4:
            json_bytes += b" "

        total_len = 12 + 8 + len(json_bytes) + 8 + len(blob)
        glb = (
            struct.pack("<III", 0x46546C67, 2, total_len)
            + struct.pack("<II", len(json_bytes), 0x4E4F534A)
            + json_bytes
            + struct.pack("<II", len(blob), 0x004E4942)
            + bytes(blob)
        )
        out_path.write_bytes(glb)
        return len(glb), total_verts, total_tris


def area_frame(pts: list[tuple[float, float]]):
    cx = sum(p[0] for p in pts) / len(pts)
    cz = sum(p[1] for p in pts) / len(pts)
    ax, az, best = 1.0, 0.0, 0.0
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        ln = math.hypot(b[0] - a[0], b[1] - a[1])
        if ln > best:
            best, ax, az = ln, (b[0] - a[0]) / ln, (b[1] - a[1]) / ln
    fx, fz = -az, ax
    us = [(p[0] - cx) * ax + (p[1] - cz) * az for p in pts]
    vs = [(p[0] - cx) * fx + (p[1] - cz) * fz for p in pts]
    return cx, cz, max(us) - min(us), max(vs) - min(vs), -math.atan2(az, ax)


def find_building(features, pattern: str):
    rx = re.compile(pattern, re.I)
    for f in features:
        if f["geometry"]["type"] != "Polygon":
            continue
        if rx.search(f["properties"].get("name", "") or ""):
            return f
    return None


def main() -> None:
    gj = json.loads(GEOJSON.read_text(encoding="utf-8"))
    feats = gj["features"]
    models = []

    # 1. LIVE-INTEGRATED Architectural Asset: Amrita Aquatic Pavilion
    # Exact position & orientation matched to the real OSM swimming pool polygon!
    snap = json.loads(SNAP.read_text(encoding="utf-8"))
    pool_el = next(
        el for el in snap["elements"]
        if "pool" in ((el.get("tags") or {}).get("name", "")).lower() and el.get("geometry")
    )
    pool_pts = [latlon_to_local(g["lat"], g["lon"]) for g in pool_el["geometry"]]
    pcx, pcz, pw_raw, pd_raw, prot = area_frame(pool_pts)
    pw = min(pw_raw, 52.0)
    pd = min(pd_raw, 26.0)
    # Local offset matching landmarks.ts: (0, 0, -pd/2 - 5.4) rotated by prot!
    off_z = -pd / 2.0 - 5.4
    wx = pcx + off_z * math.sin(prot)
    wz = pcz + off_z * math.cos(prot)
    pav_w = pw * 0.84
    pb = GlbBuilder("pool-pavilion")
    # Stepped entrance plinth & apron
    pb.box(6, 0.0, 0.14, 0.85, pav_w + 1.8, 0.28, 9.2)
    pb.box(6, 0.0, 0.34, 3.85, pav_w * 0.68, 0.24, 1.5)
    # White masonry changing block + wing piers
    pb.box(0, 0.0, 2.25, 0.0, pav_w, 4.1, 6.2)
    for sx in (-1, 1):
        pb.box(6, sx * (pav_w / 2 - 0.8), 2.25, 0.2, 1.8, 4.2, 6.6)
    # Panoramic recessed royal-blue glazed window strip with crisp white mullions
    win_w = pav_w * 0.72
    pb.box(5, 0.0, 2.55, 3.12, win_w, 1.45, 0.16)
    pb.box(0, 0.0, 3.32, 3.2, win_w + 0.3, 0.16, 0.28)
    pb.box(0, 0.0, 1.78, 3.2, win_w + 0.3, 0.16, 0.28)
    for i in range(7):
        mx = -win_w / 2 + (i * win_w) / 6.0
        pb.box(0, mx, 2.55, 3.2, 0.18, 1.55, 0.22)
    # 9 tapered portico columns with square plinth bases & capitals
    for c in range(-4, 5):
        col_x = c * (pw * 0.095)
        pb.box(6, col_x, 0.42, 3.65, 0.56, 0.28, 0.56)
        pb.cylinder(0, col_x, 0.56, 3.65, 0.21, 0.16, 3.55, 10)
        pb.box(6, col_x, 4.18, 3.65, 0.52, 0.22, 0.52)
    # Overhanging royal-navy fascia + sloped/hipped terracotta tiled upper canopy
    pb.box(4, 0.0, 4.48, 0.55, pav_w + 2.2, 0.58, 8.2)
    pb.box(0, 0.0, 4.82, 0.55, pav_w + 2.35, 0.14, 8.35)
    pb.hip_roof(1, 0.0, 4.88, 0.45, pav_w + 1.2, 7.2, 1.65)
    p_path = OUT_LAND / "pool-pavilion.glb"
    p_size, p_verts, p_tris = pb.write(p_path)
    models.append({
        "id": "landmark/pool-pavilion",
        "name": "Amrita Aquatic Pavilion",
        "file": "models/landmarks/pool-pavilion.glb",
        "enabled": True,
        "replacesName": "procedural-pool-pavilion",
        "centerLocal": {"x": round(wx, 2), "z": round(wz, 2)},
        "rotationY": round(prot, 5),
        "heightM": 6.53,
        "bytes": p_size,
        "vertices": p_verts,
        "triangles": p_tris,
        "status": "live-integrated (replaces procedural pavilion cleanly)",
        "license": "Original AmritaVerse asset (OSM ODbL pool placement)",
    })

    # 2. Offline-staged academic GLBs (upgraded silhouettes ready for Blender sculpting)
    specs = [
        ("ab1-footprint", r"academic block (1|i)\b|\bab[\s-]?1\b", OUT_ACAD / "ab1-footprint.glb", "models/academic/ab1-footprint.glb", "ab1"),
        ("ab2-courtyard", r"academic block (2|ii)\b|\bab[\s-]?2\b", OUT_ACAD / "ab2-courtyard.glb", "models/academic/ab2-courtyard.glb", "ab2"),
        ("ab3-academic", r"academic block (3|iii)\b|\bab[\s-]?3\b", OUT_ACAD / "ab3-academic.glb", "models/academic/ab3-academic.glb", "ab3"),
        ("central-library", r"central library", OUT_ACAD / "central-library.glb", "models/academic/central-library.glb", "library"),
        ("auditorium", r"auditorium", OUT_ACAD / "auditorium.glb", "models/academic/auditorium.glb", "auditorium"),
    ]
    for slug, pattern, out_path, rel_file, kind in specs:
        f = find_building(feats, pattern)
        if not f:
            continue
        ring = f["geometry"]["coordinates"][0]
        if ring[0] == ring[-1]:
            ring = ring[:-1]
        pts = [latlon_to_local(lat, lon) for lon, lat in ring]
        cx = sum(p[0] for p in pts) / len(pts)
        cz = sum(p[1] for p in pts) / len(pts)
        local = [(p[0] - cx, p[1] - cz) for p in pts]
        h = float(f["properties"].get("height_m", 12.0))

        b = GlbBuilder(slug)
        b.footprint_prism(local, h, 0, 1 if kind == "ab1" else 0, 1)
        if kind == "ab1":
            b.box(0, 0.0, h + 2.0, 0.0, 14.0, 4.0, 10.0)
            b.hip_roof(1, 0.0, h + 4.0, 0.0, 16.0, 11.6, 3.2)
            b.cylinder(8, 0.0, h + 7.2, 0.0, 0.35, 0.08, 1.5, 8)
        elif kind == "ab2":
            for sx in (-12.0, 12.0):
                b.box(0, sx, h + 1.8, 0.0, 6.2, 3.6, 6.2)
                b.hip_roof(1, sx, h + 3.6, 0.0, 7.2, 7.2, 2.4)
        elif kind == "ab3":
            for sx in (-12, -4, 4, 12):
                b.box(2, float(sx), h + 0.9, 0.0, 5.2, 0.25, 10.5)
        elif kind == "library":
            b.cylinder(6, 0.0, h, 0.0, 8.2, 8.5, 2.2, 20)
            b.dome(3, 0.0, h + 2.2, 0.0, 7.8, 4.6, 10, 20)
            b.cylinder(8, 0.0, h + 6.8, 0.0, 0.38, 0.08, 2.1, 8)
        elif kind == "auditorium":
            b.barrel_roof(7, 0.0, h + 0.2, 0.0, 32.0, 22.0, 5.8, 18)
            b.box(1, 0.0, h + 0.4, 11.5, 34.0, 0.55, 2.2)
            b.box(1, 0.0, h + 0.4, -11.5, 34.0, 0.55, 2.2)

        size_b, verts, tris = b.write(out_path)
        models.append({
            "id": f["properties"].get("id", slug),
            "name": f["properties"].get("name", slug),
            "file": rel_file,
            "enabled": False,
            "centerLocal": {"x": round(cx, 2), "z": round(cz, 2)},
            "rotationY": 0.0,
            "heightM": h,
            "bytes": size_b,
            "vertices": verts,
            "triangles": tris,
            "status": "offline-staged (procedural hero richer; awaiting Blender sculpt)",
            "license": "Original AmritaVerse asset (OSM ODbL footprint provenance)",
        })

    MANIFEST.write_text(json.dumps({"version": "5.4.0", "models": models}, indent=2) + "\n", encoding="utf-8")
    print(f"Exported {len(models)} binary glTF 2.0 (.glb) assets -> {MANIFEST.relative_to(ROOT)}")
    for m in models:
        print(f"  [{'LIVE' if m['enabled'] else 'STAGED'}] {m['file']}: {m['bytes']} B ({m['vertices']} verts, {m['triangles']} tris) pos={m['centerLocal']} ry={m['rotationY']}")


if __name__ == "__main__":
    main()
