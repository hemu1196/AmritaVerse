#!/usr/bin/env python3
"""
AmritaVerse — Pure-Python UV-Textured 3D Pitched Campus Roofs GLB Builder.

Uses Pillow (PIL) + standard library to embed real procedural Mangalore
terracotta clay-tile and ribbed standing-seam metal PNG textures directly
inside a single optimized binary glTF 2.0 asset:
    public/models/campus/pitched-roofs.glb

Geometry covers real verified OpenStreetMap building footprints from
public/geojson/amrita-osm-snapshot.json:
  - 4-wing 3D sloped pitched/hipped terracotta roofs wrapping open-air
    courtyard hostels (matching computeCourtyardHole() in src/scene/polyGeom.ts)
    with raised ridge beams and overhanging eaves.
  - Hipped terracotta roofs on rectangular hostels, canteens, messes & shrines.
  - Raised ribbed clerestory roof monitors on workshops / research halls / gyms.

Metric Y-up, origin at (10.9036, 76.8997), X east, Z south.
"""
import io
import json
import math
import random
import re
import struct
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SNAP = ROOT / "public" / "geojson" / "amrita-osm-snapshot.json"
OUT_GLB = ROOT / "public" / "models" / "campus" / "pitched-roofs.glb"
MANIFEST = ROOT / "public" / "models" / "manifest.json"

ORIGIN_LAT = 10.9036
ORIGIN_LON = 76.8997
EARTH_R = 6_371_008.8


def latlon_to_local(lat: float, lon: float) -> tuple[float, float]:
    x = math.radians(lon - ORIGIN_LON) * EARTH_R * math.cos(math.radians(ORIGIN_LAT))
    z = -math.radians(lat - ORIGIN_LAT) * EARTH_R
    return x, z


