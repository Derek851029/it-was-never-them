import type { FreeCamera } from "./babylon";
import type { Game } from "../simulation";
import { clamp, distance } from "../shared";

export const biteSeconds = 1.55;
export const collapseSeconds = 1.55;

// Reuse the saved kill event as the animation clock. Defeated animals
// never re-enter targeting, infection, combat or the threat detector.
export function collapses(g: Game, visible = new Map<number, number>()) {
  visible.clear();
  for (let i = g.events.length - 1; i >= 0; i--) {
    const e = g.events[i],
      elapsed = g.time - e.at;
    if (elapsed >= collapseSeconds) break;
    if (elapsed < 0 || e.stage !== "Neutralized") continue;
    const a = g.pets[e.id];
    if (a?.room === g.local && !a.hp && a.stage === "Transformed")
      visible.set(a.id, elapsed / collapseSeconds);
  }
  return visible;
}

export const ease = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

// Frame the actual attacker, including a strike from behind. Pull the
// viewpoint back only as far as the room and its furnishings allow.
export function fall(camera: FreeCamera, g: Game) {
  const { id, progress: t } = g.fatalBite!;
  const a = g.pets[id],
    p = g.p;
  const turn = ease(t / 0.19);
  const fall = ease((t - 0.33) / 0.55);
  const yaw = Math.atan2(a.x - p.x, a.z - p.z);
  const angle = yaw - p.yaw;
  const recoil = Math.max(0, 2.25 - distance(a, p)) * turn;
  for (let back = recoil; back > 0; back -= 0.1) {
    const x = p.x - Math.sin(yaw) * back,
      z = p.z - Math.cos(yaw) * back;
    if (g.walkable(x, z) && g.clear(p, { x, z })) {
      camera.position.x = x;
      camera.position.z = z;
      break;
    }
  }
  camera.position.y += (1.44 - camera.position.y) * turn - 1.14 * fall;
  camera.rotation.set(
    p.pitch * (1 - turn) + turn * (0.18 - 0.57 * fall),
    p.yaw + Math.atan2(Math.sin(angle), Math.cos(angle)) * turn,
    fall * 0.95 * g.config.shake,
  );
  camera.fov *= 1 - 0.17 * Math.sin(t * Math.PI);
}
