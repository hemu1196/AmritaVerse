#!/usr/bin/env python3
"""
AmritaVerse v9.2 — Campus Reality: Complete Multi-Material Landmark GLB Builder.

Authors 5 distinct, full-envelope, exact-OSM-footprint architectural GLBs using
our pure-Python modular PBR engine (pipeline/arch_kit.py, zero Blender runtime
required):
  1. public/models/academic/central-library-complete.glb  (way/380702790)
  2. public/models/academic/asb-complete.glb              (way/380829759)
  3. public/models/academic/cir-complete.glb              (way/380829757)
  4. public/models/academic/auditorium-complete.glb       (way/380829758)
  5. public/models/landmarks/main-canteen-complete.glb    (way/546394562)

Each asset uses exact local metric coordinates (origin 10.9036, 76.8997; X east,
Z south, Y up), verified outward CCW winding, real recessed window bays with
sills, floor cornice bands, parapets, and landmark-specific roofs/crowns.

Also emits exact manifest.json metadata JSON to stdout so entries match disk.
License: Original AmritaVerse assets (MIT). Footprints: © OSM contributors (ODbL).
"""
import json
import math
from pathlib import Path

from arch_kit import (
    ArchMesh,
    MAT_CONCRETE,
    MAT_COPPER,
    MAT_CREAM,
    MAT_DARK,
    MAT_GLASS,
    MAT_GOLD,
    MAT_METAL,
    MAT_PEACH,
    MAT_SILVER,
    MAT_SOLAR,
    MAT_TERRA,
    MAT_WHITE,
    png_copper_patina,
    png_solar_grid,
    png_standing_seam,
    png_terracotta,
    write_glb,
)

ROOT = Path(__file__).resolve().parent.parent
SNAP = ROOT / "public" / "geojson" / "amrita-osm-snapshot.json"
MANIFEST = ROOT / "public" / "models" / "manifest.json"

ORIGIN_LAT = 10.9036
ORIGIN_LON = 76.8997
EARTH_R = 6_371_008.8


def proj(lat: float, lon: float) -> tuple[float, float]:
    x = math.radians(lon - ORIGIN_LON) * EARTH_R * math.cos(math.radians(ORIGIN_LAT))
    z = -math.radians(lat - ORIGIN_LAT) * EARTH_R
    return x, z


def signed_area(pts: list[tuple[float, float]]) -> float:
    return 0.5 * sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))


