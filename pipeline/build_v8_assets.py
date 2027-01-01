#!/usr/bin/env python3
"""
AmritaVerse v8.0 — High-Fidelity Landmark GLB Builder.

Builds LIVE zero-duplicate architectural crown/vault/atrium GLBs that snap
directly to real OpenStreetMap interior roof anchors via glbLoader.ts:
  1. public/models/academic/central-library-crown.glb  (replaces procedural-library-dome)
  2. public/models/academic/auditorium-vault.glb       (replaces procedural-auditorium-roof)
  3. public/models/academic/cir-atrium.glb             (replaces procedural-cir-atrium)

Uses shared PBR materials and embedded procedural PNG textures from arch_kit.py.
"""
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
    MAT_SILVER,
    MAT_TERRA,
    MAT_WHITE,
    png_copper_patina,
    png_standing_seam,
    png_terracotta,
    write_glb,
)

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "models" / "academic"


def build_library_crown():
    """Unit-radius=12.0m multi-tier ribbed copper dome, clerestory drum & lantern cupola."""
    r = 12.0
    drum = ArchMesh(MAT_CREAM)
    cornice = ArchMesh(MAT_WHITE)
    glass = ArchMesh(MAT_GLASS)
    copper = ArchMesh(MAT_COPPER, has_uv=True)
    dark = ArchMesh(MAT_DARK)
    gold = ArchMesh(MAT_GOLD)

    # Stepped concrete/cream octagonal base plinth + cornice band
    drum.cylinder(0, 0.25, 0, r * 1.14, r * 1.12, 0.5, segs=32)
    drum.cylinder(0, 1.55, 0, r * 1.07, r * 1.05, 2.2, segs=32)
    cornice.cylinder(0, 2.72, 0, r * 1.13, r * 1.10, 0.34, segs=32)

    # 16 arched clerestory glazed bays + cream pilasters around the drum
    for i in range(16):
        a = (i / 16) * math.tau
        px, pz = math.cos(a) * (r * 1.08), math.sin(a) * (r * 1.08)
        cornice.box(px, 1.55, pz, 0.42, 2.1, 0.42)
        am = a + (math.pi / 16)
        gx, gz = math.cos(am) * (r * 1.05), math.sin(am) * (r * 1.05)
        glass.box(gx, 1.62, gz, 1.15, 1.05, 1.15)
        dark.box(gx, 2.15, gz, 1.22, 0.14, 1.22)

    # UV-textured copper hemispherical dome (flattened slightly for classical South Indian library profile)
    dome_h = r * 0.58
    copper.ribbed_dome(0, 2.82, 0, r * 1.03, dome_h, segs=28, rings=10)

    # 16 raised standing ribs hugging the copper dome curve
    for i in range(16):
        a = (i / 16) * math.tau
        for ri in range(6):
            t0 = (ri / 6) * (math.pi * 0.48)
            t1 = ((ri + 1) / 6) * (math.pi * 0.48)
            tm = (t0 + t1) * 0.5
            rr = math.cos(tm) * (r * 1.04)
            yy = 2.82 + math.sin(tm) * (dome_h + 0.14)
            gold.box(math.cos(a) * rr, yy, math.sin(a) * rr, 0.24, 0.24, 0.24)

    # Crowned lantern cupola + brass kalasha finial
    top_y = 2.82 + dome_h
    cornice.cylinder(0, top_y + 0.35, 0, 2.15, 1.95, 0.72, segs=16)
    glass.cylinder(0, top_y + 1.05, 0, 1.55, 1.55, 0.78, segs=16)
    copper.ribbed_dome(0, top_y + 1.42, 0, 1.95, 1.05, segs=16, rings=6)
    gold.cylinder(0, top_y + 2.85, 0, 0.42, 0.08, 1.85, segs=12)

    return write_glb(
        [drum, cornice, glass, copper, dark, gold],
        {"copper": png_copper_patina()},
        OUT_DIR / "central-library-crown.glb",
        ROOT,
    )


