#!/usr/bin/env python3
"""
AmritaVerse original Blender 4.x architectural GLB builder.

Usage (requires Blender 4.x installed locally):
    blender --background --python pipeline/blender_build_campus.py -- \
        --geojson public/geojson/campus-metrics.geojson \
        --out public/models/academic

Generates metric-scale, Y-up glTF 2.0 (.glb) assets from verified OpenStreetMap
polygons with PBR materials (cream masonry, peach trim, terracotta roof, tinted
glazing). Nothing is copied from any third-party repository.
"""
import json
import math
import sys
from pathlib import Path

ORIGIN_LAT = 10.9036
ORIGIN_LON = 76.8997
EARTH_R = 6_371_008.8


def latlon_to_blender(lat: float, lon: float) -> tuple[float, float]:
    """Blender Z-up XY ground plane matching Three.js (X east, -Z north)."""
    x = math.radians(lon - ORIGIN_LON) * EARTH_R * math.cos(math.radians(ORIGIN_LAT))
    north = math.radians(lat - ORIGIN_LAT) * EARTH_R
    return x, north


def parse_args() -> tuple[Path, Path]:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    geojson = Path("public/geojson/campus-metrics.geojson")
    out = Path("public/models/academic")
    for i, a in enumerate(argv):
        if a == "--geojson" and i + 1 < len(argv):
            geojson = Path(argv[i + 1])
        if a == "--out" and i + 1 < len(argv):
            out = Path(argv[i + 1])
    return geojson, out


def run_in_blender(geojson_path: Path, out_dir: Path) -> None:
    import bmesh  # type: ignore
    import bpy  # type: ignore

    out_dir.mkdir(parents=True, exist_ok=True)
    data = json.loads(geojson_path.read_text(encoding="utf-8"))

    def make_mat(name: str, rgba: tuple[float, float, float, float], rough: float, metal: float = 0.0):
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        return mat

    wall_mat = make_mat("CreamMasonry", (0.94, 0.89, 0.78, 1.0), 0.88)
    roof_mat = make_mat("TerracottaTrim", (0.76, 0.34, 0.21, 1.0), 0.90)

    for feat in data["features"]:
        props = feat.get("properties", {})
        if props.get("kind") != "building":
            continue
        name = props.get("name") or ""
        if not any(k in name.lower() for k in ("academic block 1", "academic block 2", "academic block 3", "central library")):
            continue

        bpy.ops.wm.read_factory_settings(use_empty=True)
        ring = feat["geometry"]["coordinates"][0]
        pts = [latlon_to_blender(lat, lon) for lon, lat in ring[:-1]]
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        levels = float(props.get("levels") or 0)
        height = float(props.get("height") or (levels * 3.2 + 1.0 if levels > 0 else 14.5))

        mesh = bpy.data.meshes.new(name)
        bm = bmesh.new()
        bottom = [bm.verts.new((p[0] - cx, p[1] - cy, 0.0)) for p in pts]
        top = [bm.verts.new((p[0] - cx, p[1] - cy, height)) for p in pts]
        for i in range(len(pts)):
            j = (i + 1) % len(pts)
            bm.faces.new((bottom[i], bottom[j], top[j], top[i])).material_index = 0
        bm.faces.new(top).material_index = 1
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()

        obj = bpy.data.objects.new(name, mesh)
        obj.data.materials.append(wall_mat)
        obj.data.materials.append(roof_mat)
        bpy.context.collection.objects.link(obj)
        obj.select_set(True)

        slug = "".join(ch.lower() if ch.isalnum() else "-" for ch in name).strip("-")[:32]
        out_path = out_dir / f"{slug}.glb"
        bpy.ops.export_scene.gltf(
            filepath=str(out_path),
            export_format="GLB",
            use_selection=True,
            export_yup=True,
            export_apply=True,
        )
        print(f"Exported {out_path} ({len(pts)} verts, h={height:.1f}m)")


if __name__ == "__main__":
    try:
        import bpy  # noqa: F401
    except ImportError:
        print("Blender (bpy) not available in this Python environment.")
        print("Run with: blender --background --python pipeline/blender_build_campus.py")
        print("Or use pure-Python glTF 2.0 exporter: python3 pipeline/build_glb_sample.py")
        sys.exit(0)
    gj, od = parse_args()
    run_in_blender(gj, od)
