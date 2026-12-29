# ADR-001: Direct Three.js instead of React Three Fiber

**Date:** 2026-12-24 · **Status:** Accepted for the vertical slice

## Context

The blueprint's Week 1 starter installs `three`, `@react-three/fiber`, and
`@react-three/drei`. AmritaVerse needs: a mostly static procedural world,
two custom camera controllers (orbit + first-person walk with collision),
raycast picking, instancing, and a React UI around the canvas.

## Decision

Use **direct Three.js** inside a single `CampusScene` class, with React
owning only the surrounding UI. Communicate through a small typed
method/callback surface (`focusPlace`, `setMode`, `setRoute`, `onSelect`,
`onPlayerMove`, `onModeChange`).

## Rationale

- The scene is imperative by nature (per-frame physics, tweens, input);
  direct Three.js keeps that loop explicit and easy to profile.
- Fewer dependencies and a smaller, code-splittable bundle: Three.js loads
  lazily after the directory UI, and the WebGL fallback never downloads it.
  R3F + drei would add runtime weight for declarative benefits this
  mostly-static scene doesn't need.
- Pure modules (GIS, graph, collision, search) stay framework-free and
  unit-testable either way.
- Learning value: the blueprint's learning track lists raw Three.js
  concepts (meshes, lights, raycasting) before R3F.

## Consequences / revisit triggers

- Scene construction is verbose; if many interactive 3D components with
  React-driven state appear (e.g. timetable overlays in-world), R3F may
  pay off — the `CampusScene` boundary makes that migration contained.
- drei helpers (OrbitControls, Html labels) are hand-rolled here
  (orbit/pinch/pan, sprite labels) — small, tested-by-use, and dependency
  free, but ours to maintain.
