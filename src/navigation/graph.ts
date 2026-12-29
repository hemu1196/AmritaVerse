/**
 * Pedestrian routing over a schematic path graph.
 *
 * Nodes sit on the schematic roads/paths drawn in the 3D scene; each public
 * place has an "entrance" node on the nearest path. Edge weights are the
 * Euclidean distance in metres between node positions. Routing is Dijkstra.
 * A disconnected destination returns null (the UI shows a no-route state) —
 * never a straight line through buildings.
 *
 * These paths are schematic, for the virtual tour only. They are NOT a
 * verified pedestrian network and must not be used for real navigation.
 */

export interface GraphNode {
  id: string;
  x: number; // east, metres
  z: number; // south, metres
  /** Place id if this node is that place's entrance. */
  placeId?: string;
}

export interface GraphEdge {
  a: string;
  b: string;
}

export interface Route {
  /** Ordered node ids from start to end (inclusive). */
  nodeIds: string[];
  /** Ordered world points [x, z] for drawing the route line. */
  points: [number, number][];
  distanceM: number;
  /** Walking time at WALK_SPEED_MPS, in seconds. */
  walkSeconds: number;
}

export const WALK_SPEED_MPS = 1.4; // ~5 km/h, typical walking pace

export class PedestrianGraph {
  readonly nodes = new Map<string, GraphNode>();
  private readonly adjacency = new Map<string, { to: string; weight: number }[]>();

  constructor(nodes: GraphNode[], edges: GraphEdge[]) {
    for (const n of nodes) {
      this.nodes.set(n.id, n);
      this.adjacency.set(n.id, []);
    }
    for (const e of edges) {
      const a = this.nodes.get(e.a);
      const b = this.nodes.get(e.b);
      if (!a || !b) throw new Error(`Graph edge references unknown node: ${e.a} - ${e.b}`);
      const weight = Math.hypot(b.x - a.x, b.z - a.z);
      this.adjacency.get(e.a)!.push({ to: e.b, weight });
      this.adjacency.get(e.b)!.push({ to: e.a, weight });
    }
  }