def ear_clip_xz(poly: list[tuple[float, float]]) -> list[tuple[int, int, int]]:
    """Simple robust ear-clipping triangulation for CCW polygons in XZ plane."""
    n = len(poly)
    if n < 3:
        return []
    # Work in CCW math plane (u = x, v = -z so standard CCW => +Y normal)
    pts2 = [(p[0], -p[1]) for p in poly]
    if signed_area(pts2) < 0:
        idxs = list(reversed(range(n)))
    else:
        idxs = list(range(n))

    def cross(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

    def in_tri(p, a, b, c):
        c1 = cross(a, b, p)
        c2 = cross(b, c, p)
        c3 = cross(c, a, p)
        return c1 >= -1e-6 and c2 >= -1e-6 and c3 >= -1e-6

    tris = []
    guard = 0
    while len(idxs) > 3 and guard < n * n * 4:
        guard += 1
        clipped = False
        m = len(idxs)
        for i in range(m):
            ia, ib, ic = idxs[(i - 1) % m], idxs[i], idxs[(i + 1) % m]
            a, b, c = pts2[ia], pts2[ib], pts2[ic]
            if cross(a, b, c) <= 1e-6:
                continue
            if any(in_tri(pts2[k], a, b, c) for k in idxs if k not in (ia, ib, ic)):
                continue
            tris.append((ia, ib, ic))
            idxs.pop(i)
            clipped = True
            break
        if not clipped:
            break
    if len(idxs) == 3:
        tris.append((idxs[0], idxs[1], idxs[2]))
    return tris


def poly_centroid(pts: list[tuple[float, float]]) -> tuple[float, float]:
    cx = sum(p[0] for p in pts) / len(pts)
    cz = sum(p[1] for p in pts) / len(pts)
    return cx, cz


def oriented_box_info(pts: list[tuple[float, float]]):
    cx, cz = poly_centroid(pts)
    best_l = -1.0
    best_ang = 0.0
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        l = math.hypot(b[0] - a[0], b[1] - a[1])
        if l > best_l:
            best_l = l
            best_ang = math.atan2(b[1] - a[1], b[0] - a[0])
    co, si = math.cos(-best_ang), math.sin(-best_ang)
    us = [(p[0] - cx) * co - (p[1] - cz) * si for p in pts]
    vs = [(p[0] - cx) * si + (p[1] - cz) * co for p in pts]
    return cx, cz, best_ang, max(us) - min(us), max(vs) - min(vs)


def load_osm_poly(way_num: int) -> list[tuple[float, float]]:
    data = json.loads(SNAP.read_text(encoding="utf-8"))
    for e in data["elements"]:
        if e.get("type") == "way" and e.get("id") == way_num:
            pts = [proj(g["lat"], g["lon"]) for g in e["geometry"][:-1]]
            return pts
    raise ValueError(f"OSM way/{way_num} not found in snapshot")


def orient_box_at(mesh: ArchMesh, x: float, y: float, z: float, w: float, h: float, d: float, yaw: float):
    """Add an oriented box rotated around +Y by `yaw` (radians, X->Z plane)."""
    hx, hy, hz = w * 0.5, h * 0.5, d * 0.5
    co, si = math.cos(yaw), math.sin(yaw)

    def xf(lx, ly, lz):
        return (x + lx * co + lz * si, y + ly, z - lx * si + lz * co)

    p = [
        xf(-hx, -hy, hz), xf(hx, -hy, hz), xf(hx, hy, hz), xf(-hx, hy, hz),
        xf(-hx, -hy, -hz), xf(hx, -hy, -hz), xf(hx, hy, -hz), xf(-hx, hy, -hz),
    ]
    mesh.quad(p[0], p[1], p[2], p[3])
    mesh.quad(p[5], p[4], p[7], p[6])
    mesh.quad(p[1], p[5], p[6], p[2])
    mesh.quad(p[4], p[0], p[3], p[7])
    mesh.quad(p[3], p[2], p[6], p[7])
    mesh.quad(p[4], p[5], p[1], p[0])


def point_in_poly_xz(x: float, z: float, poly: list[tuple[float, float]]) -> bool:
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, zi = poly[i]
        xj, zj = poly[j]
        if ((zi > z) != (zj > z)) and (x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def min_dist_to_edges(x: float, z: float, poly: list[tuple[float, float]]) -> float:
    best = 1e9
    n = len(poly)
    for i in range(n):
        ax, az = poly[i]
        bx, bz = poly[(i + 1) % n]
        dx, dz = bx - ax, bz - az
        l2 = dx * dx + dz * dz
        t = 0.0 if l2 < 1e-12 else max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / l2))
        best = min(best, math.hypot(x - (ax + t * dx), z - (az + t * dz)))
    return best


def rotate_mesh_y(mesh: ArchMesh, yaw: float, oy: float = 0.0):
    """Rotate all vertices & normals in an ArchMesh around +Y by `yaw` and shift Y by `oy`."""
    co, si = math.cos(yaw), math.sin(yaw)
    for vi in range(0, len(mesh.pos), 3):
        lx, ly, lz = mesh.pos[vi], mesh.pos[vi + 1], mesh.pos[vi + 2]
        mesh.pos[vi] = lx * co + lz * si
        mesh.pos[vi + 1] = ly + oy
        mesh.pos[vi + 2] = -lx * si + lz * co
        nx, ny, nz = mesh.norm[vi], mesh.norm[vi + 1], mesh.norm[vi + 2]
        mesh.norm[vi] = nx * co + nz * si
        mesh.norm[vi + 2] = -nx * si + nz * co