def build_auditorium_vault():
    """Unit-normalized 20-seg standing-seam barrel vault with arched glazed gable ends & terracotta eaves.
    Aligned along Z (length = 82 m, span = 30 m). Snaps cleanly onto procedural-auditorium-roof anchor."""
    span_x = 30.0
    length_z = 82.0
    rise_y = 6.2

    metal = ArchMesh(MAT_METAL, has_uv=True)
    terra = ArchMesh(MAT_TERRA, has_uv=True)
    cream = ArchMesh(MAT_CREAM)
    glass = ArchMesh(MAT_GLASS)
    silver = ArchMesh(MAT_SILVER)
    dark = ArchMesh(MAT_DARK)

    # Main 22-segment curved standing-seam metal barrel vault
    metal.barrel_vault(0, 0.1, 0, span_x, length_z, rise_y, segs=22)

    # Raised transverse structural arch ribs (9 arches along length)
    for k in range(9):
        rz = -length_z * 0.48 + (k / 8) * (length_z * 0.96)
        for s in range(12):
            ang = ((s + 0.5) / 12) * math.pi
            rx = math.cos(ang) * (span_x * 0.505)
            ry = 0.1 + math.sin(ang) * (rise_y + 0.22)
            silver.box(rx, ry, rz, 0.85, 0.42, 0.72)

    # Terracotta fascia eaves along both long flanks + cream cornice strip
    for side in (-1, 1):
        terra.box(side * (span_x * 0.5 + 0.85), 0.32, 0, 2.1, 0.62, length_z + 2.4)
        cream.box(side * (span_x * 0.5 + 0.15), -0.02, 0, 0.8, 0.48, length_z + 1.8)

    # Glazed semi-circular gable ends with cream vertical mullions
    for end_z in (-length_z * 0.5, length_z * 0.5):
        for s in range(10):
            ang = ((s + 0.5) / 10) * math.pi
            w_seg = span_x * 0.095
            gh = max(0.6, math.sin(ang) * rise_y * 0.94)
            gx = math.cos(ang) * (span_x * 0.44)
            glass.box(gx, gh * 0.5 + 0.1, end_z, w_seg, gh, 0.28)
            if s % 2 == 0:
                cream.box(gx + w_seg * 0.5, gh * 0.5 + 0.1, end_z, 0.38, gh + 0.2, 0.52)
        # Decorative gable crest rim
        dark.box(0, 0.24, end_z, span_x + 0.4, 0.34, 0.65)

    # Subtle ridge ventilator spine running cleanly along apex
    dark.box(0, rise_y + 0.25, 0, 1.3, 0.55, length_z * 0.72)
    silver.box(0, rise_y + 0.58, 0, 1.65, 0.18, length_z * 0.74)

    return write_glb(
        [metal, terra, cream, glass, silver, dark],
        {"metal": png_standing_seam(), "terracotta": png_terracotta()},
        OUT_DIR / "auditorium-vault.glb",
        ROOT,
    )


def build_cir_atrium():
    """CIR pitched glazed skylight atrium with silver mullions, cream curb & corner finials."""
    w, d, rise = 24.0, 14.0, 3.8
    curb = ArchMesh(MAT_WHITE)
    glass = ArchMesh(MAT_GLASS)
    silver = ArchMesh(MAT_SILVER)
    gold = ArchMesh(MAT_GOLD)
    conc = ArchMesh(MAT_CONCRETE)

    conc.box(0, 0.25, 0, w + 2.4, 0.5, d + 2.4)
    curb.box(0, 0.78, 0, w + 1.4, 0.62, d + 1.4)
    glass.pitched_skylight(0, 1.05, 0, w, d, rise)

    # Ridge beam & silver roof mullions
    silver.box(0, 1.05 + rise + 0.12, 0, w + 0.4, 0.30, 0.34)
    for k in range(7):
        mx = -w * 0.48 + (k / 6) * (w * 0.96)
        silver.box(mx, 1.05 + rise * 0.52, d * 0.25, 0.22, 0.22, d * 0.54)
        silver.box(mx, 1.05 + rise * 0.52, -d * 0.25, 0.22, 0.22, d * 0.54)
    for sx in (-w * 0.5, w * 0.5):
        for sz in (-d * 0.5, d * 0.5):
            curb.box(sx, 1.15, sz, 0.95, 1.15, 0.95)
            gold.cylinder(sx, 1.98, sz, 0.22, 0.05, 0.58, segs=8)

    return write_glb([curb, glass, silver, gold, conc], {}, OUT_DIR / "cir-atrium.glb", ROOT)


if __name__ == "__main__":
    build_library_crown()
    build_auditorium_vault()
    build_cir_atrium()
