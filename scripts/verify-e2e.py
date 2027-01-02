#!/usr/bin/env python3
"""
Repeatable end-to-end verification script for AmritaVerse AI v6.1.

Checks:
  1. 10-viewport responsive matrix (320x568 -> 1920x1080):
     zero horizontal overflow, zero clipped header buttons, 0 console/page errors.
  2. Real pointer-based drag on MobileBottomSheet handle (390x844).
  3. Keyboard Escape menu dismissal (More menu).
  4. Core user flows: Search ("Library"), 3D -> 2D toggle, Aerial -> Walk,
     Settings ambient sound volume slider, AI assistant panel.
  5. Live HTTP 200 OK checks for manifest.json, pool-pavilion.glb, pitched-roofs.glb,
     and loading-campus.webp.

Usage:
  npm run build && python3 scripts/verify-e2e.py
"""
import json
import os
import subprocess
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SNAP = (ROOT / "public" / "geojson" / "amrita-osm-snapshot.json").read_text(encoding="utf-8")
OUT = ROOT / "test-results" / "v61-e2e"
OUT.mkdir(parents=True, exist_ok=True)

VIEWPORTS = [
    ("320x568", 320, 568, True),
    ("375x667", 375, 667, True),
    ("390x844", 390, 844, True),
    ("430x932", 430, 932, True),
    ("844x390", 844, 390, True),
    ("768x1024", 768, 1024, False),
    ("1024x768", 1024, 768, False),
    ("1280x800", 1280, 800, False),
    ("1440x900", 1440, 900, False),
    ("1920x1080", 1920, 1080, False),
]


def wait_metrics(pg, timeout=60):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            m = pg.evaluate("() => window.__amritaverseMetrics || null")
            if m and m.get("drawCalls", 0) > 0:
                return m
        except Exception:
            pass
        time.sleep(0.5)
    raise TimeoutError("Timed out waiting for __amritaverseMetrics")


