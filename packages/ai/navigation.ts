import { distance, type Point } from "../shared";
import { clearSegment, canWalk, type Building } from "../world";
import radii from "../content/radii.json";

export function line(a: Point, b: Point, walk: (v: Point) => boolean) {
  const steps = Math.ceil(distance(a, b) * 6);
  const p = { x: 0, z: 0 };
  for (let i = 1; i < steps; i++) {
    p.x = a.x + ((b.x - a.x) * i) / steps;
    p.z = a.z + ((b.z - a.z) * i) / steps;
    if (!walk(p)) return false;
  }
  return true;
}
type Route = {
  blocks: Building[];
  room?: Building;
  target: Point;
  path: Point[];
  radius: number;
};
const routes = new WeakMap<Point, Route>();
const measurements = new WeakMap<
  Building[],
  { searches: number; ms: number; hits: number }
>();
export function navStats(blocks: Building[]) {
  let m = measurements.get(blocks);
  if (!m) {
    m = { searches: 0, ms: 0, hits: 0 };
    measurements.set(blocks, m);
  }
  return m;
}
type Cell = Point & { via?: Cell; cost: number; score: number };
// Ordered frontier, actor-sized grid portals and line-of-sight shortcuts.
// Use a tighter grid indoors to avoid missing narrow passages by furniture.
function plan(
  start: Point,
  goal: Point,
  walk: (p: Point) => boolean,
  inside: boolean,
  clear: (a: Point, b: Point) => boolean,
) {
  const step = inside ? 0.5 : 1;
  const queue: Cell[] = [],
    costs = new Map<number, number>();
  function add(x: number, z: number, via?: Cell) {
    const cost = via ? via.cost + step : 0,
      id = Math.round(x * 2) * 256 + Math.round(z * 2);
    if ((costs.get(id) ?? Infinity) <= cost) return;
    const p = {
      x,
      z,
      via,
      cost,
      score: cost + Math.abs(goal.x - x) + Math.abs(goal.z - z),
    };
    if (!walk(p) || !clear(via ?? start, p)) return;
    costs.set(id, cost);
    let l = 0,
      r = queue.length;
    while (l < r) {
      const k = (l + r) >> 1;
      if (queue[k].score >= p.score) l = k + 1;
      else r = k;
    }
    queue.splice(l, 0, p);
  }
  const sx = Math.round(start.x / step) * step,
    sz = Math.round(start.z / step) * step;
  for (const dx of [0, -step, step])
    for (const dz of [0, -step, step]) add(sx + dx, sz + dz);
  for (let i = 0; queue.length && i < (inside ? 600 : 3900); i++) {
    const p = queue.pop()!;
    if (distance(p, goal) < 3 && clear(p, goal)) {
      const points: Point[] = [];
      for (let v: Cell | undefined = p; v; v = v.via)
        points.push({ x: v.x, z: v.z });
      return points;
    }
    add(p.x + step, p.z, p);
    add(p.x - step, p.z, p);
    add(p.x, p.z + step, p);
    add(p.x, p.z - step, p);
  }
  return [];
}
export function approach(
  a: Point & { breed?: number; scale?: number; command?: string },
  target: Point,
  amount: number,
  blocks: Building[],
  room?: Building,
) {
  const radius =
    a.breed === undefined ||
    (a.command === "returning" && canWalk(a, blocks, room, 0.32))
      ? 0.32
      : radii[a.breed] * (a.scale ?? 1);
  const walk = (p: Point) => canWalk(p, blocks, room, radius);
  const clear = (v: Point, w: Point) =>
    clearSegment(v, w, blocks, room, radius);
  let next = target;
  if (!clear(a, target)) {
    let route = routes.get(a);
    const stats = navStats(blocks);
    if (
      !route ||
      route.blocks !== blocks ||
      route.room !== room ||
      route.radius !== radius ||
      !route.path.length ||
      distance(route.target, target) > 0.9 ||
      !clear(a, route.path.at(-1)!)
    ) {
      const before = performance.now();
      route = {
        blocks,
        room,
        radius,
        target: { x: target.x, z: target.z },
        path: plan(a, target, walk, !!room, clear),
      };
      routes.set(a, route);
      stats.searches++;
      stats.ms += performance.now() - before;
    } else stats.hits++;
    const path = route.path;
    while (path.length > 1 && clear(a, path[path.length - 2])) path.pop();
    if (path.length) next = path.at(-1)!;
  } else routes.delete(a);
  const angle = Math.atan2(next.x - a.x, next.z - a.z);
  const len = Math.min(amount, distance(a, next));
  const p = { x: a.x + Math.sin(angle) * len, z: a.z + Math.cos(angle) * len };
  if (walk(p) && clear(a, p)) Object.assign(a, p);
  return angle;
}

// A cached detour can affect the next contact. Store waypoints, never the
// world references or search instrumentation.
export function routeData(a: Point) {
  const r = routes.get(a);
  return r
    ? {
        target: r.target,
        path: r.path,
        radius: r.radius,
        room: r.room?.id ?? -1,
      }
    : null;
}
export function loadRoute(
  a: Point,
  blocks: Building[],
  r: NonNullable<ReturnType<typeof routeData>>,
) {
  routes.set(a, { ...r, blocks, room: blocks[r.room] });
}
