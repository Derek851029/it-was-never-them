import type { Game } from "../simulation";
import { distance, type Point } from "../shared";
export function audio(g: Game, signal: AbortSignal) {
  let ctx: AudioContext | undefined;
  let pending: Promise<void> | undefined;
  function toggle(play: boolean) {
    const audio = ctx;
    if (!audio || pending || signal.aborted || audio.state === "closed") return;
    if (play ? audio.state === "suspended" : audio.state === "running") {
      pending = (play ? audio.resume() : audio.suspend()).finally(() => {
        pending = undefined;
      });
    }
  }
  function enable() {
    if (!window.AudioContext || signal.aborted) return;
    ctx ??= new AudioContext();
    if (!g.panel && !g.end) toggle(true);
  }
  window.addEventListener("keydown", enable, { signal });
  window.addEventListener("pointerdown", enable, { signal });
  signal.addEventListener(
    "abort",
    async () => {
      const audio = ctx;
      ctx = undefined;
      await pending;
      if (audio && audio.state !== "closed") await audio.close();
    },
    { once: true },
  );
  function sound(
    hz: number,
    to: number,
    duration: number,
    gain: number,
    pos: Point = g.p,
    type: OscillatorType = "sine",
    bus = g.config.sfx,
  ) {
    if (!ctx || ctx.state !== "running") return;
    const t = ctx.currentTime,
      o = ctx.createOscillator(),
      vol = ctx.createGain(),
      pan = ctx.createStereoPanner();
    o.type = type;
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(to, t + duration);
    const d = distance(g.p, pos),
      angle = Math.atan2(pos.x - g.p.x, pos.z - g.p.z) - g.p.yaw;
    pan.pan.value = d ? Math.sin(angle) : 0;
    vol.gain.setValueAtTime(0, t);
    vol.gain.linearRampToValueAtTime(
      (gain * g.config.volume * bus) / (1 + d * 0.34),
      t + 0.025,
    );
    vol.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    o.connect(vol).connect(pan).connect(ctx.destination);
    o.start();
    o.stop(t + duration);
    o.onended = () => {
      o.disconnect();
      vol.disconnect();
      pan.disconnect();
    };
  }
  let step = 0,
    room = -1,
    ambient = 0,
    call = 0;
  const states = new Map<number, string>();
  return () => {
    if (!ctx) return;
    toggle(!g.panel && !g.end);
    if (g.panel || g.end) return;
    if (g.local !== room) {
      sound(186, 60, 0.44, 0.28, g.p, "triangle");
      room = g.local;
    }
    if (g.time > step && g.p.noise) {
      step = g.time + 0.28 + (1 / g.p.noise) * 0.52;
      sound(g.room ? 222 : 112, 42, 0.14, 0.19, g.p, "triangle");
      const echo = g.near.find((a) => a.level === 4 && g.clue(a));
      if (echo) sound(200, 64, 0.16, 0.12, echo);
    }
    if (g.time > ambient) {
      ambient = g.time + 2;
      sound(
        g.room?.store ? 550 : g.room ? 164 : 74,
        g.room ? 180 : 42,
        2,
        0.06,
        g.p,
        "triangle",
        g.config.ambient,
      );
      if (!g.room)
        sound(137, 58, 1.6, 0.035, g.p, "sawtooth", g.config.ambient);
      sound(
        g.evacuated ? 48 : 220,
        g.evacuated ? 37 : 329,
        2.6,
        0.043,
        g.p,
        "sine",
        g.config.music,
      );
    }
    if (g.weather === "雨" && !g.room && g.tick % 3 === 0)
      sound(
        1600 + g.rain() * 3000,
        750,
        0.09,
        0.026,
        g.p,
        "sine",
        g.config.ambient,
      );

    const bark = (pos: Point, cat: boolean) =>
      sound(
        cat ? 690 : 280,
        cat ? 374 : 88,
        cat ? 0.74 : 0.28,
        0.28,
        pos,
        cat ? "triangle" : "sawtooth",
      );
    if (call < g.time) {
      call = g.time + 4;
      if (g.door && !g.room) {
        const a = g.pets.find((a) => a.room === g.door!.id);
        if (a) bark(g.door.door, a.breed === 8);
      }
      for (const a of g.near)
        if (g.clue(a) || a.goal === "Bark" || a.goal === "追獵")
          bark(a, g.clue(a) ? a.breed !== 8 : a.breed === 8);
    }
    for (const a of g.near) {
      if (states.get(a.id) === a.goal) continue;
      states.set(a.id, a.goal);
      if (a.goal === "Eat") sound(430, 143, 0.36, 0.24, a, "triangle");
      if (a.goal === "Walk" || a.goal === "Follow")
        sound(124, 68, 0.18, 0.15, a);
      if (a.goal === "蛻變" || a.goal === "撲擊" || a.goal === "追獵")
        sound(154, 23, 1.2, 0.38, a, "sawtooth");
    }
  };
}