def make_terracotta_png() -> bytes:
    """Crisp 256x256 seamless Mangalore terracotta clay-tile texture."""
    w, h = 256, 256
    img = Image.new("RGB", (w, h), (168, 72, 46))
    d = ImageDraw.Draw(img)
    rng = random.Random(4242)
    rows, cols = 16, 16
    cw, ch = w // cols, h // rows
    for r in range(rows):
        off = (r % 2) * (cw // 2)
        for c in range(-1, cols + 1):
            x0 = c * cw + off
            y0 = r * ch
            v = rng.randint(-14, 14)
            base = (max(0, min(255, 182 + v)), max(0, min(255, 84 + int(v * 0.65))), max(0, min(255, 52 + int(v * 0.5))))
            d.rectangle([x0 + 1, y0 + 1, x0 + cw - 1, y0 + ch - 1], fill=base)
            # Tile flute highlight + overlap shadow
            d.line([(x0 + 3, y0 + 2), (x0 + 3, y0 + ch - 2)], fill=(224, 128, 88), width=2)
            d.line([(x0 + 1, y0 + ch - 1), (x0 + cw - 1, y0 + ch - 1)], fill=(110, 42, 26), width=2)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def make_standing_seam_png() -> bytes:
    """Crisp 256x256 architectural standing-seam ivory/slate metal roof texture."""
    w, h = 256, 256
    img = Image.new("RGB", (w, h), (196, 202, 208))
    d = ImageDraw.Draw(img)
    rng = random.Random(9001)
    for x in range(0, w, 16):
        v = rng.randint(-6, 6)
        d.rectangle([x, 0, x + 15, h], fill=(198 + v, 204 + v, 210 + v))
        d.line([(x, 0), (x, h)], fill=(138, 146, 156), width=2)
        d.line([(x + 2, 0), (x + 2, h)], fill=(228, 232, 236), width=1)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def polygon_area(pts: list[tuple[float, float]]) -> float:
    s = 0.0
    for i in range(len(pts)):
        x1, z1 = pts[i]
        x2, z2 = pts[(i + 1) % len(pts)]
        s += x1 * z2 - x2 * z1
    return abs(s) * 0.5


def oobb(pts: list[tuple[float, float]]):
    """Oriented bounding box aligned along the longest polygon edge."""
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
    umin, umax = min(us), max(us)
    vmin, vmax = min(vs), max(vs)
    cu = (umin + umax) * 0.5
    cv = (vmin + vmax) * 0.5
    midx = cx + cu * ax + cv * fx
    midz = cz + cu * az + cv * fz
    return midx, midz, ax, az, fx, fz, umax - umin, vmax - vmin


def norm_tri(a, b, c):
    ux, uy, uz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
    vx, vy, vz = c[0] - a[0], c[1] - a[1], c[2] - a[2]
    nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
    ln = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
    if ny < 0:
        nx, ny, nz = -nx, -ny, -nz
    return (nx / ln, ny / ln, nz / ln)


class RoofGlb:
    def __init__(self):
        # 0: terracotta tile textured, 1: standing-seam metal textured, 2: ivory ridge/trim
        self.buckets: dict[int, tuple[list[float], list[float], list[float], list[int]]] = {
            0: ([], [], [], []),
            1: ([], [], [], []),
            2: ([], [], [], []),
        }

    def add_quad(self, mat: int, p0, p1, p2, p3, uv_scale=8.0):
        # Guarantee CCW upward-facing winding so sunlit faces never self-shadow dark!
        ux, uy, uz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
        vx, vy, vz = p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]
        ny = uz * vx - ux * vz
        if ny < 0:
            p1, p3 = p3, p1
        n = norm_tri(p0, p1, p2)
        pos, norm, uv, idx = self.buckets[mat]
        base = len(pos) // 3
        for p in (p0, p1, p2, p3):
            pos.extend(p)
            norm.extend(n)
            uv.extend([p[0] / uv_scale, p[2] / uv_scale])
        idx.extend([base, base + 1, base + 2, base, base + 2, base + 3])

    def add_tri(self, mat: int, p0, p1, p2, uv_scale=8.0):
        ux, uy, uz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
        vx, vy, vz = p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]
        if uz * vx - ux * vz < 0:
            p1, p2 = p2, p1
        n = norm_tri(p0, p1, p2)
        pos, norm, uv, idx = self.buckets[mat]
        base = len(pos) // 3
        for p in (p0, p1, p2):
            pos.extend(p)
            norm.extend(n)
            uv.extend([p[0] / uv_scale, p[2] / uv_scale])
        idx.extend([base, base + 1, base + 2])

    def add_hipped(self, mat: int, mx, mz, ax, az, fx, fz, w, d, y0, rise, overhang=0.65):
        """3D hipped roof oriented cleanly along (ax,az) x (fx,fz)."""
        hw, hd = w / 2 + overhang, d / 2 + overhang
        if hw < hd:
            # Swap axes so ridge always runs along the long dimension
            ax, az, fx, fz = fx, fz, -ax, -az
            hw, hd = hd, hw
        ridge_hw = max(0.3, hw - hd * 0.72)

        def pt(u, v, y):
            return (mx + u * ax + v * fx, y, mz + u * az + v * fz)

        c0 = pt(-hw, hd, y0)
        c1 = pt(hw, hd, y0)
        c2 = pt(hw, -hd, y0)
        c3 = pt(-hw, -hd, y0)
        r0 = pt(-ridge_hw, 0, y0 + rise)
        r1 = pt(ridge_hw, 0, y0 + rise)

        self.add_quad(mat, c0, c1, r1, r0, 7.5)
        self.add_quad(mat, c2, c3, r0, r1, 7.5)
        self.add_tri(mat, c1, c2, r1, 7.5)
        self.add_tri(mat, c3, c0, r0, 7.5)
        # Crisp ivory ridge cap beam along peak
        rw = 0.24
        self.add_quad(2, pt(-ridge_hw, rw, y0 + rise + 0.08), pt(ridge_hw, rw, y0 + rise + 0.08),
                      pt(ridge_hw, -rw, y0 + rise + 0.08), pt(-ridge_hw, -rw, y0 + rise + 0.08), 6.0)

    def add_courtyard_pitched_ring(self, mat: int, mx, mz, ax, az, fx, fz, w, d, wing_w, y0, rise):
        """4-wing pitched terracotta roof ring wrapping a hollow open-air courtyard!"""
        hw, hd = w / 2 + 0.35, d / 2 + 0.35
        ihw = max(4.0, hw - wing_w)
        ihd = max(4.0, hd - wing_w)
        rhw = (hw + ihw) * 0.5
        rhd = (hd + ihd) * 0.5

        def pt(u, v, y):
            return (mx + u * ax + v * fx, y, mz + u * az + v * fz)

        # Outer corners, inner corners, and ridge rectangle
        o = [pt(-hw, -hd, y0), pt(hw, -hd, y0), pt(hw, hd, y0), pt(-hw, hd, y0)]
        inn = [pt(-ihw, -ihd, y0), pt(ihw, -ihd, y0), pt(ihw, ihd, y0), pt(-ihw, ihd, y0)]
        r = [pt(-rhw, -rhd, y0 + rise), pt(rhw, -rhd, y0 + rise), pt(rhw, rhd, y0 + rise), pt(-rhw, rhd, y0 + rise)]

        for i in range(4):
            j = (i + 1) % 4
            # Outer slope down toward perimeter wall
            self.add_quad(mat, o[i], o[j], r[j], r[i], 7.5)
            # Inner slope down toward open-air courtyard!
            self.add_quad(mat, r[i], r[j], inn[j], inn[i], 7.5)
            # Crisp ivory ridge cap along peak of each wing
            du, dv = (r[j][0] - r[i][0]), (r[j][2] - r[i][2])
            ln = math.hypot(du, dv) or 1.0
            nx, nz = -dv / ln * 0.22, du / ln * 0.22
            ytop = y0 + rise + 0.08
            self.add_quad(
                2,
                (r[i][0] + nx, ytop, r[i][2] + nz),
                (r[j][0] + nx, ytop, r[j][2] + nz),
                (r[j][0] - nx, ytop, r[j][2] - nz),
                (r[i][0] - nx, ytop, r[i][2] - nz),
                6.0,
            )

    def add_monitor(self, mx, mz, ax, az, fx, fz, w, d, y0, rise):
        """Standing-seam raised pitched clerestory monitor for workshops/halls."""
        for frac in (-0.24, 0.24):
            omx = mx + frac * d * fx
            omz = mz + frac * d * fz
            self.add_hipped(1, omx, omz, ax, az, fx, fz, w * 0.84, d * 0.28, y0, rise, 0.2)

    def write(self, out_path: Path) -> tuple[int, int, int]:
        out_path.parent.mkdir(parents=True, exist_ok=True)
        blob = bytearray()
        buffer_views = []
        accessors = []
        primitives = []

        # Embed both PNG textures right inside the GLB binary!
        tex_pngs = [make_terracotta_png(), make_standing_seam_png()]
        img_defs = []
        for idx_img, png_bytes in enumerate(tex_pngs):
            off = len(blob)
            blob.extend(png_bytes)
            while len(blob) % 4:
                blob.append(0)
            bv = len(buffer_views)
            buffer_views.append({"buffer": 0, "byteOffset": off, "byteLength": len(png_bytes)})
            img_defs.append({"bufferView": bv, "mimeType": "image/png", "name": f"roof_tex_{idx_img}"})

        total_verts = total_tris = 0
        for mat_idx, (pos, norm, uv, idx) in sorted(self.buckets.items()):
            if not pos:
                continue
            vc = len(pos) // 3
            total_verts += vc
            total_tris += len(idx) // 3

            p_b = struct.pack(f"<{len(pos)}f", *pos)
            n_b = struct.pack(f"<{len(norm)}f", *norm)
            u_b = struct.pack(f"<{len(uv)}f", *uv)
            use_u32 = vc > 65535
            i_b = struct.pack(f"<{len(idx)}{'I' if use_u32 else 'H'}", *idx)
            while len(i_b) % 4:
                i_b += b"\x00"

            p_off = len(blob); blob.extend(p_b)
            n_off = len(blob); blob.extend(n_b)
            u_off = len(blob); blob.extend(u_b)
            i_off = len(blob); blob.extend(i_b)

            bv_p = len(buffer_views); buffer_views.append({"buffer": 0, "byteOffset": p_off, "byteLength": len(p_b), "target": 34962})
            bv_n = len(buffer_views); buffer_views.append({"buffer": 0, "byteOffset": n_off, "byteLength": len(n_b), "target": 34962})
            bv_u = len(buffer_views); buffer_views.append({"buffer": 0, "byteOffset": u_off, "byteLength": len(u_b), "target": 34962})
            bv_i = len(buffer_views); buffer_views.append({"buffer": 0, "byteOffset": i_off, "byteLength": len(i_b), "target": 34963})

            xs, ys, zs = pos[0::3], pos[1::3], pos[2::3]
            a_p = len(accessors); accessors.append({"bufferView": bv_p, "componentType": 5126, "count": vc, "type": "VEC3", "min": [min(xs), min(ys), min(zs)], "max": [max(xs), max(ys), max(zs)]})
            a_n = len(accessors); accessors.append({"bufferView": bv_n, "componentType": 5126, "count": vc, "type": "VEC3"})
            a_u = len(accessors); accessors.append({"bufferView": bv_u, "componentType": 5126, "count": vc, "type": "VEC2"})
            a_i = len(accessors); accessors.append({"bufferView": bv_i, "componentType": 5125 if use_u32 else 5123, "count": len(idx), "type": "SCALAR"})

            primitives.append({"attributes": {"POSITION": a_p, "NORMAL": a_n, "TEXCOORD_0": a_u}, "indices": a_i, "material": mat_idx})

        gltf = {
            "asset": {"version": "2.0", "generator": "AmritaVerse Python Pitched-Roof PBR GLB Builder"},
            "scene": 0,
            "scenes": [{"nodes": [0]}],
            "nodes": [{"mesh": 0, "name": "campus-pitched-roofs"}],
            "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}],
            "images": img_defs,
            "textures": [{"source": 0, "sampler": 0}, {"source": 1, "sampler": 0}],
            "materials": [
                {"name": "TerracottaMangaloreTile", "doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0.0, "roughnessFactor": 0.80}},
                {"name": "StandingSeamMetal", "doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": 1}, "metallicFactor": 0.35, "roughnessFactor": 0.48}},
                {"name": "IvoryRidgeCap", "doubleSided": True, "pbrMetallicRoughness": {"baseColorFactor": [0.89, 0.62, 0.44, 1.0], "metallicFactor": 0.0, "roughnessFactor": 0.78}},
            ],
            "meshes": [{"primitives": primitives}],
            "buffers": [{"byteLength": len(blob)}],
            "bufferViews": buffer_views,
            "accessors": accessors,
        }
        jb = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
        while len(jb) % 4:
            jb += b" "
        total_len = 12 + 8 + len(jb) + 8 + len(blob)
        glb = (
            struct.pack("<III", 0x46546C67, 2, total_len)
            + struct.pack("<II", len(jb), 0x4E4F534A)
            + jb
            + struct.pack("<II", len(blob), 0x004E4942)
            + bytes(blob)
        )
        out_path.write_bytes(glb)
        return len(glb), total_verts, total_tris


