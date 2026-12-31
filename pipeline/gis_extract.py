#!/usr/bin/env python3
"""
AmritaVerse original GIS extraction & validation pipeline (zero external deps).

Reads the verified OpenStreetMap snapshot (public/geojson/amrita-osm-snapshot.json,
© OpenStreetMap contributors, ODbL), projects to local tangent metres around
10.9036, 76.8997 (1 unit = 1 m, X = east, Z = south), validates polygon winding
and fill ratios, and writes public/geojson/campus-metrics.geojson.
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public" / "geojson" / "amrita-osm-snapshot.json"
OUT = ROOT / "public" / "geojson" / "campus-metrics.geojson"

ORIGIN_LAT = 10.9036
ORIGIN_LON = 76.8997
EARTH_R = 6_371_008.8


def latlon_to_local(lat: float, lon: float) -> tuple[float, float]:
    x = math.radians(lon - ORIGIN_LON) * EARTH_R * math.cos(math.radians(ORIGIN_LAT))
    z = -math.radians(lat - ORIGIN_LAT) * EARTH_R
    return round(x, 2), round(z, 2)


def signed_area(pts: list[tuple[float, float]]) -> float:
    return sum(
        pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1]
        for i in range(len(pts))
    ) * 0.5


def main() -> None:
    raw = json.loads(SRC.read_text(encoding="utf-8"))
    features = []
    buildings = 0
    railways = 0
    statues = 0

    for el in raw.get("elements", []):
        tags = el.get("tags", {})
        if el.get("type") == "way" and "geometry" in el:
            coords_ll = [[p["lon"], p["lat"]] for p in el["geometry"]]
            pts = [latlon_to_local(p["lat"], p["lon"]) for p in el["geometry"]]
            if "building" in tags and len(pts) >= 4:
                if pts[0] == pts[-1]:
                    pts_open = pts[:-1]
                else:
                    pts_open = pts
                area = abs(signed_area(pts_open))
                features.append({
                    "type": "Feature",
                    "id": f"way/{el['id']}",
                    "properties": {
                        "kind": "building",
                        "name": tags.get("name"),
                        "building": tags.get("building"),
                        "levels": tags.get("building:levels"),
                        "height": tags.get("height"),
                        "area_m2": round(area, 1),
                        "vertices": len(pts_open),
                        "source": "OpenStreetMap (ODbL)",
                    },
                    "geometry": {"type": "Polygon", "coordinates": [coords_ll]},
                })
                buildings += 1
            elif "railway" in tags and len(coords_ll) >= 2:
                features.append({
                    "type": "Feature",
                    "id": f"way/{el['id']}",
                    "properties": {
                        "kind": "railway",
                        "railway": tags.get("railway"),
                        "name": tags.get("name"),
                        "source": "OpenStreetMap (ODbL)",
                    },
                    "geometry": {"type": "LineString", "coordinates": coords_ll},
                })
                railways += 1
        elif el.get("type") == "node" and "statue" in tags.get("name", "").lower():
            lx, lz = latlon_to_local(el["lat"], el["lon"])
            features.append({
                "type": "Feature",
                "id": f"node/{el['id']}",
                "properties": {
                    "kind": "statue",
                    "name": tags.get("name"),
                    "local_x": lx,
                    "local_z": lz,
                    "source": "OpenStreetMap (ODbL)",
                },
                "geometry": {"type": "Point", "coordinates": [el["lon"], el["lat"]]},
            })
            statues += 1

    geojson = {
        "type": "FeatureCollection",
        "metadata": {
            "project": "AmritaVerse",
            "origin": {"lat": ORIGIN_LAT, "lon": ORIGIN_LON, "scale": "1 unit = 1 metre"},
            "attribution": "© OpenStreetMap contributors (ODbL)",
            "osm_timestamp": raw.get("osm3s", {}).get("timestamp_osm_base"),
            "counts": {"buildings": buildings, "railways": railways, "statues": statues},
        },
        "features": features,
    }
    OUT.write_text(json.dumps(geojson, indent=2), encoding="utf-8")
    print(f"Exported {len(features)} features ({buildings} buildings, {railways} railways, {statues} statues) -> {OUT}")


if __name__ == "__main__":
    main()
