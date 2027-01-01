#!/usr/bin/env python3
"""Validate every GLB binary referenced by public/models/manifest.json."""
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "public" / "models" / "manifest.json"
data = json.loads(MANIFEST.read_text(encoding="utf-8"))

errors = []
live_bytes = 0
live_tris = 0
for m in data["models"]:
    p = ROOT / "public" / m["file"]
    if not p.exists():
        errors.append(f"MISSING: {m['file']}")
        continue
    raw = p.read_bytes()
    if len(raw) < 20:
        errors.append(f"TRUNCATED: {m['file']}")
        continue
    magic, version, total_len = struct.unpack("<III", raw[:12])
    if magic != 0x46546C67:
        errors.append(f"BAD MAGIC: {m['file']} -> {hex(magic)}")
    if version != 2:
        errors.append(f"BAD VERSION: {m['file']} -> {version}")
    if total_len != len(raw):
        errors.append(f"LENGTH MISMATCH: {m['file']} header={total_len} disk={len(raw)}")
    if m.get("enabled") or m["id"] == "railway/passenger-train":
        live_bytes += len(raw)
        live_tris += int(m["triangles"])
    status = "LIVE" if (m.get("enabled") or m["id"] == "railway/passenger-train") else "STAGED"
    print(f"  [OK] {status:6s} {m['id']:28s} {len(raw):>7,} B  {m['triangles']:>5,} tris  {m['file']}")

print(f"\nLive GLB total: {live_bytes:,} B ({live_bytes / 1024:.1f} KB) | {live_tris:,} tris")
if errors:
    print("VALIDATION ERRORS:\n" + "\n".join(errors), file=sys.stderr)
    sys.exit(1)
print("ALL GLB BINARIES VALID.")