def est_height(tags: dict, area: float) -> float:
    # Matches src/gis/osm.ts EXACTLY so every pitched roof seats flush on its wall!
    if "height" in tags:
        try:
            v = float(re.sub(r"[^0-9.]", "", str(tags["height"])))
            if math.isfinite(v) and v > 0:
                return min(80.0, v)
        except ValueError:
            pass
    if "building:levels" in tags:
        try:
            lv = float(str(tags["building:levels"]))
            if math.isfinite(lv) and lv > 0:
                return min(80.0, lv * 3.2 + 1.0)
        except ValueError:
            pass
    by_type = {
        "dormitory": 15.0, "university": 16.0, "school": 12.0, "college": 14.0, "apartments": 15.0,
        "residential": 9.0, "house": 7.0, "detached": 7.0, "industrial": 8.0, "warehouse": 8.0,
        "hospital": 14.0, "church": 12.0, "temple": 12.0, "mosque": 12.0, "sports_hall": 10.0,
        "retail": 6.0, "commercial": 9.0, "office": 14.0, "hotel": 15.0, "civic": 10.0, "public": 10.0,
        "roof": 4.0, "shed": 3.5, "garage": 3.5, "garages": 3.5, "hut": 3.5, "construction": 6.0,
    }
    b = str(tags.get("building", "")).lower()
    if b in by_type:
        return by_type[b]
    name = str(tags.get("name", "")).lower()
    if any(k in name for k in ("bhavanam", "hostel")):
        return 15.0
    if any(k in name for k in ("canteen", "mess", "kitchen", "bank")):
        return 6.0
    if any(k in name for k in ("auditorium", "amriteshwari")):
        return 12.0
    if "library" in name:
        return 14.0
    if any(k in name for k in ("academic", "school of business", "cir")):
        return 15.0
    if "shrine" in name or "temple" in name:
        return 12.0
    _ = area
    return 9.0


