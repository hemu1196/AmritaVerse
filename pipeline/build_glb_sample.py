#!/usr/bin/env python3
"""
Pure-Python valid binary glTF 2.0 (.glb) exporter (zero third-party deps).

Exports verified OpenStreetMap footprint massings into public/models/academic/
plus public/models/manifest.json so the Three.js GLTFLoader hook can load them
seamlessly — ready to be replaced one-for-one with Blender-sculpted Draco GLBs.
"""
import json
import math
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GEOJSON = ROOT / "public" / "geojson" / "campus-metrics.geojson"
OUT_DIR = ROOT / "public" / "models" / "academic"
MANIFEST = ROOT / "public" / "models" / "manifest.json"

ORIGIN_LAT = 10.9036
ORIGIN_LON = 76.8997
EARTH_R = 6_371_008.8


def latlon_to_local(lat: float, lon: float) -> tuple[float, float]:
    x = math.radians(lon - ORIGIN_LON) * EARTH_R * math.cos(math.radians(ORIGIN_LAT))
    z = -math.radians(lat - ORIGIN_LAT) * EARTH_R
    return x, z


def build_prism_glb(pts_xz: list[tuple[float, float]], height: float, out_path: Path) -> dict:
    # Triangulate perimeter walls around origin-centred footprint (CCW outward)
    cx = sum(p[0] for p in pts_xz) / len(pts_xz)
    cz = sum(p[1] for p in pts_xz) / len(pts_xz)
    local = [(p[0] - cx, p[1] - cz) for p in pts_xz]

    positions: list[float] = []
    normals: list[float] = []
    indices: list[int] = []

    for i in range(len(local)):
        x0, z0 = local[i]
        x1, z1 = local[(i + 1) % len(local)]
        dx, dz = x1 - x0, z1 - z0
        ln = math.hypot(dx, dz) or 1.0
        nx, nz = -dz / ln, dx / ln
        base = len(positions) // 3
        positions.extend([x0, 0.0, z0, x1, 0.0, z1, x1, height, z1, x0, height, z0])
        normals.extend([nx, 0.0, nz] * 4)
        indices.extend([base, base + 1, base + 2, base, base + 2, base + 3])

    pos_bytes = struct.pack(f"<{len(positions)}f", *positions)
    norm_bytes = struct.pack(f"<{len(normals)}f", *normals)
    idx_bytes = struct.pack(f"<{len(indices)}H", *indices)
    # Pad each chunk to 4-byte alignment
    while len(idx_bytes) % 4:
        idx_bytes += b"\x00"
    bin_blob = pos_bytes + norm_bytes + idx_bytes

    xs = positions[0::3]
    ys = positions[1::3]
    zs = positions[2::3]
    gltf = {
        "asset": {"version": "2.0", "generator": "AmritaVerse Python GLB Pipeline 5.1"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": out_path.stem}],
        "materials": [{
            "name": "CreamMasonry",
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.95, 0.91, 0.82, 1.0],
                "metallicFactor": 0.0,
                "roughnessFactor": 0.88,
            },
        }],
        "meshes": [{
            "primitives": [{
                "attributes": {"POSITION": 0, "NORMAL": 1},
                "indices": 2,
                "material": 0,
            }],
        }],
        "buffers": [{"byteLength": len(bin_blob)}],
        "bufferViews": [
            {"buffer": 0, "byteOffset": 0, "byteLength": len(pos_bytes), "target": 34962},
            {"buffer": 0, "byteOffset": len(pos_bytes), "byteLength": len(norm_bytes), "target": 34962},
            {"buffer": 0, "byteOffset": len(pos_bytes) + len(norm_bytes), "byteLength": len(indices) * 2, "target": 34963},
        ],
        "accessors": [
            {
                "bufferView": 0, "componentType": 5126, "count": len(positions) // 3, "type": "VEC3",
                "min": [min(xs), min(ys), min(zs)], "max": [max(xs), max(ys), max(zs)],
            },
            {"bufferView": 1, "componentType": 5126, "count": len(normals) // 3, "type": "VEC3"},
            {"bufferView": 2, "componentType": 5123, "count": len(indices), "type": "SCALAR"},
        ],
    }
    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_blob)
    glb = (
        struct.pack("<III", 0x46546C67, 2, total_len)  # 'glTF', version 2
        + struct.pack("<II", len(json_bytes), 0x4E4F534A)  # 'JSON'
        + json_bytes
        + struct.pack("<II", len(bin_blob), 0x004E4942)  # 'BIN\0'
        + bin_blob
    )
    out_path.write_bytes(glb)
    return {
        "file": f"models/academic/{out_path.name}",
        "bytes": len(glb),
        "centerLocal": {"x": round(cx, 2), "z": round(cz, 2)},
        "heightM": height,
        "vertices": len(positions) // 3,
    }


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    data = json.loads(GEOJSON.read_text(encoding="utf-8"))
    entries = []
    for feat in data["features"]:
        props = feat.get("properties", {})
        if props.get("kind") != "building":
            continue
        name = props.get("name") or ""
        if "academic block 1" not in name.lower():
            continue
        ring = feat["geometry"]["coordinates"][0]
        pts = [latlon_to_local(lat, lon) for lon, lat in ring[:-1]]
        meta = build_prism_glb(pts, 14.5, OUT_DIR / "ab1-footprint.glb")
        entries.append({
            "id": feat["id"],
            "name": name,
            "enabled": False,  # Procedural multi-wing hero remains active until Blender-sculpted GLB replaces it
            "status": "pipeline-verified-footprint-glb",
            "license": "Original (derived from © OpenStreetMap contributors, ODbL)",
            **meta,
        })

    manifest = {
        "version": "5.1.0",
        "origin": {"lat": ORIGIN_LAT, "lon": ORIGIN_LON, "scale": "1 unit = 1 metre"},
        "note": "Set enabled=true after replacing with a Blender-authored Draco GLB to override the procedural hero.",
        "models": entries,
    }
    MANIFEST.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Generated {len(entries)} valid glTF 2.0 GLB(s) and manifest -> {MANIFEST}")


if __name__ == "__main__":
    main()
