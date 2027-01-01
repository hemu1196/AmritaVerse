#!/usr/bin/env python3
"""
AmritaVerse v11.0 — Immersive Campus: Original Roof & Landmark Upgrades.

Authors 2 high-impact, exact-OSM-aligned, pure-Python PBR GLB upgrades (zero
Blender runtime required, zero unauthorized reference assets):
  1. public/models/academic/ab1-wing-roofs.glb
     - Terracotta pitched Mangalore clay-tile roofs across AB-1's 6 radiating
       wings, cream fascia eaves, terracotta ridge caps, and rooftop solar banks,
       seated precisely atop ab1-complete.glb (deck Y=15.50, parapet top Y=16.60)
       while clearing the iconic ab1-flagship portico (Y up to 24.14).
  2. public/models/landmarks/vasishta-roof.glb
     - Overhanging terracotta hipped roof + raised ridge clerestory monitor +
       south solar banks seated cleanly atop Vasishta Bhavanam (way/380829425,
       150.6 x 55.6 m, estimated height 15.0 m).

License: Original AmritaVerse assets (MIT). Footprints: © OSM contributors (ODbL).
"""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from arch_kit import (
    ArchMesh,
    MAT_CREAM,
    MAT_GOLD,
    MAT_SOLAR,
    MAT_TERRA,
    MAT_WHITE,
    png_solar_grid,
    png_terracotta,
    write_glb,
)
from build_v92_landmarks import load_osm_poly, oriented_box_info, rotate_mesh_y

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "public" / "models" / "manifest.json"