def main() -> None:
    snap = json.loads(SNAP.read_text(encoding="utf-8"))
    rb = RoofGlb()
    built = []
    for el in snap["elements"]:
        tags = el.get("tags") or {}
        if not tags.get("building") or not el.get("geometry"):
            continue
        name = tags.get("name", "") or ""
        nl = name.lower()
        # Skip AB I (has custom 6-wing hero roof), AB II, AB III, Library, CIR, Auditorium (custom roof details)
        if any(k in nl for k in ("academic block 1", "ab 1", "academic block 2", "ab 2", "academic block 3", "ab 3", "central library", "corporate and industry", "auditorium", "amriteshwari")):
            continue
        pts = [latlon_to_local(g["lat"], g["lon"]) for g in el["geometry"]]
        if len(pts) > 2 and pts[0] == pts[-1]:
            pts = pts[:-1]
        if len(pts) < 4:
            continue
        area = polygon_area(pts)
        mx, mz, ax, az, fx, fz, w, d = oobb(pts)
        h = est_height(tags, area)
        aspect = max(w, d) / max(1.0, min(w, d))
        is_hostel = "bhavanam" in nl or "hostel" in nl or str(tags.get("building", "")).lower() == "dormitory"
        is_food = "canteen" in nl or "mess" in nl or "kitchen" in nl
        is_work = "workshop" in nl or "research" in nl or "gym" in nl

        if is_hostel and area >= 2100 and len(pts) <= 12 and min(w, d) >= 34 and aspect <= 2.1:
            if "gauthama" in nl or "gautama" in nl:
                # Gauthama outer envelope is solid (not notched) -> grand double-slope hipped roof!
                rb.add_hipped(0, mx, mz, ax, az, fx, fz, w * 0.95, d * 0.95, h + 0.08, 4.6, 0.25)
                built.append(f"hip-grand:{name or el['id']}")
            else:
                # Real 4-wing 3D sloped terracotta courtyard roof ring!
                rb.add_courtyard_pitched_ring(0, mx, mz, ax, az, fx, fz, w * 0.96, d * 0.96, 10.8, h + 0.08, 2.75)
                built.append(f"ring:{name or el['id']}")
        elif (is_hostel or is_food or "bank" in nl or "shrine" in nl) and len(pts) <= 8 and aspect <= 3.2 and area >= 180 and area < 2100:
            rb.add_hipped(0, mx, mz, ax, az, fx, fz, w * 0.94, d * 0.94, h + 0.08, min(3.2, min(w, d) * 0.19), 0.35)
            built.append(f"hip:{name or el['id']}")
        elif is_work and len(pts) <= 8 and area >= 350:
            rb.add_monitor(mx, mz, ax, az, fx, fz, w, d, h + 0.08, 2.2)
            built.append(f"mon:{name or el['id']}")

    size_b, verts, tris = rb.write(OUT_GLB)
    print(f"Exported {OUT_GLB.relative_to(ROOT)}: {size_b} B ({verts} verts, {tris} tris, {len(built)} pitched roofs)")
    for b in built[:20]:
        print(" ", b)

    # Register live in public/models/manifest.json
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    manifest["models"] = [m for m in manifest["models"] if m["id"] != "campus/pitched-roofs"]
    manifest["models"].append({
        "id": "campus/pitched-roofs",
        "name": "Campus Pitched Terracotta & Standing-Seam Roofs",
        "file": "models/campus/pitched-roofs.glb",
        "enabled": True,
        "centerLocal": {"x": 0.0, "z": 0.0},
        "rotationY": 0.0,
        "heightM": 17.5,
        "bytes": size_b,
        "vertices": verts,
        "triangles": tris,
        "roofCount": len(built),
        "status": "live-integrated (embedded PBR PNG textures; real 3D sloped roofs)",
        "license": "Original AmritaVerse asset (OSM ODbL footprints)",
    })
    manifest["version"] = "5.4.1"
    MANIFEST.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
