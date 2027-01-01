#!/usr/bin/env python3
"""
AmritaVerse v9.0 — Academic Block I Flagship Architectural GLB Builder.

Builds public/models/academic/ab1-flagship.glb matching the exact real-world
dimensions and anchor of AB-1's central white gabled entrance block & portico
in src/scene/hero.ts (centreW = 24.0m, centreD = 22.0m, H = 16.8m, front = +Z).

Features (referenced against owner-supplied AB-1 ground-level photographs):
  - White central architectural volume with deep moulded eaves & cornice band
  - Ground-floor dark glazed atrium recess with warm timber mullions
  - Classical dark grouped portico columns supporting the deep entrance canopy
  - Embedded crisp 'AMRITA VISHWA VIDYAPEETHAM' fascia lettering PNG texture
  - Stepped granite entrance stairs & flanking white classical side-bay columns
  - Floor 2 & 3 recessed dark glazing bays, vertical pilasters & baluster railings
  - Sweeping Mangalore terracotta hipped roof (embedded 256x256 clay-tile PNG)
  - Iconic white triangular central front pediment gable + 7 bronze/gold finials

Metric Y-up, local origin (0,0,0) = centre ground point facing +Z.
Snaps cleanly via userData.anchor & replaces procedural-ab1-portico (zero dupes).
License: Original AmritaVerse asset (MIT).
"""
import io
import json
import math
import struct
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

from arch_kit import (
    ArchMesh,
    MAT_CONCRETE,
    MAT_CREAM,
    MAT_DARK,
    MAT_GLASS,
    MAT_GOLD,
    MAT_TERRA,
    MAT_WHITE,
    png_terracotta,
    shared_pbr_materials,
)

ROOT = Path(__file__).resolve().parent.parent
OUT_AB1 = ROOT / "public" / "models" / "academic" / "ab1-flagship.glb"


