#!/usr/bin/env python3
"""
AmritaVerse v5.3 pure-Python multi-material glTF 2.0 (.glb) batch exporter.

Generates metric Y-up binary PBR .glb assets directly from verified
OpenStreetMap footprints in public/geojson/campus-metrics.geojson with
zero third-party dependencies:
  - public/models/academic/ab1-footprint.glb
  - public/models/academic/ab2-courtyard.glb
  - public/models/academic/ab3-academic.glb
  - public/models/academic/central-library.glb
  - public/models/academic/auditorium.glb
  - public/models/landmarks/pool-pavilion.glb

Note: manifest entries stay `enabled: false` while the high-detail live
procedural heroes render by default; flip any entry to `enabled: true`
to load the offline GLB via Three.js GLTFLoader without editing React code.
"""
import json
import math
import re
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GEOJSON = ROOT / "public" / "geojson" / "campus-metrics.geojson"
OUT_ACAD = ROOT / "public" / "models" / "academic"
OUT_LAND = ROOT / "public" / "models" / "landmarks"
MANIFEST = ROOT / "public" / "models" / "manifest.json"

ORIGIN_LAT = 10.9036
ORIGIN_LON = 76.8997
EARTH_R = 6_371_008.8

MATERIALS = [
    ("CreamMasonry", [0.95, 0.90, 0.80, 1.0], 0.0, 0.86),
    ("TerracottaTile", [0.74, 0.34, 0.21, 1.0], 0.0, 0.82),
    ("SolarNavy", [0.10, 0.21, 0.36, 1.0], 0.58, 0.22),
    ("CopperDome", [0.72, 0.41, 0.26, 1.0], 0.35, 0.52),
    ("NavyPavilion", [0.08, 0.24, 0.54, 1.0], 0.12, 0.58),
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

    def footprint_prism(self, pts_local: list[tuple[float, float]], h: float, wall_mat: int, roof_mat: int, eave_mat: int = 1):
        for i in range(len(pts_local)):
            x0, z0 = pts_local[i]
            x1, z1 = pts_local[(i + 1) % len(pts_local)]
            dx, dz = x1 - x0, z1 - z0
            ln = math.hypot(dx, dz) or 1.0
            nx, nz = -dz / ln, dx / ln
            self.quad(wall_mat, (x0, 0.0, z0), (x1, 0.0, z1), (x1, h, z1), (x0, h, z0), (nx, 0.0, nz))
            # Terracotta eave band around perimeter top
            self.quad(eave_mat, (x0 + nx * 0.2, h, z0 + nz * 0.2), (x1 + nx * 0.2, h, z1 + nz * 0.2),
                      (x1 + nx * 0.2, h + 0.65, z1 + nz * 0.2), (x0 + nx * 0.2, h + 0.65, z0 + nz * 0.2), (nx, 0.0, nz))
        # Fan roof cap centered on polygon average (robust for simple massings)
        cx = sum(p[0] for p in pts_local) / len(pts_local)
        cz = sum(p[1] for p in pts_local) / len(pts_local)
        for i in range(len(pts_local)):
            x0, z0 = pts_local[i]
            x1, z1 = pts_local[(i + 1) % len(pts_local)]
            self.tri(roof_mat, (cx, h + 0.05, cz), (x1, h + 0.05, z1), (x0, h + 0.05, z0), (0.0, 1.0, 0.0))

    def cylinder(self, mat_idx: int, cx: float, y0: float, cz: float, r: float, h: float, segs: int = 16):
        for i in range(segs):
            a0 = (i / segs) * math.tau
            a1 = ((i + 1) / segs) * math.tau
            x0, z0 = cx + math.cos(a0) * r, cz + math.sin(a0) * r
            x1, z1 = cx + math.cos(a1) * r, cz + math.sin(a1) * r
            nx, nz = math.cos((a0 + a1) / 2), math.sin((a0 + a1) / 2)
            self.quad(mat_idx, (x0, y0, z0), (x1, y0, z1), (x1, y0 + h, z1), (x0, y0 + h, z0), (nx, 0.0, nz))
            self.tri(mat_idx, (cx, y0 + h, cz), (x1, y0 + h, z1), (x0, y0 + h, z0), (0.0, 1.0, 0.0))

    def write(self, out_path: Path) -> tuple[int, int, int]:
        out_path.parent.mkdir(parents=True, exist_ok=True)
        blob = bytearray()
        buffer_views = []
        accessors = []
        primitives = []
        total_verts = 0
        total_tris = 0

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

            p_off = len(blob)
            blob.extend(p_bytes)
            n_off = len(blob)
            blob.extend(n_bytes)
            i_off = len(blob)
            blob.extend(i_bytes)

            bv_p = len(buffer_views)
            buffer_views.append({"buffer": 0, "byteOffset": p_off, "byteLength": len(p_bytes), "target": 34962})
            bv_n = len(buffer_views)
            buffer_views.append({"buffer": 0, "byteOffset": n_off, "byteLength": len(n_bytes), "target": 34962})
            bv_i = len(buffer_views)
            buffer_views.append({"buffer": 0, "byteOffset": i_off, "byteLength": len(idx) * 2, "target": 34963})

            xs, ys, zs = pos[0::3], pos[1::3], pos[2::3]
            acc_p = len(accessors)
            accessors.append({
                "bufferView": bv_p, "componentType": 5126, "count": vcount, "type": "VEC3",
                "min": [min(xs), min(ys), min(zs)], "max": [max(xs), max(ys), max(zs)],
            })
            acc_n = len(accessors)
            accessors.append({"bufferView": bv_n, "componentType": 5126, "count": vcount, "type": "VEC3"})
            acc_i = len(accessors)
            accessors.append({"bufferView": bv_i, "componentType": 5123, "count": len(idx), "type": "SCALAR"})

            primitives.append({
                "attributes": {"POSITION": acc_p, "NORMAL": acc_n},
                "indices": acc_i,
                "material": mat_idx,
            })

        gltf = {
            "asset": {"version": "2.0", "generator": "AmritaVerse Python GLB Pipeline 5.3"},
            "scene": 0,
            "scenes": [{"nodes": [0]}],
            "nodes": [{"mesh": 0, "name": self.name}],
            "materials": [
                {
                    "name": mname,
                    "pbrMetallicRoughness": {
                        "baseColorFactor": col,
                        "metallicFactor": met,
                        "roughnessFactor": rough,
                    },
                }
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


def find_building(features, pattern: str):
    rx = re.compile(pattern, re.I)
    for f in features:
        if f["geometry"]["type"] != "Polygon":
            continue
        name = f["properties"].get("name", "") or ""
        if rx.search(name):
            return f
    return None


def main() -> None:
    gj = json.loads(GEOJSON.read_text(encoding="utf-8"))
    feats = gj["features"]
    specs = [
        ("ab1-footprint", r"academic block (1|i)\b|\bab[\s-]?1\b", OUT_ACAD / "ab1-footprint.glb", "models/academic/ab1-footprint.glb", "ab1"),
        ("ab2-courtyard", r"academic block (2|ii)\b|\bab[\s-]?2\b", OUT_ACAD / "ab2-courtyard.glb", "models/academic/ab2-courtyard.glb", "ab2"),
        ("ab3-academic", r"academic block (3|iii)\b|\bab[\s-]?3\b", OUT_ACAD / "ab3-academic.glb", "models/academic/ab3-academic.glb", "ab3"),
        ("central-library", r"central library", OUT_ACAD / "central-library.glb", "models/academic/central-library.glb", "library"),
        ("auditorium", r"auditorium", OUT_ACAD / "auditorium.glb", "models/academic/auditorium.glb", "auditorium"),
    ]
    models = []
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
        roof_mat = 1 if kind in ("ab1", "auditorium") else 0
        b.footprint_prism(local, h, 0, roof_mat, 1)
        if kind == "ab1":
            b.box(0, 0.0, h + 2.2, 0.0, 14.0, 4.4, 10.0)
            b.box(1, 0.0, h + 4.8, 0.0, 15.2, 0.8, 11.2)
        elif kind == "ab2":
            b.box(1, -12.0, h + 1.8, 0.0, 6.2, 3.6, 6.2)
            b.box(1, 12.0, h + 1.8, 0.0, 6.2, 3.6, 6.2)
        elif kind == "ab3":
            for sx in (-12, -4, 4, 12):
                b.box(2, float(sx), h + 0.9, 0.0, 5.2, 0.3, 10.0)
        elif kind == "library":
            b.cylinder(0, 0.0, h, 0.0, 7.5, 2.2, 20)
            b.cylinder(3, 0.0, h + 2.2, 0.0, 6.8, 2.6, 20)
        elif kind == "auditorium":
            b.box(1, 0.0, h + 1.6, 0.0, 18.0, 2.6, 12.0)

        size_b, verts, tris = b.write(out_path)
        models.append({
            "id": f["properties"].get("id", slug),
            "name": f["properties"].get("name", slug),
            "file": rel_file,
            "enabled": False,
            "centerLocal": {"x": round(cx, 2), "z": round(cz, 2)},
            "heightM": h,
            "bytes": size_b,
            "vertices": verts,
            "triangles": tris,
            "status": "offline-verified-osm-glb (procedural hero active by default)",
            "license": "Original AmritaVerse asset (OSM ODbL footprint provenance)",
        })

    # Aquatic Pavilion original landmark GLB (metric Y-up)
    pb = GlbBuilder("pool-pavilion")
    pb.box(0, 0.0, 2.0, 0.0, 34.0, 4.0, 6.2)
    pb.box(4, 0.0, 4.35, 0.4, 36.0, 0.7, 7.8)
    pb.box(1, 0.0, 4.88, 0.2, 34.0, 0.4, 5.4)
    p_path = OUT_LAND / "pool-pavilion.glb"
    p_size, p_verts, p_tris = pb.write(p_path)
    models.append({
        "id": "landmark/pool-pavilion",
        "name": "Amrita Aquatic Pavilion",
        "file": "models/landmarks/pool-pavilion.glb",
        "enabled": False,
        "centerLocal": {"x": 0.0, "z": 0.0},
        "heightM": 5.1,
        "bytes": p_size,
        "vertices": p_verts,
        "triangles": p_tris,
        "status": "offline-verified-original-glb (procedural landmark active by default)",
        "license": "Original AmritaVerse asset",
    })

    MANIFEST.write_text(json.dumps({"version": "5.3.0", "models": models}, indent=2) + "\n", encoding="utf-8")
    print(f"Exported {len(models)} binary glTF 2.0 (.glb) assets -> {MANIFEST.relative_to(ROOT)}")
    for m in models:
        print(f"  {m['file']}: {m['bytes']} B ({m['vertices']} verts, {m['triangles']} tris)")


if __name__ == "__main__":
    main()