def extrude_polygon_envelope(
    pts: list[tuple[float, float]],
    height: float,
    floors: int,
    wall_mesh: ArchMesh,
    roof_mesh: ArchMesh,
    trim_mesh: ArchMesh,
    parapet_mesh: ArchMesh,
    glass_mesh: ArchMesh,
    sill_mesh: ArchMesh,
    fin_mesh: ArchMesh | None = None,
    bay_width: float = 4.2,
    fin_every: int = 0,
    continuous_glazing: bool = False,
    parapet_h: float = 0.85,
):
    """Extrude exact polygon footprint with floor bands, sills, recessed glazing, parapets & optional fins."""
    n = len(pts)
    # Determine outward normal sign: in XZ plane with (x, z), if signed_area > 0 (CW in math), adjust
    sa = signed_area([(p[0], -p[1]) for p in pts])
    ccw_pts = list(reversed(pts)) if sa < 0 else list(pts)

    # Walls + per-edge architectural articulation
    floor_h = height / floors
    for i in range(n):
        a = ccw_pts[i]
        b = ccw_pts[(i + 1) % n]
        dx, dz = b[0] - a[0], b[1] - a[1]
        length = math.hypot(dx, dz)
        if length < 0.2:
            continue
        ux, uz = dx / length, dz / length
        # Outward normal for CCW polygon in (x, -z) => (dz/L, -dx/L) in (x, z)
        nx, nz = -uz, ux
        yaw = math.atan2(-dz, dx)
        mx, mz = (a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5

        # Solid wall face (outward CCW)
        wall_mesh.quad(
            (a[0], 0.0, a[1]), (b[0], 0.0, b[1]),
            (b[0], height, b[1]), (a[0], height, a[1]),
        )
        # Concrete plinth skirt
        orient_box_at(sill_mesh, mx + nx * 0.08, 0.35, mz + nz * 0.08, length + 0.14, 0.7, 0.24, yaw)
        # Floor cornice bands
        for fl in range(1, floors):
            fy = fl * floor_h
            orient_box_at(trim_mesh, mx + nx * 0.12, fy, mz + nz * 0.12, length + 0.22, 0.30, 0.36, yaw)
        # Roof parapet + terracotta coping cap
        orient_box_at(trim_mesh, mx + nx * 0.08, height + parapet_h * 0.5, mz + nz * 0.08, length + 0.22, parapet_h, 0.34, yaw)
        orient_box_at(parapet_mesh, mx + nx * 0.10, height + parapet_h + 0.12, mz + nz * 0.10, length + 0.32, 0.24, 0.48, yaw)

        # Glazing bays
        if length >= 3.2:
            if continuous_glazing:
                win_w = length - 1.2
                for fl in range(floors):
                    wy = fl * floor_h + floor_h * 0.54
                    orient_box_at(glass_mesh, mx + nx * 0.06, wy, mz + nz * 0.06, win_w, floor_h * 0.46, 0.14, yaw)
                    orient_box_at(sill_mesh, mx + nx * 0.16, wy - floor_h * 0.25, mz + nz * 0.16, win_w + 0.2, 0.14, 0.32, yaw)
                    # Regular curtain-wall vertical mullions
                    m_cnt = max(2, int(win_w / 3.2))
                    for mi in range(m_cnt + 1):
                        dist_u = -win_w * 0.5 + (mi / m_cnt) * win_w
                        fx = mx + ux * dist_u + nx * 0.14
                        fz = mz + uz * dist_u + nz * 0.14
                        orient_box_at(trim_mesh, fx, wy, fz, 0.18, floor_h * 0.52, 0.24, yaw)
            else:
                bays = max(1, int((length - 1.4) / bay_width))
                step = (length - 1.0) / bays
                w_bay = min(2.4, step * 0.58)
                for bi in range(bays):
                    u = -length * 0.5 + 0.5 + (bi + 0.5) * step
                    bx = mx + ux * u
                    bz = mz + uz * u
                    for fl in range(floors):
                        wy = fl * floor_h + floor_h * 0.54
                        # Frame + dark glazing + projecting sill
                        orient_box_at(trim_mesh, bx + nx * 0.08, wy, bz + nz * 0.08, w_bay + 0.32, floor_h * 0.54, 0.18, yaw)
                        orient_box_at(glass_mesh, bx + nx * 0.15, wy, bz + nz * 0.15, w_bay, floor_h * 0.44, 0.10, yaw)
                        orient_box_at(sill_mesh, bx + nx * 0.22, wy - floor_h * 0.28, bz + nz * 0.22, w_bay + 0.46, 0.14, 0.34, yaw)
                    if fin_mesh is not None and fin_every > 0 and (bi % fin_every == 0):
                        fx = bx - ux * (step * 0.5) + nx * 0.36
                        fz = bz - uz * (step * 0.5) + nz * 0.36
                        orient_box_at(fin_mesh, fx, height * 0.5, fz, 0.26, height + 0.6, 0.72, yaw)

    # Exact flat roof slab triangulated from real polygon
    tris = ear_clip_xz(ccw_pts)
    for ia, ib, ic in tris:
        a, b, c = ccw_pts[ia], ccw_pts[ib], ccw_pts[ic]
        roof_mesh.tri((a[0], height, a[1]), (b[0], height, b[1]), (c[0], height, c[1]), force_up=True)


def add_manifest_entry(entry: dict):
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    models = data["models"]
    # Replace matching ID in-place or prepend
    for i, m in enumerate(models):
        if m["id"] == entry["id"]:
            models[i] = entry
            break
    else:
        models.insert(0, entry)
    MANIFEST.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def disable_manifest_id(asset_id: str, reason: str):
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    for m in data["models"]:
        if m["id"] == asset_id:
            m["enabled"] = False
            m["status"] = reason
    MANIFEST.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def build_all():
    built = []

    # 1. Central Library (way/380702790, 43-vertex exact polygon + iconic copper dome!)
    lib_id, lib_way = "way/380702790", 380702790
    lib_pts = load_osm_poly(lib_way)
    cx, cz = poly_centroid(lib_pts)
    rel_pts = [(p[0] - cx, p[1] - cz) for p in lib_pts]
    h = 14.0
    wall, roof, trim, para, glass, sill = ArchMesh(MAT_CREAM), ArchMesh(MAT_CONCRETE), ArchMesh(MAT_WHITE), ArchMesh(MAT_TERRA, True), ArchMesh(MAT_GLASS), ArchMesh(MAT_CONCRETE)
    copper, gold, dark = ArchMesh(MAT_COPPER, True), ArchMesh(MAT_GOLD), ArchMesh(MAT_DARK)
    extrude_polygon_envelope(rel_pts, h, 3, wall, roof, trim, para, glass, sill, bay_width=4.4)
    # Iconic copper dome centered cleanly inside the 43-vertex envelope
    r = 12.2
    trim.cylinder(0, h + 0.3, 0, r * 1.13, r * 1.11, 0.6, segs=28)
    wall.cylinder(0, h + 1.6, 0, r * 1.07, r * 1.05, 2.2, segs=28)
    trim.cylinder(0, h + 2.8, 0, r * 1.13, r * 1.10, 0.35, segs=28)
    for i in range(16):
        a = (i / 16) * math.tau
        trim.box(math.cos(a) * r * 1.08, h + 1.65, math.sin(a) * r * 1.08, 0.44, 2.1, 0.44)
        am = a + math.pi / 16
        glass.box(math.cos(am) * r * 1.05, h + 1.7, math.sin(am) * r * 1.05, 1.18, 1.05, 1.18)
    copper.ribbed_dome(0, h + 2.9, 0, r * 1.03, r * 0.58, segs=28, rings=10)
    top_y = h + 2.9 + r * 0.58
    trim.cylinder(0, top_y + 0.35, 0, 2.1, 1.9, 0.72, segs=16)
    glass.cylinder(0, top_y + 1.05, 0, 1.5, 1.5, 0.78, segs=16)
    copper.ribbed_dome(0, top_y + 1.4, 0, 1.9, 1.05, segs=16, rings=6)
    gold.cylinder(0, top_y + 2.85, 0, 0.42, 0.08, 1.85, segs=12)
    out = ROOT / "public/models/academic/central-library-complete.glb"
    sz, v, t = write_glb([wall, roof, trim, para, glass, sill, copper, gold, dark],
                         {"copper": png_copper_patina(), "terracotta": png_terracotta(9201)}, out, ROOT)
    built.append((lib_id, "academic/central-library-complete", "Central Library — Complete 43-Vertex Envelope & Copper Dome",
                  "models/academic/central-library-complete.glb", lib_pts, cx, cz, top_y + 3.8, sz, v, t,
                  "complete library envelope with embedded copper patina & terracotta PNGs"))

    # 2. Amrita School of Business (way/380829759, 8-vert exact polygon + brise-soleil fins + solar!)
    asb_id, asb_way = "way/380829759", 380829759
    asb_pts = load_osm_poly(asb_way)
    cx, cz, ang, bw, bd = oriented_box_info(asb_pts)
    rel_pts = [(p[0] - cx, p[1] - cz) for p in asb_pts]
    h = 15.2
    wall, roof, trim, para, glass, sill, fins, solar = (
        ArchMesh(MAT_PEACH), ArchMesh(MAT_CONCRETE), ArchMesh(MAT_WHITE), ArchMesh(MAT_TERRA, True),
        ArchMesh(MAT_GLASS), ArchMesh(MAT_CONCRETE), ArchMesh(MAT_CREAM), ArchMesh(MAT_SOLAR, True),
    )
    extrude_polygon_envelope(rel_pts, h, 4, wall, roof, trim, para, glass, sill, fin_mesh=fins, bay_width=4.0, fin_every=1)
    # Rooftop photovoltaic solar array rows centered cleanly across ASB's safe OBB interior
    co, si = math.cos(ang), math.sin(ang)
    ico, isi = math.cos(-ang), math.sin(-ang)
    us = [p[0] * ico - p[1] * isi for p in rel_pts]
    vs = [p[0] * isi + p[1] * ico for p in rel_pts]
    u_min, u_max = min(us) + 4.5, max(us) - 4.5
    v_min, v_max = min(vs) + 4.2, max(vs) - 4.2
    u_step, v_step = 6.2, 4.8
    u = u_min + 1.5
    while u <= u_max - 1.5:
        v = v_min + 1.2
        while v <= v_max - 1.2:
            sx, sz_p = u * co - v * si, u * si + v * co
            if point_in_poly_xz(sx, sz_p, rel_pts) and min_dist_to_edges(sx, sz_p, rel_pts) >= 3.6:
                orient_box_at(solar, sx, h + 0.56, sz_p, 4.5, 0.14, 2.2, -ang)
                orient_box_at(trim, sx, h + 0.28, sz_p, 0.24, 0.52, 0.24, -ang)
            v += v_step
        u += u_step
    out = ROOT / "public/models/academic/asb-complete.glb"
    sz, v, t = write_glb([wall, roof, trim, para, glass, sill, fins, solar],
                         {"terracotta": png_terracotta(9202), "solar": png_solar_grid()}, out, ROOT)
    built.append((asb_id, "academic/asb-complete", "Amrita School of Business — Brise-Soleil Envelope & Solar Array",
                  "models/academic/asb-complete.glb", asb_pts, cx, cz, h + 1.2, sz, v, t,
                  "distinct vertical concrete fins, sandstone/peach masonry & embedded solar PNG"))

    # 3. Corporate and Industry Relations (way/380829757, 20-vert exact polygon + glazed atrium!)
    cir_id, cir_way = "way/380829757", 380829757
    cir_pts = load_osm_poly(cir_way)
    cx, cz, ang, bw, bd = oriented_box_info(cir_pts)
    rel_pts = [(p[0] - cx, p[1] - cz) for p in cir_pts]
    h = 14.8
    wall, roof, trim, para, glass, sill, silver, gold = (
        ArchMesh(MAT_WHITE), ArchMesh(MAT_CONCRETE), ArchMesh(MAT_CREAM), ArchMesh(MAT_TERRA, True),
        ArchMesh(MAT_GLASS), ArchMesh(MAT_CONCRETE), ArchMesh(MAT_SILVER), ArchMesh(MAT_GOLD),
    )
    extrude_polygon_envelope(rel_pts, h, 4, wall, roof, trim, para, glass, sill, continuous_glazing=True)
    # Central pitched glazed skylight atrium aligned dead-parallel to CIR's footprint angle (-ang)
    aw, ad, arise = 26.0, 14.5, 4.0
    ayaw = -ang
    atrium_glass = ArchMesh(MAT_GLASS)
    atrium_trim = ArchMesh(MAT_CREAM)
    atrium_sill = ArchMesh(MAT_CONCRETE)
    atrium_sill.box(0, 0.3, 0, aw + 2.4, 0.6, ad + 2.4)
    atrium_trim.box(0, 0.85, 0, aw + 1.4, 0.62, ad + 1.4)
    atrium_glass.pitched_skylight(0, 1.15, 0, aw, ad, arise)
    silver.box(0, 1.15 + arise + 0.14, 0, aw + 0.5, 0.32, 0.36)
    for k in range(7):
        mx = -aw * 0.48 + (k / 6) * (aw * 0.96)
        silver.box(mx, 1.15 + arise * 0.52, ad * 0.25, 0.22, 0.22, ad * 0.54)
        silver.box(mx, 1.15 + arise * 0.52, -ad * 0.25, 0.22, 0.22, ad * 0.54)
    for sx in (-aw * 0.5, aw * 0.5):
        for sz_p in (-ad * 0.5, ad * 0.5):
            gold.cylinder(sx, 2.0, sz_p, 0.22, 0.05, 0.6, segs=8)
    for am in (atrium_glass, atrium_trim, atrium_sill, silver, gold):
        rotate_mesh_y(am, ayaw, oy=h)
    out = ROOT / "public/models/academic/cir-complete.glb"
    sz, v, t = write_glb([wall, roof, trim, para, glass, sill, atrium_glass, atrium_trim, atrium_sill, silver, gold],
                         {"terracotta": png_terracotta(9203)}, out, ROOT)
    built.append((cir_id, "academic/cir-complete", "CIR — Corporate Curtain-Wall Envelope & Pitched Skylight Atrium",
                  "models/academic/cir-complete.glb", cir_pts, cx, cz, h + arise + 2.2, sz, v, t,
                  "complete 20-vertex corporate envelope with continuous mullioned glazing & atrium"))

    # 4. Auditorium (way/380829758, 4-vert exact polygon + ribbed standing-seam barrel vault!)
    aud_id, aud_way = "way/380829758", 380829758
    aud_pts = load_osm_poly(aud_way)
    cx, cz, ang, bw, bd = oriented_box_info(aud_pts)
    rel_pts = [(p[0] - cx, p[1] - cz) for p in aud_pts]
    h = 12.2
    wall, roof, trim, para, glass, sill, metal, silver, dark = (
        ArchMesh(MAT_CREAM), ArchMesh(MAT_CONCRETE), ArchMesh(MAT_WHITE), ArchMesh(MAT_TERRA, True),
        ArchMesh(MAT_GLASS), ArchMesh(MAT_CONCRETE), ArchMesh(MAT_METAL, True), ArchMesh(MAT_SILVER), ArchMesh(MAT_DARK),
    )
    extrude_polygon_envelope(rel_pts, h, 2, wall, roof, trim, para, glass, sill, bay_width=5.4, fin_mesh=trim, fin_every=1)
    # Build aligned standing-seam barrel vault along long axis
    span_x = bd * 0.94
    len_z = bw * 0.95
    rise_y = 6.2
    co, si = math.cos(-ang), math.sin(-ang)
    # Add barrel vault in oriented space using rotated vertices directly
    vault_local = ArchMesh(MAT_METAL, True)
    vault_local.barrel_vault(0, 0, 0, span_x, len_z, rise_y, segs=22)
    # Rotate local Z -> along `ang` in XZ plane (yaw = Math.PI/2 - ang)
    vyaw = math.pi * 0.5 - ang
    vco, vsi = math.cos(vyaw), math.sin(vyaw)
    for vi in range(0, len(vault_local.pos), 3):
        lx, ly, lz = vault_local.pos[vi], vault_local.pos[vi + 1], vault_local.pos[vi + 2]
        vault_local.pos[vi] = lx * vco + lz * vsi
        vault_local.pos[vi + 1] = h + 0.35 + ly
        vault_local.pos[vi + 2] = -lx * vsi + lz * vco
        nx, ny, nz = vault_local.norm[vi], vault_local.norm[vi + 1], vault_local.norm[vi + 2]
        vault_local.norm[vi] = nx * vco + nz * vsi
        vault_local.norm[vi + 2] = -nx * vsi + nz * vco
    # Transverse structural ribs + ridge spine
    for k in range(9):
        rz = -len_z * 0.48 + (k / 8) * (len_z * 0.96)
        for s in range(11):
            a_s = ((s + 0.5) / 11) * math.pi
            lx = math.cos(a_s) * (span_x * 0.505)
            ly = h + 0.35 + math.sin(a_s) * (rise_y + 0.22)
            orient_box_at(silver, lx * vco + rz * vsi, ly, -lx * vsi + rz * vco, 0.85, 0.42, 0.72, vyaw)
    orient_box_at(dark, 0, h + 0.35 + rise_y + 0.25, 0, 1.35, 0.55, len_z * 0.78, vyaw)
    out = ROOT / "public/models/academic/auditorium-complete.glb"
    sz, v, t = write_glb([wall, roof, trim, para, glass, sill, vault_local, silver, dark],
                         {"metal": png_standing_seam(), "terracotta": png_terracotta(9204)}, out, ROOT)
    built.append((aud_id, "academic/auditorium-complete", "Auditorium — Monumental Pilaster Hall & Ribbed Barrel Vault",
                  "models/academic/auditorium-complete.glb", aud_pts, cx, cz, h + rise_y + 1.0, sz, v, t,
                  "complete hall with standing-seam barrel vault PNG & structural ribs"))

    # 5. Main Canteen (way/546394562, 10-vert exact polygon + Mangalore terracotta hipped roof!)
    can_id, can_way = "way/546394562", 546394562
    can_pts = load_osm_poly(can_way)
    cx, cz, ang, bw, bd = oriented_box_info(can_pts)
    rel_pts = [(p[0] - cx, p[1] - cz) for p in can_pts]
    h = 6.2
    wall, roof, trim, para, glass, sill, terra = (
        ArchMesh(MAT_CREAM), ArchMesh(MAT_CONCRETE), ArchMesh(MAT_WHITE), ArchMesh(MAT_TERRA, True),
        ArchMesh(MAT_GLASS), ArchMesh(MAT_CONCRETE), ArchMesh(MAT_TERRA, True),
    )
    extrude_polygon_envelope(rel_pts, h, 1, wall, roof, trim, para, glass, sill, continuous_glazing=True, parapet_h=0.45)
    # Overhanging Mangalore terracotta hipped canopy + raised glazed clerestory monitor lantern
    hl = ArchMesh(MAT_TERRA, True)
    lantern_glass = ArchMesh(MAT_GLASS)
    lantern_trim = ArchMesh(MAT_CREAM)
    lantern_cap = ArchMesh(MAT_TERRA, True)
    hl.hip_roof(0, 0, 0, bw + 2.6, bd + 2.6, 3.4, bw * 0.48, uv_tile=2.6)
    lw, ld = bw * 0.42, bd * 0.32
    lantern_trim.box(0, 3.15, 0, lw + 0.4, 0.95, ld + 0.4)
    lantern_glass.box(0, 3.22, 0, lw + 0.56, 0.52, ld + 0.56)
    lantern_cap.hip_roof(0, 3.60, 0, lw + 1.5, ld + 1.5, 1.35, lw * 0.42, uv_tile=1.6)
    for cm in (hl, lantern_glass, lantern_trim, lantern_cap):
        rotate_mesh_y(cm, -ang, oy=h + 0.35)
    out = ROOT / "public/models/landmarks/main-canteen-complete.glb"
    sz, v, t = write_glb([wall, roof, trim, para, glass, sill, hl, lantern_glass, lantern_trim, lantern_cap],
                         {"terracotta": png_terracotta(9205)}, out, ROOT)
    built.append((can_id, "landmark/main-canteen-complete", "Main Canteen — Shaded Dining Hall & Mangalore Hipped Roof",
                  "models/landmarks/main-canteen-complete.glb", can_pts, cx, cz, h + 5.3, sz, v, t,
                  "complete dining hall envelope with embedded terracotta clay-tile PNG & hipped clerestory lantern"))

    # Disable superseded crown/vault/atrium GLBs cleanly so ZERO duplicate geometry exists!
    disable_manifest_id("academic/library-crown", "superseded-by academic/central-library-complete")
    disable_manifest_id("academic/auditorium-vault", "superseded-by academic/auditorium-complete")
    disable_manifest_id("academic/cir-atrium", "superseded-by academic/cir-complete")

    for osm_id, asset_id, name, rel_file, pts, cx, cz, top_h, sz, v, t, status in built:
        add_manifest_entry({
            "id": asset_id,
            "name": name,
            "file": rel_file,
            "enabled": True,
            "buildingId": osm_id,
            "replacesNames": [f"building-shell-{osm_id}", f"building-details-{osm_id}"],
            "footprint": [[round(p[0], 3), round(p[1], 3)] for p in pts],
            "centerLocal": {"x": round(cx, 2), "z": round(cz, 2)},
            "rotationY": 0.0,
            "heightM": round(top_h, 2),
            "bytes": sz,
            "vertices": v,
            "triangles": t,
            "status": f"live-integrated ({status})",
            "license": "Original AmritaVerse asset (MIT; OSM ODbL footprint)",
        })

    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    data["version"] = "9.2.0"
    MANIFEST.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"\nUpdated manifest.json -> v9.2.0 with {len(built)} new complete landmark GLBs!")


if __name__ == "__main__":
    build_all()