def png_ab1_signage() -> bytes:
    """Crisp 1024x128 'AMRITA VISHWA VIDYAPEETHAM' fascia signage texture."""
    w, h = 1024, 128
    img = Image.new("RGB", (w, h), (250, 246, 238))
    d = ImageDraw.Draw(img)
    # Subtle warm gold top/bottom hairline borders
    d.rectangle([0, 0, w, 6], fill=(196, 152, 52))
    d.rectangle([0, h - 6, w, h], fill=(196, 152, 52))
    text = "AMRITA VISHWA VIDYAPEETHAM"
    font = None
    for candidate in (
        "/System/Library/Fonts/Supplemental/Georgia Bold.ttf",
        "/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
    ):
        if Path(candidate).exists():
            try:
                font = ImageFont.truetype(candidate, 52)
                break
            except Exception:
                pass
    if font is None:
        font = ImageFont.load_default()
    bbox = d.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text(((w - tw) * 0.5, (h - th) * 0.5 - 4), text, fill=(68, 22, 26), font=font)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def build_ab1_flagship():
    centre_w = 24.0
    centre_d = 22.0
    h = 16.8
    front_z = centre_d * 0.5  # +11.0
    portico_z = front_z + 4.4  # +15.4
    fascia_y = 7.0
    roof_h = h * 0.34  # 5.71 m

    white = ArchMesh(MAT_WHITE)
    cream = ArchMesh(MAT_CREAM)
    dark = ArchMesh(MAT_DARK)
    glass = ArchMesh(MAT_GLASS, has_uv=True)
    terra = ArchMesh(MAT_TERRA, has_uv=True)
    stone = ArchMesh(MAT_CONCRETE)
    gold = ArchMesh(MAT_GOLD)
    # Custom signage primitive uses material index 12 (appended below!)
    sign = ArchMesh(12, has_uv=True)

    # ---- Central white mass & horizontal floor cornice bands ----
    white.box(0, h * 0.5, 0, centre_w, h, centre_d)
    for fy in (6.1, 10.6, 13.8, h + 0.35):
        ext = 2.6 if fy > h else 0.7
        cream.box(0, fy, 0, centre_w + ext, 0.55 if fy > h else 0.36, centre_d + ext)

    # ---- Ground-floor recessed dark glazed entrance lobby + timber mullions ----
    glass.box(0, 3.0, front_z - 0.15, centre_w * 0.90, 5.8, 0.25)
    for i in range(7):
        mx = -centre_w * 0.42 + (i * centre_w * 0.84) / 6
        dark.box(mx, 3.0, front_z + 0.04, 0.28, 5.9, 0.22)

    # ---- Tall classical WHITE flanking side-bay columns (4 per side) ----
    for side in (-1, 1):
        for i in range(4):
            cx = side * (centre_w * 0.5 + 1.35 + i * 2.45)
            stone.box(cx, 0.45, front_z + 0.55, 1.05, 0.9, 1.05)
            white.cylinder(cx, 7.6, front_z + 0.55, 0.48, 0.42, 13.6, segs=12)
            cream.box(cx, 14.55, front_z + 0.55, 1.02, 0.42, 1.02)

    # ---- Floor 2 central horizontal window bay + twin baluster balconies ----
    glass.box(0, 9.25, front_z + 0.10, centre_w * 0.52, 2.75, 0.18)
    for mx in (-4.2, -2.1, 0.0, 2.1, 4.2):
        dark.box(mx, 9.25, front_z + 0.20, 0.22, 2.85, 0.14)
    cream.box(0, 7.78, front_z + 0.22, centre_w * 0.56, 0.28, 0.46)

    for side in (-1, 1):
        bx = side * centre_w * 0.36
        for by in (7.85, 12.15):
            white.box(bx, by, front_z + 0.72, centre_w * 0.30, 0.30, 1.48)
            white.box(bx, by + 1.02, front_z + 1.32, centre_w * 0.30, 0.16, 0.26)
            for bi in range(8):
                ux = bx - centre_w * 0.13 + (bi / 7) * (centre_w * 0.26)
                cream.cylinder(ux, by + 0.52, front_z + 1.32, 0.06, 0.07, 0.88, segs=6)

    # ---- Floor 3 upper glazed curtain wall + crisp white grid mullions & pilasters ----
    glass.box(0, 14.15, front_z + 0.12, centre_w * 0.82, 4.05, 0.18)
    for i in range(9):
        mx = -centre_w * 0.39 + (i / 8) * (centre_w * 0.78)
        cream.box(mx, 14.15, front_z + 0.22, 0.18, 4.15, 0.16)
    for my in (13.15, 14.15, 15.15):
        cream.box(0, my, front_z + 0.22, centre_w * 0.83, 0.16, 0.16)
    for side in (-1, 1):
        white.box(side * centre_w * 0.45, 14.15, front_z + 0.26, 0.92, 4.8, 0.75)

    # ---- Deep overhanging terracotta hipped roof + front white triangular gable ----
    terra.hip_roof(0, h + 0.65, 0, centre_w + 2.8, centre_d + 2.8, roof_h, centre_w * 0.52, uv_tile=2.8)
    dark.box(0, h + 0.65 + roof_h, 0, centre_w * 0.54, 0.22, 0.34)

    # White triangular central front pediment gable
    gw = 5.2
    gh = roof_h * 0.56
    gz = front_z + 0.3
    white.tri((-gw, h + 0.65, gz), (gw, h + 0.65, gz), (0, h + 0.65 + gh, gz))
    white.tri((gw, h + 0.65, gz - 0.8), (-gw, h + 0.65, gz - 0.8), (0, h + 0.65 + gh, gz - 0.8))
    cream.quad((-gw, h + 0.65, gz - 0.8), (-gw, h + 0.65, gz), (0, h + 0.65 + gh, gz), (0, h + 0.65 + gh, gz - 0.8), force_up=True)
    cream.quad((gw, h + 0.65, gz), (gw, h + 0.65, gz - 0.8), (0, h + 0.65 + gh, gz - 0.8), (0, h + 0.65 + gh, gz), force_up=True)
    cream.box(0, h + 0.72, gz - 0.2, gw * 2 + 0.8, 0.34, 1.05)

    # 7 classical dark-bronze / muted gold ridge finials
    for i in range(7):
        u = i / 6.0 - 0.5
        fx = u * centre_w * 0.80
        fy = h + 0.65 + roof_h - abs(u) * roof_h * 0.44
        gold.cylinder(fx, fy + 0.45, 0, 0.20, 0.04, 1.05, segs=8)
    gold.cylinder(0, h + 0.65 + gh + 0.45, gz - 0.35, 0.18, 0.04, 0.90, segs=8)

    # ---- Iconic Central Portico + Fascia Signage + Dark Grouped Columns ----
    white.box(0, fascia_y, portico_z, centre_w * 1.18, 1.72, 9.2)
    dark.box(0, fascia_y - 1.0, portico_z, centre_w * 1.10, 0.35, 8.6)
    for i in range(11):
        bx = -centre_w * 0.5 + (i * centre_w) / 10.0
        dark.box(bx, fascia_y - 1.32, portico_z, 0.42, 0.52, 8.4)
    # Front signage plane on the deep white fascia (facing +Z, right-side up!)
    sw, sh = centre_w * 1.02, 1.28
    sz = portico_z + 4.64
    sign.tri((-sw * 0.5, fascia_y - sh * 0.5, sz), (sw * 0.5, fascia_y - sh * 0.5, sz), (sw * 0.5, fascia_y + sh * 0.5, sz), (0, 1), (1, 1), (1, 0))
    sign.tri((-sw * 0.5, fascia_y - sh * 0.5, sz), (sw * 0.5, fascia_y + sh * 0.5, sz), (-sw * 0.5, fascia_y + sh * 0.5, sz), (0, 1), (1, 0), (0, 0))

    # Grouped dark portico columns (left & right; centre sightline wide open!)
    for side in (-1, 1):
        for i in range(3):
            cx = side * centre_w * (0.34 + i * 0.085)
            for cz in (portico_z + 3.6, portico_z - 3.4):
                stone.box(cx, 0.32, cz, 1.15, 0.64, 1.15)
                dark.cylinder(cx, 3.05, cz, 0.50, 0.45, 5.0, segs=14)
                cream.box(cx, 5.65, cz, 1.08, 0.34, 1.08)

    # Stepped granite entrance stairs
    for i in range(3):
        stone.box(0, 0.15 + i * 0.28, portico_z + 5.6 - i * 0.9, centre_w * 0.62 - i * 1.4, 0.30, 1.15)

    # Pack with embedded terracotta clay-tile + AMRITA signage PNGs
    terra_png = png_terracotta(seed=9001)
    sign_png = png_ab1_signage()

    blob = bytearray()
    bvs = []
    accs = []
    prims = []

    def add_bv(raw: bytes, target: int | None = None) -> int:
        while len(blob) % 4 != 0:
            blob.append(0)
        off = len(blob)
        blob.extend(raw)
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(raw)}
        if target is not None:
            bv["target"] = target
        bvs.append(bv)
        return len(bvs) - 1

    bv_terra = add_bv(terra_png)
    bv_sign = add_bv(sign_png)
    images = [
        {"bufferView": bv_terra, "mimeType": "image/png"},
        {"bufferView": bv_sign, "mimeType": "image/png"},
    ]
    samplers = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]
    textures = [{"sampler": 0, "source": 0}, {"sampler": 0, "source": 1}]

    mats = shared_pbr_materials({"terracotta": 0})
    mats.append({
        "name": "AB1FasciaSignage",
        "pbrMetallicRoughness": {"baseColorTexture": {"index": 1}, "metallicFactor": 0.0, "roughnessFactor": 0.65},
    })

    for m in (white, cream, dark, glass, terra, stone, gold, sign):
        if not m.idx:
            continue
        p_raw = struct.pack(f"<{len(m.pos)}f", *m.pos)
        n_raw = struct.pack(f"<{len(m.norm)}f", *m.norm)
        u32 = max(m.idx) >= 65535
        i_raw = struct.pack(f"<{len(m.idx)}{'I' if u32 else 'H'}", *m.idx)
        xs, ys, zs = m.pos[0::3], m.pos[1::3], m.pos[2::3]
        p_acc = len(accs)
        accs.append({"bufferView": add_bv(p_raw, 34962), "componentType": 5126, "count": len(m.pos) // 3, "type": "VEC3",
                     "min": [min(xs), min(ys), min(zs)], "max": [max(xs), max(ys), max(zs)]})
        n_acc = len(accs)
        accs.append({"bufferView": add_bv(n_raw, 34962), "componentType": 5126, "count": len(m.norm) // 3, "type": "VEC3"})
        attrs = {"POSITION": p_acc, "NORMAL": n_acc}
        if m.has_uv and m.uv:
            uv_raw = struct.pack(f"<{len(m.uv)}f", *m.uv)
            uv_acc = len(accs)
            accs.append({"bufferView": add_bv(uv_raw, 34962), "componentType": 5126, "count": len(m.uv) // 2, "type": "VEC2"})
            attrs["TEXCOORD_0"] = uv_acc
        i_acc = len(accs)
        accs.append({"bufferView": add_bv(i_raw, 34963), "componentType": 5125 if u32 else 5123, "count": len(m.idx), "type": "SCALAR"})
        prims.append({"attributes": attrs, "indices": i_acc, "material": m.material})

    while len(blob) % 4 != 0:
        blob.append(0)

    gltf = {
        "asset": {"version": "2.0", "generator": "AmritaVerse v9.0 build_v9_assets.py (original MIT)"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": "ab1-flagship"}],
        "meshes": [{"name": "ab1-flagship", "primitives": prims}],
        "materials": mats,
        "images": images,
        "textures": textures,
        "samplers": samplers,
        "buffers": [{"byteLength": len(blob)}],
        "bufferViews": bvs,
        "accessors": accs,
    }
    j_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(j_bytes) % 4 != 0:
        j_bytes += b" "
    total = 12 + 8 + len(j_bytes) + 8 + len(blob)
    OUT_AB1.parent.mkdir(parents=True, exist_ok=True)
    OUT_AB1.write_bytes(
        struct.pack("<III", 0x46546C67, 2, total)
        + struct.pack("<II", len(j_bytes), 0x4E4F534A)
        + j_bytes
        + struct.pack("<II", len(blob), 0x004E4942)
        + bytes(blob)
    )
    verts = sum(len(m.pos) // 3 for m in (white, cream, dark, glass, terra, stone, gold, sign))
    tris = sum(len(m.idx) // 3 for m in (white, cream, dark, glass, terra, stone, gold, sign))
    print(f"Wrote {OUT_AB1.relative_to(ROOT)}: {OUT_AB1.stat().st_size:,} B | {verts} verts | {tris} tris")


if __name__ == "__main__":
    build_ab1_flagship()