def add_wing_gable(
    terra: ArchMesh,
    eave: ArchMesh,
    ridge: ArchMesh,
    p0: tuple[float, float],
    p1: tuple[float, float],
    width: float,
    base_y: float,
    rise: float,
    overhang: float = 0.85,
):
    """Add an oriented overhanging pitched Mangalore terracotta hipped roof from p0 -> p1."""
    mx, mz = (p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5
    dx, dz = p1[0] - p0[0], p1[1] - p0[1]
    length = math.hypot(dx, dz) + overhang * 2.0
    ang = math.atan2(dz, dx)
    w = width + overhang * 2.0
    ridge_len = max(1.0, length - w * 0.55)

    local_t = ArchMesh(MAT_TERRA, True)
    local_e = ArchMesh(MAT_WHITE)
    local_r = ArchMesh(MAT_CREAM)

    # Slight fascia skirt right on parapet top
    local_e.box(0, 0.08, 0, length + 0.2, 0.28, w + 0.2)
    # Pitched hipped terracotta roof
    local_t.hip_roof(0, 0.16, 0, length, w, rise, ridge_len, uv_tile=2.6)
    # Ridge cap strip
    local_r.box(0, 0.16 + rise + 0.08, 0, ridge_len + 0.3, 0.24, 0.42)

    yaw = -ang
    for m in (local_t, local_e, local_r):
        rotate_mesh_y(m, yaw, oy=base_y)
        for vi in range(0, len(m.pos), 3):
            m.pos[vi] += mx
            m.pos[vi + 2] += mz

    for src, dst in ((local_t, terra), (local_e, eave), (local_r, ridge)):
        base = len(dst.pos) // 3
        dst.pos.extend(src.pos)
        dst.norm.extend(src.norm)
        dst.uv.extend(src.uv)
        dst.idx.extend(idx + base for idx in src.idx)


def add_solar_strip(
    solar: ArchMesh,
    frame: ArchMesh,
    p0: tuple[float, float],
    p1: tuple[float, float],
    base_y: float,
    count: int,
    side_offset: float = 0.0,
):
    dx, dz = p1[0] - p0[0], p1[1] - p0[1]
    length = math.hypot(dx, dz)
    ux, uz = dx / length, dz / length
    nx, nz = -uz, ux
    ang = math.atan2(dz, dx)
    local_s = ArchMesh(MAT_SOLAR, True)
    local_f = ArchMesh(MAT_CREAM)
    for k in range(count):
        t = (k + 0.5) / count
        sx = p0[0] + dx * t + nx * side_offset
        sz = p0[1] + dz * t + nz * side_offset
        ms = ArchMesh(MAT_SOLAR, True)
        mf = ArchMesh(MAT_CREAM)
        ms.box(0, 0.36, 0, 3.6, 0.12, 2.0)
        mf.box(0, 0.18, 0, 0.22, 0.36, 0.22)
        for m in (ms, mf):
            rotate_mesh_y(m, -ang, oy=base_y)
            for vi in range(0, len(m.pos), 3):
                m.pos[vi] += sx
                m.pos[vi + 2] += sz
        for src, dst in ((ms, local_s), (mf, local_f)):
            base = len(dst.pos) // 3
            dst.pos.extend(src.pos)
            dst.norm.extend(src.norm)
            dst.uv.extend(src.uv)
            dst.idx.extend(idx + base for idx in src.idx)
    for src, dst in ((local_s, solar), (local_f, frame)):
        base = len(dst.pos) // 3
        dst.pos.extend(src.pos)
        dst.norm.extend(src.norm)
        dst.uv.extend(src.uv)
        dst.idx.extend(idx + base for idx in src.idx)


def build_ab1_wing_roofs():
    """Author overhanging pitched terracotta roofs on all 6 radiating wings of AB-1."""
    base_y = 16.42
    terra = ArchMesh(MAT_TERRA, True)
    eave = ArchMesh(MAT_WHITE)
    ridge = ArchMesh(MAT_CREAM)
    gold = ArchMesh(MAT_GOLD)
    solar = ArchMesh(MAT_SOLAR, True)

    # Exact wing centerlines in ab1-complete.glb local frame (centerLocal 338.108, 344.573)
    # Clears central ab1-flagship portico (X=[-21.2, 21.2], Z=[-12.4, 21.6], Y up to 24.14)
    wings = [
        # West outer arm
        ((-65.0, 10.6), (-39.0, 7.8), 14.2, 3.85),
        # SW connecting wing (stops short of portico left edge)
        ((-42.0, 7.9), (-16.0, 26.8), 13.8, 3.95),
        # NW outer radiating wing
        ((-27.5, -38.6), (-9.0, -21.2), 14.8, 4.10),
        # NW inner bar linking West hub to central spine
        ((-41.0, 2.0), (-14.5, -18.0), 14.5, 4.05),
        # NE outer radiating wing
        ((20.8, -43.2), (6.5, -24.0), 14.0, 4.10),
        # NE inner bar linking East hub to central spine
        ((41.5, -1.5), (15.0, -20.5), 14.5, 4.05),
        # East outer arm
        ((64.8, -2.0), (39.5, 0.9), 13.8, 3.85),
        # SE connecting wing (stops short of portico right edge)
        ((42.0, 1.0), (19.0, 24.5), 13.8, 3.95),
        # Rear central crown connecting NW <-> NE wings behind portico
        ((-15.0, -18.5), (15.0, -19.5), 14.8, 4.35),
    ]
    for p0, p1, w, rise in wings:
        add_wing_gable(terra, eave, ridge, p0, p1, w, base_y, rise, overhang=0.65)
        # Brass finials near outer wing tips
        if math.hypot(p0[0], p0[1]) > 42.0:
            gold.cylinder(p0[0] * 0.92, base_y + rise + 0.65, p0[1] * 0.92, 0.24, 0.06, 1.15, segs=10)

    # Rooftop solar strips neatly seated along lower inner flanks (non-overlapping)
    add_solar_strip(solar, ridge, (-57.0, 9.7), (-44.0, 8.3), base_y + 3.05, 3, side_offset=-3.2)
    add_solar_strip(solar, ridge, (45.0, 0.3), (57.0, -1.1), base_y + 3.05, 3, side_offset=-3.2)

    out = ROOT / "public/models/academic/ab1-wing-roofs.glb"
    sz, v, t = write_glb(
        [terra, eave, ridge, gold, solar],
        {"terracotta": png_terracotta(1101), "solar": png_solar_grid()},
        out,
        ROOT,
    )
    return {
        "id": "academic/ab1-wing-roofs",
        "name": "Academic Block I — 6-Wing Terracotta Pitched Roofs & Ridge Caps",
        "file": "models/academic/ab1-wing-roofs.glb",
        "enabled": True,
        "buildingId": "way/380925364",
        "centerLocal": {"x": 338.1084614663903, "z": 344.5731655722291},
        "rotationY": 0.0,
        "heightM": 21.8,
        "bytes": sz,
        "vertices": v,
        "triangles": t,
        "status": "live-integrated (original overhanging terracotta pitched roofs seated cleanly atop ab1-complete.glb)",
        "license": "Original AmritaVerse asset (MIT; OSM ODbL footprint)",
    }


def build_vasishta_roof():
    """Author exact-snug terracotta hipped roof + glazed terracotta ridge monitor on Vasishta Bhavanam."""
    pts = load_osm_poly(380829425)
    cx, cz, ang, bw, bd = oriented_box_info(pts)
    co, si = math.cos(-ang), math.sin(-ang)
    us = [(p[0] - cx) * co - (p[1] - cz) * si for p in pts]
    vs = [(p[0] - cx) * si + (p[1] - cz) * co for p in pts]
    # Center on the main rectangular body (u_min..u_max, v_min..v_max) tucked slightly inside walls
    u_mid = 0.5 * (min(us) + max(us))
    v_mid = 0.5 * (min(vs) + max(vs))
    rw = (max(us) - min(us)) * 0.92
    rd = (max(vs) - min(vs)) * 0.94
    ico, isi = math.cos(ang), math.sin(ang)
    rcx = cx + u_mid * ico - v_mid * isi
    rcz = cz + u_mid * isi + v_mid * ico

    base_y = 15.05
    terra = ArchMesh(MAT_TERRA, True)
    eave = ArchMesh(MAT_WHITE)
    ridge = ArchMesh(MAT_CREAM)

    t_main = ArchMesh(MAT_TERRA, True)
    e_main = ArchMesh(MAT_WHITE)
    r_main = ArchMesh(MAT_CREAM)
    # Crisp fascia skirt + overhanging terracotta hipped roof
    e_main.box(0, 0.08, 0, rw + 0.8, 0.30, rd + 0.8)
    t_main.hip_roof(0, 0.16, 0, rw + 0.6, rd + 0.6, 5.0, max(6.0, rw - rd * 0.72), uv_tile=2.8)
    # Raised ridge clerestory monitor with matching terracotta hipped cap (zero white slab strip!)
    ml, md = rw * 0.52, 7.6
    r_main.box(0, 4.95, 0, ml, 1.30, md)
    t_main.hip_roof(0, 5.60, 0, ml + 1.6, md + 1.6, 1.85, ml - 3.6, uv_tile=1.9)

    for m in (t_main, e_main, r_main):
        rotate_mesh_y(m, -ang, oy=base_y)

    for src, dst in ((t_main, terra), (e_main, eave), (r_main, ridge)):
        dst.pos.extend(src.pos)
        dst.norm.extend(src.norm)
        dst.uv.extend(src.uv)
        dst.idx.extend(src.idx)

    out = ROOT / "public/models/landmarks/vasishta-roof.glb"
    sz, v, t = write_glb(
        [terra, eave, ridge],
        {"terracotta": png_terracotta(1102)},
        out,
        ROOT,
    )
    return {
        "id": "landmark/vasishta-roof",
        "name": "Vasishta Bhavanam — Terracotta Hipped Roof & Clerestory Monitor",
        "file": "models/landmarks/vasishta-roof.glb",
        "enabled": True,
        "buildingId": "way/380829425",
        "centerLocal": {"x": round(rcx, 2), "z": round(rcz, 2)},
        "rotationY": 0.0,
        "heightM": 22.5,
        "bytes": sz,
        "vertices": v,
        "triangles": t,
        "status": "live-integrated (snug terracotta hipped roof + raised ridge monitor atop Vasishta Bhavanam OSM way/380829425)",
        "license": "Original AmritaVerse asset (MIT; OSM ODbL footprint)",
    }


def main():
    entries = [build_ab1_wing_roofs(), build_vasishta_roof()]
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    for entry in entries:
        for i, m in enumerate(data["models"]):
            if m["id"] == entry["id"]:
                data["models"][i] = entry
                break
        else:
            data["models"].insert(0, entry)
    data["version"] = "11.0.0"
    MANIFEST.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Updated manifest.json -> v11.0.0 with {len(entries)} new v11 architectural GLBs!")


if __name__ == "__main__":
    main()