  nearestNode(x: number, z: number): GraphNode {
    let best: GraphNode | undefined;
    let bestD = Infinity;
    for (const n of this.nodes.values()) {
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    if (!best) throw new Error('Graph has no nodes');
    return best;
  }

  entranceNode(placeId: string): GraphNode | undefined {
    for (const n of this.nodes.values()) if (n.placeId === placeId) return n;
    return undefined;
  }

  /** Dijkstra shortest path. Returns null when unreachable / unknown. */
  route(fromId: string, toId: string): Route | null {
    if (!this.nodes.has(fromId) || !this.nodes.has(toId)) return null;
    const dist = new Map<string, number>();
    const prev = new Map<string, string>();
    const visited = new Set<string>();
    for (const id of this.nodes.keys()) dist.set(id, Infinity);
    dist.set(fromId, 0);

    // Small graph: simple O(V^2) selection is fine and dependency-free.
    while (visited.size < this.nodes.size) {
      let u: string | undefined;
      let best = Infinity;
      for (const [id, d] of dist) {
        if (!visited.has(id) && d < best) {
          best = d;
          u = id;
        }
      }
      if (u === undefined) break; // remaining nodes unreachable
      if (u === toId) break;
      visited.add(u);
      for (const edge of this.adjacency.get(u) ?? []) {
        const alt = dist.get(u)! + edge.weight;
        if (alt < dist.get(edge.to)!) {
          dist.set(edge.to, alt);
          prev.set(edge.to, u);
        }
      }
    }

    const total = dist.get(toId)!;
    if (!Number.isFinite(total)) return null;

    const nodeIds: string[] = [toId];
    let cur = toId;
    while (cur !== fromId) {
      const p = prev.get(cur);
      if (p === undefined) return null;
      nodeIds.unshift(p);
      cur = p;
    }
    return {
      nodeIds,
      points: nodeIds.map((id) => {
        const n = this.nodes.get(id)!;
        return [n.x, n.z] as [number, number];
      }),
      distanceM: total,
      walkSeconds: total / WALK_SPEED_MPS,
    };
  }

  /** Route between two places via their entrance nodes. */
  routeBetweenPlaces(fromPlaceId: string, toPlaceId: string): Route | null {
    const a = this.entranceNode(fromPlaceId);
    const b = this.entranceNode(toPlaceId);
    if (!a || !b) return null;
    if (a.id === b.id) {
      return { nodeIds: [a.id], points: [[a.x, a.z]], distanceM: 0, walkSeconds: 0 };
    }
    return this.route(a.id, b.id);
  }
}

/**
 * Schematic campus path network. Roads form a ring around the academic core
 * with spurs to each landmark entrance. Coordinates match src/data/places.ts
 * and the roads drawn in src/scene/.
 */
export const CAMPUS_NODES: GraphNode[] = [
  // Ring junctions (clockwise from northwest)
  { id: 'j-nw', x: -95, z: -18 },
  { id: 'j-n', x: 0, z: -55 },
  { id: 'j-ne', x: 75, z: -48 },
  { id: 'j-e', x: 125, z: -12 },
  { id: 'j-se', x: 95, z: 55 },
  { id: 'j-s', x: 10, z: 58 },
  { id: 'j-sw', x: -85, z: 55 },
  { id: 'j-w', x: -95, z: 18 },
  { id: 'j-centre', x: 0, z: 8 },
  // Entrances
  { id: 'in-ab1', x: -95, z: -30, placeId: 'academic-block-1' },
  { id: 'in-ab2', x: 75, z: -62, placeId: 'academic-block-2' },
  { id: 'in-ab3', x: -35, z: 58, placeId: 'academic-block-3' },
  { id: 'in-library', x: 0, z: 4, placeId: 'central-library' },
  { id: 'in-business', x: 125, z: 4, placeId: 'school-of-business' },
  { id: 'in-hall', x: -108, z: 38, placeId: 'amriteshwari-hall' },
  { id: 'in-canteen', x: 65, z: 60, placeId: 'main-canteen' },
  { id: 'in-sports', x: 140, z: -40, placeId: 'sports-ground' },
  { id: 'in-pool', x: 128, z: 92, placeId: 'swimming-pool' },
  { id: 'in-garden', x: 0, z: 14, placeId: 'library-garden' },
];

export const CAMPUS_EDGES: GraphEdge[] = [
  // Ring
  { a: 'j-nw', b: 'j-n' },
  { a: 'j-n', b: 'j-ne' },
  { a: 'j-ne', b: 'j-e' },
  { a: 'j-e', b: 'j-se' },
  { a: 'j-se', b: 'j-s' },
  { a: 'j-s', b: 'j-sw' },
  { a: 'j-sw', b: 'j-w' },
  { a: 'j-w', b: 'j-nw' },
  // Cross paths through the core
  { a: 'j-n', b: 'j-centre' },
  { a: 'j-centre', b: 'j-s' },
  { a: 'j-w', b: 'j-centre' },
  { a: 'j-centre', b: 'j-e' },
  // Entrance spurs
  { a: 'j-nw', b: 'in-ab1' },
  { a: 'j-ne', b: 'in-ab2' },
  { a: 'j-s', b: 'in-ab3' },
  { a: 'j-centre', b: 'in-library' },
  { a: 'j-e', b: 'in-business' },
  { a: 'j-w', b: 'in-hall' },
  { a: 'j-se', b: 'in-canteen' },
  { a: 'j-e', b: 'in-sports' },
  { a: 'j-se', b: 'in-pool' },
  { a: 'in-library', b: 'in-garden' },
];

export const campusGraph = new PedestrianGraph(CAMPUS_NODES, CAMPUS_EDGES);

export function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(2)} km`;
}

export function formatWalkTime(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} sec walk`;
  const min = Math.round(seconds / 60);
  return `~${min} min walk`;
}
