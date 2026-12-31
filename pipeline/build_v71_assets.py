#!/usr/bin/env python3
"""
AmritaVerse v7.1 — Original glTF 2.0 Infrastructure & Railway GLB Generator.

Builds two optimized, zero-dependency, original binary glTF 2.0 assets:
  1. public/models/infrastructure/main-entrance.glb
     Photo-inspired public campus welcome pavilion exterior with embedded
     256x256 procedural Mangalore terracotta clay-tile roof texture, cream
     masonry plinth, tapered warm brick/timber columns, upper glazed gallery,
     wide overhanging eaves, decorative finials, and low flanking signage walls.
     (Conceptual public exterior — zero security/biometric equipment.)

  2. public/models/railway/passenger-train.glb
     Original articulated passenger train (electric locomotive with sloped cab,
     twin headlights, pantograph frame, bogies & wheels + 4 passenger coaches
     with tinted windows, doors, roof vents & rubber vestibules).
     Aligned along +X (front nose at +X, coaches trailing along -X).

Metric Y-up scale (1 unit = 1 metre). Original AmritaVerse assets (MIT).
"""
import io
import json
import math
import random
import struct
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT_ENTRANCE = ROOT / "public" / "models" / "infrastructure" / "main-entrance.glb"
OUT_TRAIN = ROOT / "public" / "models" / "railway" / "passenger-train.glb"