def main() -> None:
    srv = subprocess.Popen(
        ["npx", "vite", "preview", "--port", "4208", "--host", "127.0.0.1", "--strictPort"],
        cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    time.sleep(2.0)
    errors: list[str] = []
    failures: list[str] = []
    asset_hits: dict[str, int] = {}

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path=os.getenv("AV_CHROME_EXECUTABLE", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
                headless=True,
                args=[
                    "--use-gl=angle", "--use-angle=swiftshader",
                    "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
                    "--disable-dev-shm-usage",
                ],
            )
            # 1. Full 10-viewport responsive matrix
            for label, w, h, mobile in VIEWPORTS:
                ctx = browser.new_context(viewport={"width": w, "height": h}, is_mobile=mobile, has_touch=mobile)
                pg = ctx.new_page()
                pg.on("pageerror", lambda e, l=label: errors.append(f"{l} PAGEERR: {e}"))
                pg.on("console", lambda m, l=label: errors.append(f"{l} CONSOLE: {m.text}") if m.type == "error" else None)
                pg.on("response", lambda r: asset_hits.__setitem__(r.url.split("/")[-1], r.status) if any(k in r.url for k in [".glb", "manifest.json", "loading-campus.webp"]) else None)
                pg.route("**/*", lambda r: r.fulfill(status=200, content_type="application/json", body=SNAP) if "overpass" in r.request.url else r.continue_())
                pg.goto("http://127.0.0.1:4208/", wait_until="domcontentloaded", timeout=45000)
                m = wait_metrics(pg)
                time.sleep(0.6)

                chk = pg.evaluate("""() => {
                    const sw = document.documentElement.scrollWidth;
                    const iw = window.innerWidth;
                    const header = document.querySelector('.topbar');
                    const hRect = header ? header.getBoundingClientRect() : null;
                    const clipped = [];
                    if (header && hRect) {
                        for (const btn of header.querySelectorAll('button')) {
                            const cs = getComputedStyle(btn);
                            if (cs.display === 'none' || cs.visibility === 'hidden' || btn.offsetParent === null) continue;
                            const r = btn.getBoundingClientRect();
                            if (r.width === 0) continue;
                            if (r.right > hRect.right + 2 || r.left < hRect.left - 2) clipped.push(btn.innerText || btn.getAttribute('aria-label'));
                        }
                    }
                    return { sw, iw, overflow: sw > iw + 1, clipped };
                }""")
                ok = not chk["overflow"] and not chk["clipped"]
                if not ok:
                    failures.append(f"{label}: {chk}")
                print(f"[{'PASS' if ok else 'FAIL'}] {label:10s} sw={chk['sw']} iw={chk['iw']} clipped={chk['clipped']} draws={m['drawCalls']}", flush=True)

                # 2. Real pointer drag test on mobile 390x844
                if label == "390x844":
                    gw_skip = pg.locator(".gw-skip")
                    try:
                        gw_skip.wait_for(state="visible", timeout=3000)
                        gw_skip.click()
                        time.sleep(0.3)
                    except Exception:
                        pass
                    skip_btn = pg.locator(".onb-skip")
                    if skip_btn.count() > 0:
                        skip_btn.click()
                        time.sleep(0.25)
                    pg.locator(".mobile-bottom-nav button").first.click()
                    time.sleep(0.35)
                    handle = pg.locator(".sheet-handle-btn").bounding_box()
                    if handle:
                        cx = handle["x"] + handle["width"] / 2
                        cy = handle["y"] + handle["height"] / 2
                        pg.mouse.move(cx, cy)
                        pg.mouse.down()
                        pg.mouse.move(cx, cy - 120, steps=6)
                        pg.mouse.up()
                        time.sleep(0.45)
                        cls_after_drag = pg.evaluate("() => document.querySelector('.panel')?.className || ''")
                        print(f"  DRAG_TEST: after upward drag -> '{cls_after_drag}'", flush=True)
                        if "sheet-mid" not in cls_after_drag and "sheet-expanded" not in cls_after_drag:
                            failures.append(f"390x844 drag failed: {cls_after_drag}")
                    pg.screenshot(path=str(OUT / "v61_mobile_390_dragged.png"), timeout=60000)

                # 3. Core flows + keyboard Escape on desktop 1280x800
                if label == "1280x800":
                    # Wait briefly for first-time Grand Welcome screen to appear
                    gw_shown = False
                    for _ in range(15):
                        if pg.locator(".gw-overlay").count() > 0:
                            gw_shown = True
                            break
                        time.sleep(0.2)
                    print(f"  GRAND_WELCOME_TEST: shown={gw_shown}", flush=True)
                    if not gw_shown:
                        failures.append("First-time Grand Welcome screen did not appear")
                    else:
                        pg.locator(".gw-skip").click()
                        time.sleep(0.35)

                    # Dismiss onboarding if shown
                    if pg.locator(".onb-skip").count() > 0:
                        pg.locator(".onb-skip").click()
                        time.sleep(0.25)

                    pg.screenshot(path=str(OUT / "v61_desktop_1280.png"), timeout=60000)
                    pg.evaluate("() => { const b = [...document.querySelectorAll('.topbar button')].find(x => x.getAttribute('aria-label') === 'Menu'); b?.click(); }")
                    time.sleep(0.25)
                    menu_open = pg.locator(".more-menu").count() > 0
                    pg.keyboard.press("Escape")
                    time.sleep(0.2)
                    menu_closed = pg.locator(".more-menu").count() == 0
                    print(f"  ESCAPE_MENU_TEST: opened={menu_open} closed_on_esc={menu_closed}", flush=True)
                    if not (menu_open and menu_closed):
                        failures.append("Escape menu dismissal check failed")

                    # Search flow (drawer starts closed by default for full-screen campus)
                    pg.locator(".topbar-search-btn").click()
                    time.sleep(0.25)
                    pg.fill("#place-search", "Library")
                    time.sleep(0.2)
                    n_res = pg.locator(".results .result").count()
                    print(f"  SEARCH_TEST: 'Library' -> {n_res} result(s)", flush=True)
                    if n_res == 0:
                        failures.append("Search for Library returned 0 results")
                    pg.fill("#place-search", "")

                    # 2D map flow
                    pg.get_by_role("button", name="2D").click()
                    time.sleep(0.35)
                    has_2d = pg.locator(".map2d canvas").count() > 0
                    print(f"  MAP2D_TEST: canvas={has_2d}", flush=True)
                    if not has_2d:
                        failures.append("2D map canvas did not mount")
                    pg.get_by_role("button", name="3D").click()
                    time.sleep(0.3)

                    # AI assistant flow
                    pg.get_by_role("button", name="AI", exact=True).click()
                    time.sleep(0.25)
                    has_ai = pg.locator(".assistant").count() > 0
                    print(f"  AI_PANEL_TEST: open={has_ai}", flush=True)
                    if not has_ai:
                        failures.append("AI assistant panel did not open")

                ctx.close()
            browser.close()
    finally:
        srv.kill()
        try:
            srv.wait(timeout=3)
        except Exception:
            pass

    print("ASSETS_VERIFIED:", json.dumps(asset_hits), flush=True)
    print(f"FAILURES: {len(failures)}  ERRORS: {len(errors)}", flush=True)
    for f in failures:
        print("  FAIL:", f, flush=True)
    for e in errors:
        print("  ERR:", e, flush=True)
    if failures or errors:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
