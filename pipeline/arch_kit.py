#!/usr/bin/env python3
"""
AmritaVerse v8.0 — Original Reusable Modular Architectural Asset Engine.

Pure Python 3 + Pillow glTF 2.0 binary generator with a shared 12-material
PBR palette and embedded procedural PNG textures (no Blender runtime needed
for CI/Vercel or website visitors; compatible with Blender 4.x import/export).

License: Original AmritaVerse code (MIT). Zero third-party assets.
"""
import io
import json
import math
import random
import struct
from pathlib import Path
from PIL import Image, ImageDraw


# ---------------------------------------------------------------------------
# Procedural Seamless PBR Texture Generators (embedded PNGs inside GLBs)
# ---------------------------------------------------------------------------

def png_terracotta(seed: int = 8001) -> bytes:
    """256x256 Mangalore clay-tile roof texture."""
    w, h = 256, 256
    img = Image.new("RGB", (w, h), (168, 66, 42))
    d = ImageDraw.Draw(img)
    rng = random.Random(seed)
    rows, cols = 16, 16
    cw, ch = w // cols, h // rows
    for r in range(rows):
        off = (r % 2) * (cw // 2)
        for c in range(-1, cols + 1):
            x0, y0 = c * cw + off, r * ch
            v = rng.randint(-12, 12)
            col = (
                max(0, min(255, 178 + v)),
                max(0, min(255, 74 + int(v * 0.6))),
                max(0, min(255, 46 + int(v * 0.45))),
            )
            d.rectangle([x0 + 1, y0 + 1, x0 + cw - 1, y0 + ch - 1], fill=col)
            d.line([(x0 + 3, y0 + 2), (x0 + 3, y0 + ch - 2)], fill=(218, 120, 84), width=2)
            d.line([(x0 + 1, y0 + ch - 1), (x0 + cw - 1, y0 + ch - 1)], fill=(96, 36, 22), width=2)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def png_standing_seam(seed: int = 8002) -> bytes:
    """256x256 architectural standing-seam silver/slate metal roof texture."""
    w, h = 256, 256
    img = Image.new("RGB", (w, h), (186, 194, 202))
    d = ImageDraw.Draw(img)
    rng = random.Random(seed)
    for x in range(0, w, 16):
        v = rng.randint(-6, 6)
        d.rectangle([x, 0, x + 15, h], fill=(188 + v, 196 + v, 204 + v))
        d.line([(x, 0), (x, h)], fill=(122, 132, 144), width=2)
        d.line([(x + 2, 0), (x + 2, h)], fill=(228, 234, 240), width=1)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def png_copper_patina(seed: int = 8003) -> bytes:
    """256x256 warm brushed copper dome panel texture with subtle vertical seams."""
    w, h = 256, 256
    img = Image.new("RGB", (w, h), (178, 96, 58))
    d = ImageDraw.Draw(img)
    rng = random.Random(seed)
    for x in range(0, w, 16):
        v = rng.randint(-9, 9)
        d.rectangle([x, 0, x + 15, h], fill=(182 + v, 100 + int(v * 0.65), 60 + int(v * 0.5)))
        d.line([(x, 0), (x, h)], fill=(124, 62, 34), width=2)
        d.line([(x + 2, 0), (x + 2, h)], fill=(222, 142, 98), width=1)
    for y in range(0, h, 64):
        d.line([(0, y), (w, y)], fill=(138, 72, 42), width=1)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def png_solar_grid() -> bytes:
    """256x256 silicon photovoltaic solar-panel cell grid texture."""
    w, h = 256, 256
    img = Image.new("RGB", (w, h), (22, 44, 78))
    d = ImageDraw.Draw(img)
    for r in range(8):
        for c in range(8):
            x0, y0 = c * 32, r * 32
            d.rectangle([x0 + 1, y0 + 1, x0 + 30, y0 + 30], fill=(24, 52, 92))
            d.line([(x0 + 16, y0 + 2), (x0 + 16, y0 + 29)], fill=(168, 186, 210), width=1)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


# ---------------------------------------------------------------------------
# Shared Original PBR Material Library (12 materials)
# ---------------------------------------------------------------------------

def shared_pbr_materials(tex_index: dict[str, int] | None = None) -> list[dict]:
    ti = tex_index or {}
    terra = (
        {"baseColorTexture": {"index": ti["terracotta"]}, "metallicFactor": 0.0, "roughnessFactor": 0.72}
        if "terracotta" in ti
        else {"baseColorFactor": [0.70, 0.31, 0.20, 1.0], "metallicFactor": 0.0, "roughnessFactor": 0.76}
    )
    metal = (
        {"baseColorTexture": {"index": ti["metal"]}, "metallicFactor": 0.38, "roughnessFactor": 0.48}
        if "metal" in ti
        else {"baseColorFactor": [0.74, 0.78, 0.82, 1.0], "metallicFactor": 0.38, "roughnessFactor": 0.48}
    )
    copper = (
        {"baseColorTexture": {"index": ti["copper"]}, "metallicFactor": 0.48, "roughnessFactor": 0.36}
        if "copper" in ti
        else {"baseColorFactor": [0.72, 0.40, 0.24, 1.0], "metallicFactor": 0.48, "roughnessFactor": 0.36}
    )
    solar = (
        {"baseColorTexture": {"index": ti["solar"]}, "metallicFactor": 0.62, "roughnessFactor": 0.22}
        if "solar" in ti
        else {"baseColorFactor": [0.10, 0.21, 0.36, 1.0], "metallicFactor": 0.62, "roughnessFactor": 0.22}
    )
    return [
        {"name": "CreamPlaster", "pbrMetallicRoughness": {"baseColorFactor": [0.95, 0.91, 0.83, 1.0], "metallicFactor": 0.0, "roughnessFactor": 0.85}},
        {"name": "PeachMasonry", "pbrMetallicRoughness": {"baseColorFactor": [0.90, 0.66, 0.52, 1.0], "metallicFactor": 0.0, "roughnessFactor": 0.84}},
        {"name": "WarmWhite", "pbrMetallicRoughness": {"baseColorFactor": [0.98, 0.96, 0.93, 1.0], "metallicFactor": 0.0, "roughnessFactor": 0.80}},
        {"name": "TerracottaTile", "pbrMetallicRoughness": terra, "doubleSided": True},
        {"name": "StandingSeamMetal", "pbrMetallicRoughness": metal, "doubleSided": True},
        {"name": "CopperDome", "pbrMetallicRoughness": copper, "doubleSided": True},
        {"name": "TintedGlass", "pbrMetallicRoughness": {"baseColorFactor": [0.22, 0.42, 0.56, 0.92], "metallicFactor": 0.55, "roughnessFactor": 0.14}, "doubleSided": True},
        {"name": "ConcretePlinth", "pbrMetallicRoughness": {"baseColorFactor": [0.68, 0.66, 0.62, 1.0], "metallicFactor": 0.02, "roughnessFactor": 0.92}},
        {"name": "DarkTrim", "pbrMetallicRoughness": {"baseColorFactor": [0.22, 0.24, 0.26, 1.0], "metallicFactor": 0.25, "roughnessFactor": 0.60}},
        {"name": "MutedGold", "pbrMetallicRoughness": {"baseColorFactor": [0.85, 0.68, 0.22, 1.0], "metallicFactor": 0.78, "roughnessFactor": 0.28}},
        {"name": "SolarArray", "pbrMetallicRoughness": solar, "doubleSided": True},
        {"name": "AnodizedSilver", "pbrMetallicRoughness": {"baseColorFactor": [0.82, 0.85, 0.88, 1.0], "metallicFactor": 0.55, "roughnessFactor": 0.36}},
    ]


# Material ID constants matching shared_pbr_materials()
MAT_CREAM = 0
MAT_PEACH = 1
MAT_WHITE = 2
MAT_TERRA = 3
MAT_METAL = 4
MAT_COPPER = 5
MAT_GLASS = 6
MAT_CONCRETE = 7
MAT_DARK = 8
MAT_GOLD = 9
MAT_SOLAR = 10
MAT_SILVER = 11


# ---------------------------------------------------------------------------
# Reusable Geometry Builder (guaranteed CCW outward winding & UV scaling)
# ---------------------------------------------------------------------------

class ArchMesh:
    def __init__(self, material: int, has_uv: bool = False):
        self.material = material
        self.has_uv = has_uv
        self.pos: list[float] = []
        self.norm: list[float] = []
        self.uv: list[float] = []
        self.idx: list[int] = []

    def tri(self, a, b, c, ua=(0.0, 0.0), ub=(1.0, 0.0), uc=(0.5, 1.0), force_up=False):
        ux, uy, uz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
        vx, vy, vz = c[0] - a[0], c[1] - a[1], c[2] - a[2]
        nx = uy * vz - uz * vy
        ny = uz * vx - ux * vz
        nz = ux * vy - uy * vx
        if force_up and ny < 0:
            b, c = c, b
            ub, uc = uc, ub
            nx, ny, nz = -nx, -ny, -nz
        ln = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
        nx, ny, nz = nx / ln, ny / ln, nz / ln
        base = len(self.pos) // 3
        for p, t in ((a, ua), (b, ub), (c, uc)):
            self.pos.extend((float(p[0]), float(p[1]), float(p[2])))
            self.norm.extend((nx, ny, nz))
            if self.has_uv:
                self.uv.extend((float(t[0]), float(t[1])))
        self.idx.extend((base, base + 1, base + 2))

    def quad(self, a, b, c, d, uv_scale=(1.0, 1.0), force_up=False):
        su, sv = uv_scale
        self.tri(a, b, c, (0, 0), (su, 0), (su, sv), force_up=force_up)
        self.tri(a, c, d, (0, 0), (su, sv), (0, sv), force_up=force_up)

    def box(self, cx: float, cy: float, cz: float, sx: float, sy: float, sz: float):
        hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
        p = [
            (cx - hx, cy - hy, cz + hz), (cx + hx, cy - hy, cz + hz),
            (cx + hx, cy + hy, cz + hz), (cx - hx, cy + hy, cz + hz),
            (cx - hx, cy - hy, cz - hz), (cx + hx, cy - hy, cz - hz),
            (cx + hx, cy + hy, cz - hz), (cx - hx, cy + hy, cz - hz),
        ]
        self.quad(p[0], p[1], p[2], p[3])
        self.quad(p[5], p[4], p[7], p[6])
        self.quad(p[1], p[5], p[6], p[2])
        self.quad(p[4], p[0], p[3], p[7])
        self.quad(p[3], p[2], p[6], p[7])
        self.quad(p[4], p[5], p[1], p[0])

    def cylinder(self, cx: float, cy: float, cz: float, r_bot: float, r_top: float, h: float, segs: int = 20):
        hy = h * 0.5
        for i in range(segs):
            a0 = (i / segs) * math.tau
            a1 = ((i + 1) / segs) * math.tau
            p0 = (cx + math.cos(a0) * r_bot, cy - hy, cz + math.sin(a0) * r_bot)
            p1 = (cx + math.cos(a1) * r_bot, cy - hy, cz + math.sin(a1) * r_bot)
            p2 = (cx + math.cos(a1) * r_top, cy + hy, cz + math.sin(a1) * r_top)
            p3 = (cx + math.cos(a0) * r_top, cy + hy, cz + math.sin(a0) * r_top)
            self.quad(p1, p0, p3, p2, uv_scale=(1 / 2.0, h / 4.0))
        # Top cap
        for i in range(segs):
            a0 = (i / segs) * math.tau
            a1 = ((i + 1) / segs) * math.tau
            self.tri(
                (cx, cy + hy, cz),
                (cx + math.cos(a1) * r_top, cy + hy, cz + math.sin(a1) * r_top),
                (cx + math.cos(a0) * r_top, cy + hy, cz + math.sin(a0) * r_top),
                force_up=True,
            )

    def ribbed_dome(self, cx: float, y_base: float, cz: float, radius: float, height: float, segs: int = 24, rings: int = 10):
        """Hemispherical / flattened UV-mapped dome with CCW outward upward normals."""
        for ri in range(rings):
            t0 = (ri / rings) * (math.pi * 0.5)
            t1 = ((ri + 1) / rings) * (math.pi * 0.5)
            r0, y0 = math.cos(t0) * radius, y_base + math.sin(t0) * height
            r1, y1 = math.cos(t1) * radius, y_base + math.sin(t1) * height
            v0, v1 = ri / rings * 2.0, (ri + 1) / rings * 2.0
            for si in range(segs):
                a0 = (si / segs) * math.tau
                a1 = ((si + 1) / segs) * math.tau
                u0, u1 = (si / segs) * 4.0, ((si + 1) / segs) * 4.0
                p0 = (cx + math.cos(a0) * r0, y0, cz + math.sin(a0) * r0)
                p1 = (cx + math.cos(a1) * r0, y0, cz + math.sin(a1) * r0)
                p2 = (cx + math.cos(a1) * r1, y1, cz + math.sin(a1) * r1)
                p3 = (cx + math.cos(a0) * r1, y1, cz + math.sin(a0) * r1)
                self.tri(p1, p0, p3, (u1, v0), (u0, v0), (u0, v1), force_up=True)
                self.tri(p1, p3, p2, (u1, v0), (u0, v1), (u1, v1), force_up=True)

    def barrel_vault(self, cx: float, y_base: float, cz: float, span_x: float, length_z: float, rise_y: float, segs: int = 20):
        """Standing-seam barrel vault running along Z axis with closed vertical gable ends."""
        hx, hz = span_x * 0.5, length_z * 0.5
        for i in range(segs):
            a0 = (i / segs) * math.pi
            a1 = ((i + 1) / segs) * math.pi
            x0, y0 = math.cos(a0) * hx, y_base + math.sin(a0) * rise_y
            x1, y1 = math.cos(a1) * hx, y_base + math.sin(a1) * rise_y
            u0, u1 = (i / segs) * 6.0, ((i + 1) / segs) * 6.0
            v_len = length_z / 6.0
            p0 = (cx + x0, y0, cz - hz)
            p1 = (cx + x1, y1, cz - hz)
            p2 = (cx + x1, y1, cz + hz)
            p3 = (cx + x0, y0, cz + hz)
            self.tri(p0, p1, p2, (u0, 0), (u1, 0), (u1, v_len), force_up=True)
            self.tri(p0, p2, p3, (u0, 0), (u1, v_len), (u0, v_len), force_up=True)

    def hip_roof(self, cx: float, y_base: float, cz: float, w: float, d: float, h: float, ridge_len: float, uv_tile: float = 3.0):
        hw, hd = w * 0.5, d * 0.5
        hr = min(ridge_len * 0.5, hw * 0.95)
        fl, fr = (cx - hw, y_base, cz + hd), (cx + hw, y_base, cz + hd)
        br, bl = (cx + hw, y_base, cz - hd), (cx - hw, y_base, cz - hd)
        rl, rr = (cx - hr, y_base + h, cz), (cx + hr, y_base + h, cz)
        self.quad(fl, fr, rr, rl, uv_scale=(w / uv_tile, math.hypot(hd, h) / uv_tile), force_up=True)
        self.quad(br, bl, rl, rr, uv_scale=(w / uv_tile, math.hypot(hd, h) / uv_tile), force_up=True)
        self.tri(fr, br, rr, (0, 0), (d / uv_tile, 0), (d * 0.5 / uv_tile, math.hypot(hw - hr, h) / uv_tile), force_up=True)
        self.tri(bl, fl, rl, (0, 0), (d / uv_tile, 0), (d * 0.5 / uv_tile, math.hypot(hw - hr, h) / uv_tile), force_up=True)

    def pitched_skylight(self, cx: float, y_base: float, cz: float, w: float, d: float, rise: float):
        hw, hd = w * 0.5, d * 0.5
        fl, fr = (cx - hw, y_base, cz + hd), (cx + hw, y_base, cz + hd)
        br, bl = (cx + hw, y_base, cz - hd), (cx - hw, y_base, cz - hd)
        rl, rr = (cx - hw, y_base + rise, cz), (cx + hw, y_base + rise, cz)
        self.quad(fl, fr, rr, rl, uv_scale=(w / 2.5, math.hypot(hd, rise) / 2.5), force_up=True)
        self.quad(br, bl, rl, rr, uv_scale=(w / 2.5, math.hypot(hd, rise) / 2.5), force_up=True)
        self.tri(fr, br, rr, force_up=True)
        self.tri(bl, fl, rl, force_up=True)


def write_glb(meshes: list[ArchMesh], textures: dict[str, bytes], out_path: Path, root_dir: Path):
    """Pack ArchMesh list + embedded PNG textures into a glTF 2.0 binary (.glb)."""
    blob = bytearray()
    buffer_views = []
    accessors = []
    primitives = []
    images = []
    tex_defs = []
    samplers = []
    tex_index: dict[str, int] = {}

    def add_bv(raw: bytes, target: int | None = None) -> int:
        while len(blob) % 4 != 0:
            blob.append(0)
        off = len(blob)
        blob.extend(raw)
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(raw)}
        if target is not None:
            bv["target"] = target
        buffer_views.append(bv)
        return len(buffer_views) - 1

    if textures:
        samplers.append({"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497})
        for key, png_raw in textures.items():
            bv_idx = add_bv(png_raw)
            images.append({"bufferView": bv_idx, "mimeType": "image/png"})
            tex_index[key] = len(tex_defs)
            tex_defs.append({"sampler": 0, "source": len(images) - 1})

    for m in meshes:
        if not m.idx:
            continue
        p_raw = struct.pack(f"<{len(m.pos)}f", *m.pos)
        n_raw = struct.pack(f"<{len(m.norm)}f", *m.norm)
        u32 = max(m.idx) >= 65535
        i_raw = struct.pack(f"<{len(m.idx)}{'I' if u32 else 'H'}", *m.idx)
        xs, ys, zs = m.pos[0::3], m.pos[1::3], m.pos[2::3]
        p_acc = len(accessors)
        accessors.append({
            "bufferView": add_bv(p_raw, 34962),
            "componentType": 5126,
            "count": len(m.pos) // 3,
            "type": "VEC3",
            "min": [min(xs), min(ys), min(zs)],
            "max": [max(xs), max(ys), max(zs)],
        })
        n_acc = len(accessors)
        accessors.append({
            "bufferView": add_bv(n_raw, 34962),
            "componentType": 5126,
            "count": len(m.norm) // 3,
            "type": "VEC3",
        })
        attrs = {"POSITION": p_acc, "NORMAL": n_acc}
        if m.has_uv and m.uv:
            uv_raw = struct.pack(f"<{len(m.uv)}f", *m.uv)
            uv_acc = len(accessors)
            accessors.append({
                "bufferView": add_bv(uv_raw, 34962),
                "componentType": 5126,
                "count": len(m.uv) // 2,
                "type": "VEC2",
            })
            attrs["TEXCOORD_0"] = uv_acc
        i_acc = len(accessors)
        accessors.append({
            "bufferView": add_bv(i_raw, 34963),
            "componentType": 5125 if u32 else 5123,
            "count": len(m.idx),
            "type": "SCALAR",
        })
        primitives.append({"attributes": attrs, "indices": i_acc, "material": m.material})

    while len(blob) % 4 != 0:
        blob.append(0)

    gltf: dict = {
        "asset": {"version": "2.0", "generator": "AmritaVerse v8.0 arch_kit.py (original MIT)"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": out_path.stem}],
        "meshes": [{"name": out_path.stem, "primitives": primitives}],
        "materials": shared_pbr_materials(tex_index),
        "buffers": [{"byteLength": len(blob)}],
        "bufferViews": buffer_views,
        "accessors": accessors,
    }
    if images:
        gltf["images"] = images
        gltf["textures"] = tex_defs
        gltf["samplers"] = samplers

    j_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(j_bytes) % 4 != 0:
        j_bytes += b" "
    total = 12 + 8 + len(j_bytes) + 8 + len(blob)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(
        struct.pack("<III", 0x46546C67, 2, total)
        + struct.pack("<II", len(j_bytes), 0x4E4F534A)
        + j_bytes
        + struct.pack("<II", len(blob), 0x004E4942)
        + bytes(blob)
    )
    verts = sum(len(m.pos) // 3 for m in meshes)
    tris = sum(len(m.idx) // 3 for m in meshes)
    size = out_path.stat().st_size
    print(f"Wrote {out_path.relative_to(root_dir)}: {size:,} B | {verts} verts | {tris} tris")
    return size, verts, tris