def make_terracotta_png() -> bytes:
    """256x256 seamless Mangalore terracotta clay-tile PNG texture."""
    w, h = 256, 256
    img = Image.new("RGB", (w, h), (168, 66, 42))
    d = ImageDraw.Draw(img)
    rng = random.Random(7101)
    rows, cols = 16, 16
    cw, ch = w // cols, h // rows
    for r in range(rows):
        off = (r % 2) * (cw // 2)
        for c in range(-1, cols + 1):
            x0, y0 = c * cw + off, r * ch
            v = rng.randint(-12, 12)
            base = (
                max(0, min(255, 178 + v)),
                max(0, min(255, 72 + int(v * 0.6))),
                max(0, min(255, 44 + int(v * 0.45))),
            )
            d.rectangle([x0 + 1, y0 + 1, x0 + cw - 1, y0 + ch - 1], fill=base)
            d.line([(x0 + 3, y0 + 2), (x0 + 3, y0 + ch - 2)], fill=(218, 118, 82), width=2)
            d.line([(x0 + 1, y0 + ch - 1), (x0 + cw - 1, y0 + ch - 1)], fill=(96, 36, 22), width=2)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


class MeshBuilder:
    def __init__(self, name: str, material: int, has_uv: bool = False):
        self.name = name
        self.material = material
        self.has_uv = has_uv
        self.pos: list[float] = []
        self.norm: list[float] = []
        self.uv: list[float] = []
        self.idx: list[int] = []

    def add_tri(self, a, b, c, uv_a=(0.0, 0.0), uv_b=(1.0, 0.0), uv_c=(0.5, 1.0), force_up=False):
        ux, uy, uz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
        vx, vy, vz = c[0] - a[0], c[1] - a[1], c[2] - a[2]
        nx = uy * vz - uz * vy
        ny = uz * vx - ux * vz
        nz = ux * vy - uy * vx
        if force_up and ny < 0:
            b, c = c, b
            uv_b, uv_c = uv_c, uv_b
            nx, ny, nz = -nx, -ny, -nz
        ln = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
        nx, ny, nz = nx / ln, ny / ln, nz / ln
        base = len(self.pos) // 3
        for p, t in ((a, uv_a), (b, uv_b), (c, uv_c)):
            self.pos.extend((float(p[0]), float(p[1]), float(p[2])))
            self.norm.extend((nx, ny, nz))
            if self.has_uv:
                self.uv.extend((float(t[0]), float(t[1])))
        self.idx.extend((base, base + 1, base + 2))

    def add_quad(self, a, b, c, d, uv_scale=(1.0, 1.0), force_up=False):
        su, sv = uv_scale
        self.add_tri(a, b, c, (0, 0), (su, 0), (su, sv), force_up=force_up)
        self.add_tri(a, c, d, (0, 0), (su, sv), (0, sv), force_up=force_up)

    def add_box(self, cx: float, cy: float, cz: float, sx: float, sy: float, sz: float):
        hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
        p = [
            (cx - hx, cy - hy, cz + hz),  # 0 FLB
            (cx + hx, cy - hy, cz + hz),  # 1 FRB
            (cx + hx, cy + hy, cz + hz),  # 2 FRT
            (cx - hx, cy + hy, cz + hz),  # 3 FLT
            (cx - hx, cy - hy, cz - hz),  # 4 BLB
            (cx + hx, cy - hy, cz - hz),  # 5 BRB
            (cx + hx, cy + hy, cz - hz),  # 6 BRT
            (cx - hx, cy + hy, cz - hz),  # 7 BLT
        ]
        # +Z, -Z, +X, -X, +Y, -Y (all outward CCW)
        self.add_quad(p[0], p[1], p[2], p[3])
        self.add_quad(p[5], p[4], p[7], p[6])
        self.add_quad(p[1], p[5], p[6], p[2])
        self.add_quad(p[4], p[0], p[3], p[7])
        self.add_quad(p[3], p[2], p[6], p[7])
        self.add_quad(p[4], p[5], p[1], p[0])

    def add_cylinder(self, cx: float, cy: float, cz: float, r_bot: float, r_top: float, height: float, segs=12, axis="y"):
        hy = height * 0.5
        for i in range(segs):
            a0 = (i / segs) * math.tau
            a1 = ((i + 1) / segs) * math.tau
            c0, s0 = math.cos(a0), math.sin(a0)
            c1, s1 = math.cos(a1), math.sin(a1)
            if axis == "y":
                p0 = (cx + c0 * r_bot, cy - hy, cz + s0 * r_bot)
                p1 = (cx + c1 * r_bot, cy - hy, cz + s1 * r_bot)
                p2 = (cx + c1 * r_top, cy + hy, cz + s1 * r_top)
                p3 = (cx + c0 * r_top, cy + hy, cz + s0 * r_top)
                # Outward winding around +Y
                self.add_quad(p1, p0, p3, p2)
            elif axis == "z":
                p0 = (cx + c0 * r_bot, cy + s0 * r_bot, cz - hy)
                p1 = (cx + c1 * r_bot, cy + s1 * r_bot, cz - hy)
                p2 = (cx + c1 * r_top, cy + s1 * r_top, cz + hy)
                p3 = (cx + c0 * r_top, cy + s0 * r_top, cz + hy)
                self.add_quad(p0, p1, p2, p3)
                # Caps
                self.add_tri((cx, cy, cz + hy), (cx + c0 * r_top, cy + s0 * r_top, cz + hy), (cx + c1 * r_top, cy + s1 * r_top, cz + hy))
                self.add_tri((cx, cy, cz - hy), (cx + c1 * r_bot, cy + s1 * r_bot, cz - hy), (cx + c0 * r_bot, cy + s0 * r_bot, cz - hy))

    def add_hip_roof(self, cx: float, y_base: float, cz: float, w: float, d: float, h: float, ridge_len: float, uv_tile=3.0):
        hw, hd = w * 0.5, d * 0.5
        hr = min(ridge_len * 0.5, hw * 0.95)
        fl, fr = (cx - hw, y_base, cz + hd), (cx + hw, y_base, cz + hd)
        br, bl = (cx + hw, y_base, cz - hd), (cx - hw, y_base, cz - hd)
        rl, rr = (cx - hr, y_base + h, cz), (cx + hr, y_base + h, cz)
        # Front slope (+Z)
        self.add_quad(fl, fr, rr, rl, uv_scale=(w / uv_tile, math.hypot(hd, h) / uv_tile), force_up=True)
        # Back slope (-Z)
        self.add_quad(br, bl, rl, rr, uv_scale=(w / uv_tile, math.hypot(hd, h) / uv_tile), force_up=True)
        # Right hip (+X)
        self.add_tri(fr, br, rr, (0, 0), (d / uv_tile, 0), (d * 0.5 / uv_tile, math.hypot(hw - hr, h) / uv_tile), force_up=True)
        # Left hip (-X)
        self.add_tri(bl, fl, rl, (0, 0), (d / uv_tile, 0), (d * 0.5 / uv_tile, math.hypot(hw - hr, h) / uv_tile), force_up=True)
        # Bottom soffit close
        self.add_quad(bl, br, fr, fl, uv_scale=(1, 1))


def pack_glb(builders: list[MeshBuilder], materials: list[dict], png_bytes: bytes | None = None, out_path: Path = OUT_ENTRANCE):
    blob = bytearray()
    buffer_views = []
    accessors = []
    primitives = []

    def append_bv(raw: bytes, target: int | None = None) -> int:
        while len(blob) % 4 != 0:
            blob.append(0)
        offset = len(blob)
        blob.extend(raw)
        bv = {"buffer": 0, "byteOffset": offset, "byteLength": len(raw)}
        if target is not None:
            bv["target"] = target
        buffer_views.append(bv)
        return len(buffer_views) - 1

    images = []
    textures = []
    samplers = []
    if png_bytes is not None:
        img_bv = append_bv(png_bytes)
        images.append({"bufferView": img_bv, "mimeType": "image/png"})
        samplers.append({"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497})
        textures.append({"sampler": 0, "source": 0})

    for b in builders:
        if not b.idx:
            continue
        p_raw = struct.pack(f"<{len(b.pos)}f", *b.pos)
        n_raw = struct.pack(f"<{len(b.norm)}f", *b.norm)
        use_u32 = max(b.idx) >= 65535
        i_fmt = "I" if use_u32 else "H"
        i_comp = 5125 if use_u32 else 5123
        i_raw = struct.pack(f"<{len(b.idx)}{i_fmt}", *b.idx)

        xs = b.pos[0::3]
        ys = b.pos[1::3]
        zs = b.pos[2::3]
        p_acc = len(accessors)
        accessors.append({
            "bufferView": append_bv(p_raw, 34962),
            "componentType": 5126,
            "count": len(b.pos) // 3,
            "type": "VEC3",
            "min": [min(xs), min(ys), min(zs)],
            "max": [max(xs), max(ys), max(zs)],
        })
        n_acc = len(accessors)
        accessors.append({
            "bufferView": append_bv(n_raw, 34962),
            "componentType": 5126,
            "count": len(b.norm) // 3,
            "type": "VEC3",
        })
        attrs = {"POSITION": p_acc, "NORMAL": n_acc}
        if b.has_uv and b.uv:
            uv_raw = struct.pack(f"<{len(b.uv)}f", *b.uv)
            uv_acc = len(accessors)
            accessors.append({
                "bufferView": append_bv(uv_raw, 34962),
                "componentType": 5126,
                "count": len(b.uv) // 2,
                "type": "VEC2",
            })
            attrs["TEXCOORD_0"] = uv_acc
        i_acc = len(accessors)
        accessors.append({
            "bufferView": append_bv(i_raw, 34963),
            "componentType": i_comp,
            "count": len(b.idx),
            "type": "SCALAR",
        })
        primitives.append({"attributes": attrs, "indices": i_acc, "material": b.material})

    while len(blob) % 4 != 0:
        blob.append(0)

    gltf = {
        "asset": {
            "version": "2.0",
            "generator": "AmritaVerse v7.1 build_v71_assets.py (original MIT asset)",
        },
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": out_path.stem}],
        "meshes": [{"name": out_path.stem, "primitives": primitives}],
        "materials": materials,
        "buffers": [{"byteLength": len(blob)}],
        "bufferViews": buffer_views,
        "accessors": accessors,
    }
    if images:
        gltf["images"] = images
        gltf["textures"] = textures
        gltf["samplers"] = samplers

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(blob)
    header = struct.pack("<III", 0x46546C67, 2, total_len)
    j_chunk = struct.pack("<II", len(json_bytes), 0x4E4F534A) + json_bytes
    b_chunk = struct.pack("<II", len(blob), 0x004E4942) + bytes(blob)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(header + j_chunk + b_chunk)
    verts = sum(len(b.pos) // 3 for b in builders)
    tris = sum(len(b.idx) // 3 for b in builders)
    print(f"Wrote {out_path.relative_to(ROOT)}: {out_path.stat().st_size:,} bytes | {verts} verts | {tris} tris")
    return out_path.stat().st_size, verts, tris


def build_main_entrance():
    # Materials:
    # 0: terracotta roof (UV texture)
    # 1: cream masonry plaster
    # 2: warm brick / timber column
    # 3: dark stone plinth / ridge trim
    # 4: glazed clerestory window
    # 5: muted gold crest / finial accent
    materials = [
        {
            "name": "TerracottaTiles",
            "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0.0, "roughnessFactor": 0.72},
            "doubleSided": True,
        },
        {"name": "CreamPlaster", "pbrMetallicRoughness": {"baseColorFactor": [0.94, 0.90, 0.82, 1.0], "metallicFactor": 0.0, "roughnessFactor": 0.86}},
        {"name": "WarmTimberBrick", "pbrMetallicRoughness": {"baseColorFactor": [0.56, 0.28, 0.17, 1.0], "metallicFactor": 0.0, "roughnessFactor": 0.78}},
        {"name": "DarkTrim", "pbrMetallicRoughness": {"baseColorFactor": [0.24, 0.22, 0.20, 1.0], "metallicFactor": 0.08, "roughnessFactor": 0.7}},
        {"name": "ClerestoryGlass", "pbrMetallicRoughness": {"baseColorFactor": [0.22, 0.36, 0.46, 1.0], "metallicFactor": 0.45, "roughnessFactor": 0.18}},
        {"name": "GoldAccent", "pbrMetallicRoughness": {"baseColorFactor": [0.83, 0.68, 0.24, 1.0], "metallicFactor": 0.75, "roughnessFactor": 0.32}},
    ]
    roof = MeshBuilder("roof", 0, has_uv=True)
    cream = MeshBuilder("cream", 1)
    timber = MeshBuilder("timber", 2)
    trim = MeshBuilder("trim", 3)
    glass = MeshBuilder("glass", 4)
    gold = MeshBuilder("gold", 5)

    # Raised granite/concrete stepped apron plinth (spans over entrance side bay)
    trim.add_box(0, 0.22, 0, 15.2, 0.44, 10.6)
    cream.add_box(0, 0.48, 0, 14.2, 0.16, 9.6)

    # 6 tapered warm timber/brick structural columns (2 rows x 3 cols) + stone bases & capitals
    for cx in (-5.6, 0.0, 5.6):
        for cz in (-3.6, 3.6):
            trim.add_box(cx, 0.78, cz, 0.88, 0.44, 0.88)
            timber.add_cylinder(cx, 2.75, cz, 0.34, 0.29, 3.55, segs=12)
            cream.add_box(cx, 4.65, cz, 0.84, 0.30, 0.84)

    # Open decorative beam lintel ring + timber fascia eaves
    cream.add_box(0, 4.98, 0, 13.6, 0.38, 8.8)
    timber.add_box(0, 5.18, 4.48, 14.8, 0.26, 0.24)
    timber.add_box(0, 5.18, -4.48, 14.8, 0.26, 0.24)
    timber.add_box(7.32, 5.18, 0, 0.24, 0.26, 9.2)
    timber.add_box(-7.32, 5.18, 0, 0.24, 0.26, 9.2)

    # Main lower sweeping hipped terracotta canopy (16.4 m x 11.4 m overhang)
    roof.add_hip_roof(0, 5.20, 0, 16.4, 11.4, 2.55, 6.2, uv_tile=2.8)
    timber.add_box(0, 7.72, 0, 6.5, 0.22, 0.36)

    # Upper glazed clerestory gallery pavilion (traditional Kerala/Tamil Nadu civic roofline)
    cream.add_box(0, 7.10, 0, 7.2, 1.50, 4.2)
    # Recessed glass window bands with mullions on front/back & sides
    for cz in (2.13, -2.13):
        glass.add_box(0, 7.16, cz, 6.0, 0.88, 0.08)
        for mx in (-2.0, -1.0, 0.0, 1.0, 2.0):
            cream.add_box(mx, 7.16, cz + (0.04 if cz > 0 else -0.04), 0.14, 0.94, 0.10)
    for cx in (3.63, -3.63):
        glass.add_box(cx, 7.16, 0, 0.08, 0.88, 3.0)

    # Upper crowning terracotta hipped roof + decorative ridge & brass finials
    roof.add_hip_roof(0, 7.82, 0, 9.4, 6.0, 2.15, 3.8, uv_tile=2.4)
    timber.add_box(0, 9.96, 0, 4.1, 0.20, 0.30)
    for fx in (-1.9, 0.0, 1.9):
        gold.add_cylinder(fx, 10.35, 0, 0.14, 0.03, 0.65, segs=8)

    # Subtle decorative front fascia band (public university welcome character — generic, non-security)
    cream.add_box(0, 4.55, 4.02, 7.8, 0.72, 0.22)
    gold.add_box(0, 4.55, 4.16, 6.6, 0.28, 0.05)

    # Low flanking curved-look welcome signage wing walls (decorative only)
    for side in (-1, 1):
        wx = side * 9.8
        trim.add_box(wx, 0.20, 2.2, 4.4, 0.40, 0.95)
        cream.add_box(wx, 1.15, 2.2, 4.2, 1.55, 0.62)
        timber.add_box(wx, 1.98, 2.2, 4.5, 0.22, 0.92)
        # End pier with cap
        px = side * 12.1
        cream.add_box(px, 1.32, 2.2, 0.92, 2.64, 0.98)
        timber.add_box(px, 2.72, 2.2, 1.16, 0.24, 1.22)
        gold.add_cylinder(px, 2.98, 2.2, 0.14, 0.04, 0.32, segs=8)

    return pack_glb(
        [roof, cream, timber, trim, glass, gold],
        materials,
        png_bytes=make_terracotta_png(),
        out_path=OUT_ENTRANCE,
    )


def build_passenger_train():
    # Materials:
    # 0: loco royal blue
    # 1: coach deep maroon
    # 2: cream/ivory stripe & upper band
    # 3: gold waist accent
    # 4: dark chassis / bogies / vestibule
    # 5: dark tinted glass
    # 6: silver-grey roof
    # 7: warm headlight emitter
    materials = [
        {"name": "LocoRoyalBlue", "pbrMetallicRoughness": {"baseColorFactor": [0.11, 0.30, 0.59, 1.0], "metallicFactor": 0.35, "roughnessFactor": 0.38}},
        {"name": "CoachMaroon", "pbrMetallicRoughness": {"baseColorFactor": [0.52, 0.15, 0.17, 1.0], "metallicFactor": 0.18, "roughnessFactor": 0.46}},
        {"name": "IvoryBand", "pbrMetallicRoughness": {"baseColorFactor": [0.94, 0.91, 0.84, 1.0], "metallicFactor": 0.05, "roughnessFactor": 0.55}},
        {"name": "GoldStripe", "pbrMetallicRoughness": {"baseColorFactor": [0.92, 0.72, 0.12, 1.0], "metallicFactor": 0.55, "roughnessFactor": 0.36}},
        {"name": "DarkBogie", "pbrMetallicRoughness": {"baseColorFactor": [0.16, 0.17, 0.19, 1.0], "metallicFactor": 0.45, "roughnessFactor": 0.72}},
        {"name": "WindowGlass", "pbrMetallicRoughness": {"baseColorFactor": [0.10, 0.16, 0.22, 1.0], "metallicFactor": 0.65, "roughnessFactor": 0.14}},
        {"name": "CoachRoof", "pbrMetallicRoughness": {"baseColorFactor": [0.68, 0.71, 0.74, 1.0], "metallicFactor": 0.28, "roughnessFactor": 0.58}},
        {
            "name": "HeadlightGlow",
            "pbrMetallicRoughness": {"baseColorFactor": [1.0, 0.96, 0.82, 1.0], "metallicFactor": 0.0, "roughnessFactor": 0.2},
            "emissiveFactor": [1.0, 0.90, 0.58],
        },
    ]
    blue = MeshBuilder("loco_blue", 0)
    maroon = MeshBuilder("coach_maroon", 1)
    ivory = MeshBuilder("ivory", 2)
    gold = MeshBuilder("gold", 3)
    dark = MeshBuilder("dark", 4)
    glass = MeshBuilder("glass", 5)
    roof = MeshBuilder("roof", 6)
    light = MeshBuilder("headlight", 7)

    # ---- Electric Locomotive centered at x = 0, nose facing +X ----
    dark.add_box(0, 0.78, 0, 15.2, 0.56, 2.86)  # underframe
    # Bogies & wheels (2 bogies x 2 axles)
    for bx in (-4.8, 4.8):
        dark.add_box(bx, 0.55, 0, 3.4, 0.42, 2.48)
        for ax in (-1.1, 1.1):
            for wz in (-1.05, 1.05):
                dark.add_cylinder(bx + ax, 0.46, wz, 0.46, 0.46, 0.20, segs=10, axis="z")
    # Body shell
    blue.add_box(0, 2.38, 0, 15.4, 2.72, 3.06)
    ivory.add_box(0, 3.35, 0, 15.46, 0.52, 3.12)
    gold.add_box(0, 1.48, 0, 15.52, 0.34, 3.14)
    # Sloped aerodynamic cab nose front (+X)
    blue.add_box(8.0, 1.85, 0, 1.0, 1.65, 2.90)
    ivory.add_box(7.85, 2.95, 0, 0.75, 0.72, 2.86)
    glass.add_box(8.26, 2.92, 0, 0.10, 0.78, 2.36)
    # Twin headlights
    light.add_box(8.52, 1.55, -0.78, 0.10, 0.30, 0.42)
    light.add_box(8.52, 1.55, 0.78, 0.10, 0.30, 0.42)
    light.add_box(7.92, 3.56, 0, 0.14, 0.24, 0.52)
    # Side cab windows & loco louvers
    for cx in (-5.6, 5.6):
        glass.add_box(cx, 2.85, 1.55, 2.2, 0.85, 0.08)
        glass.add_box(cx, 2.85, -1.55, 2.2, 0.85, 0.08)
    for lx in (-2.4, 0.0, 2.4):
        dark.add_box(lx, 2.68, 1.55, 1.35, 0.62, 0.06)
        dark.add_box(lx, 2.68, -1.55, 1.35, 0.62, 0.06)
    # Curved silver roof + pantograph frames
    roof.add_box(0, 3.92, 0, 15.0, 0.42, 2.92)
    roof.add_box(0, 4.18, 0, 13.8, 0.18, 2.15)
    for px in (-4.0, 4.0):
        dark.add_box(px, 4.46, 0, 1.6, 0.10, 1.5)
        dark.add_box(px, 4.78, 0, 0.18, 0.58, 1.45)

    # ---- 4 Passenger Coaches trailing along -X ----
    for i in range(4):
        cx = -16.6 - i * 15.4
        # Coupling vestibule between coaches
        dark.add_box(cx + 7.7, 2.25, 0, 1.25, 2.4, 2.15)
        # Underframe + bogies + wheels
        dark.add_box(cx, 0.72, 0, 14.0, 0.48, 2.80)
        for bx in (-4.6, 4.6):
            dark.add_box(cx + bx, 0.52, 0, 2.8, 0.36, 2.38)
            for ax in (-0.95, 0.95):
                for wz in (-1.02, 1.02):
                    dark.add_cylinder(cx + bx + ax, 0.42, wz, 0.42, 0.42, 0.18, segs=10, axis="z")
        # Body shell (maroon + ivory window band + gold stripe)
        maroon.add_box(cx, 2.34, 0, 14.2, 2.74, 2.96)
        ivory.add_box(cx, 2.66, 0, 14.26, 0.96, 3.00)
        gold.add_box(cx, 1.38, 0, 14.28, 0.18, 3.02)
        # Individual side windows (7 bays per side) + doors near ends
        for wi in range(7):
            wx = cx - 4.8 + wi * 1.6
            glass.add_box(wx, 2.68, 1.52, 1.05, 0.70, 0.06)
            glass.add_box(wx, 2.68, -1.52, 1.05, 0.70, 0.06)
        for dx in (-6.2, 6.2):
            dark.add_box(cx + dx, 2.15, 1.50, 0.85, 2.05, 0.06)
            dark.add_box(cx + dx, 2.15, -1.50, 0.85, 2.05, 0.06)
        # Roof + vents
        roof.add_box(cx, 3.86, 0, 14.1, 0.36, 2.86)
        roof.add_box(cx, 4.08, 0, 13.4, 0.16, 2.08)
        for vx in (-4.0, 0.0, 4.0):
            dark.add_box(cx + vx, 4.22, 0, 0.75, 0.16, 0.85)

    return pack_glb(
        [blue, maroon, ivory, gold, dark, glass, roof, light],
        materials,
        png_bytes=None,
        out_path=OUT_TRAIN,
    )


if __name__ == "__main__":
    build_main_entrance()
    build_passenger_train()
