import { doorCues } from "./knocks";
import type { Game } from "../simulation";
import { distance, type Point } from "../shared";
import { clips } from "../content/foley.json";

type Cue = keyof typeof clips;
function mixer(ctx: AudioContext, g: Game, buffer: AudioBuffer) {
  const master = ctx.createGain(),
    world = ctx.createGain(),
    effects = ctx.createGain(),
    filter = ctx.createBiquadFilter(),
    wet = ctx.createGain(),
    delay = ctx.createDelay(0.12);
  filter.type = "lowpass";
  world.connect(filter).connect(master);
  effects.connect(master);
  delay.delayTime.value = 0.067;
  effects.connect(delay).connect(wet).connect(master);
  master.connect(ctx.destination);
  const active = new Set<AudioBufferSourceNode>();
  const loops = new Map<Cue, GainNode>();
  function loop(key: Cue) {
    const src = ctx.createBufferSource(),
      gain = ctx.createGain();
    const [at, len] = clips[key];
    gain.gain.value = 0;
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = at;
    src.loopEnd = at + len;
    src.connect(gain).connect(world);
    loops.set(key, gain);
    active.add(src);
    src.start(0, at);
  }
  for (const key of ["wind", "traffic", "rain"] as const) loop(key);
  function play(
    key: Cue,
    level: number,
    pos: Point = g.p,
    behindWall = false,
    after = 0,
    duration?: number,
  ) {
    if (active.size > 19) return;
    const src = ctx.createBufferSource(),
      vol = ctx.createGain(),
      pan = ctx.createStereoPanner();
    const d = distance(g.p, pos),
      muffled = behindWall || (d > 0.8 && !g.clear(g.p, pos));
    const [at, len] = clips[key];
    src.buffer = buffer;
    vol.gain.value = (level * (muffled ? 0.48 : 1)) / (1 + d * 0.39);
    pan.pan.value = d
      ? Math.sin(Math.atan2(pos.x - g.p.x, pos.z - g.p.z) - g.p.yaw)
      : 0;
    const low = muffled ? ctx.createBiquadFilter() : null;
    if (low) {
      low.frequency.value = 880;
      src.connect(low).connect(vol);
    } else src.connect(vol);
    vol.connect(pan).connect(effects);
    active.add(src);
    src.onended = () => {
      active.delete(src);
      src.disconnect();
      low?.disconnect();
      vol.disconnect();
      pan.disconnect();
    };
    src.start(ctx.currentTime + after, at, duration ?? len);
  }
  const states = new Map<number, string>();
  let step = 0,
    room = g.local,
    call = 0,
    foot = false,
    lastEvent = -1,
    lastDoorCall = -1,
    threat = 0;
  let previous = "";
  let bitePlayed = false;
  let knocks: Game["knocking"];
  let cueIndex = 0;
  function update() {
    if (g.fatalBite) {
      if (!bitePlayed) play("hunt", 0.84);
      bitePlayed = true;
      return;
    }
    const key = [
      g.local,
      g.weather,
      g.evacuated,
      g.hour >= 19 || g.hour < 6,
      g.config.volume,
      g.config.sfx,
      g.config.ambient,
    ].join("/");
    if (key !== previous) {
      previous = key;
      const t = ctx.currentTime;
      master.gain.setTargetAtTime(g.config.volume, t, 0.035);
      effects.gain.setTargetAtTime(g.config.sfx, t, 0.035);
      world.gain.setTargetAtTime(
        g.config.ambient * (g.room ? 0.36 : 1),
        t,
        0.17,
      );
      filter.frequency.setTargetAtTime(g.room ? 1150 : 18500, t, 0.1);
      wet.gain.setTargetAtTime(g.room ? 0.165 : 0.02, t, 0.045);
      loops
        .get("wind")!
        .gain.setTargetAtTime(g.weather === "晴" ? 0.081 : 0.153, t, 0.5);
      loops
        .get("traffic")!
        .gain.setTargetAtTime(
          g.evacuated ? 0 : g.hour >= 19 || g.hour < 6 ? 0.031 : 0.124,
          t,
          0.4,
        );
      loops
        .get("rain")!
        .gain.setTargetAtTime(g.weather === "雨" ? 0.31 : 0, t, 0.4);
    }
    if (g.local !== room) {
      play(g.room ? "latch" : "door", 0.4);
      if (g.room) play("hinge", 0.21, g.p, false, 0.15);
      room = g.local;
      states.clear();
    }
    if (knocks !== g.knocking) {
      knocks = g.knocking;
      cueIndex = 0;
    }
    if (knocks) {
      const elapsed = g.time - knocks.at;
      const cues = doorCues[knocks.pattern];
      while (cueIndex < cues.length && elapsed >= cues[cueIndex][0]) {
        const [at, cue] = cues[cueIndex++];
        if (elapsed - at > 0.35) continue;
        const door = { x: 0, z: -5.61 };
        if (cue === "bark2") play(cue, 0.72, door, true);
        else
          play("knock", 0.96, door, false, 0, cue === "tap" ? 0.33 : undefined);
      }
    }
    const near = g.near,
      e = g.director.active;
    if (e && lastEvent !== e.at) {
      lastEvent = e.at;
      const target = near.find((a) => a.id === e.target);
      const cue = (
        {
          echo: target?.breed === 8 ? "bark2" : "meow",
          knock: "chair",
          shutter: "knock",
          pipe: "scrape",
          footsteps: "wood",
          brownout: "latch",
        } as Partial<Record<typeof e.kind, Cue>>
      )[e.kind];
      if (cue)
        play(cue, 0.31 + e.intensity * 0.25, e, !g.room && e.kind === "knock");
      if (e.kind === "footsteps") play("wood2", 0.45, e, false, 0.44);
    }
    if (g.time >= step && g.p.noise && !g.p.y) {
      foot = !foot;
      step = g.time + 0.22 + 0.58 / g.p.noise;
      const key = g.room
        ? g.room.store
          ? foot
            ? "tile"
            : "tile2"
          : foot
            ? "wood"
            : "wood2"
        : foot
          ? "street"
          : "street2";
      play(key, g.p.low ? 0.075 : 0.19);
      const copy = near.find((a) => a.level === 4 && g.clue(a));
      if (copy) play(key, 0.31, copy, false, 0.19);
    }
    const doorCall = g.doorCall;
    if (
      doorCall &&
      doorCall.at !== lastDoorCall &&
      g.time - doorCall.at < 0.5
    ) {
      lastDoorCall = doorCall.at;
      play(
        doorCall.cat ? "meow2" : "bark2",
        0.43,
        g.blocks[doorCall.room].door,
        true,
      );
    }
    if (call <= g.time) {
      call = g.time + 5.8;
      const a = near.find(
        (a) =>
          a.goal === "Bark" || g.clue(a) || a.goal === "Fear" || a.speed > 1.7,
      );
      if (
        a &&
        a.stage !== "Transformed" &&
        a.stage !== "Changing" &&
        e?.kind !== "echo"
      ) {
        const cat = a.breed === 8;
        play(
          g.clue(a)
            ? cat
              ? "bark"
              : "meow2"
            : cat
              ? "meow"
              : a.goal === "Fear"
                ? "whimper"
                : a.speed > 1.7
                  ? "pant"
                  : "bark",
          0.38,
          a,
        );
      }
    }
    for (const a of near) {
      if (states.get(a.id) === a.goal) continue;
      states.set(a.id, a.goal);
      if (a.goal === "Eat") play("crunch", 0.37, a);
      if (a.goal === "蛻變") play("change", 0.58, a);
      if ((a.goal === "撲擊" || a.goal === "追獵") && threat < g.time) {
        threat = g.time + 2.1;
        play("hunt", 0.58, a);
      }
    }
  }
  return {
    update,
    dispose() {
      for (const node of active) {
        node.stop();
        node.disconnect();
      }
      active.clear();
      for (const node of [
        master,
        world,
        effects,
        filter,
        delay,
        wet,
        ...loops.values(),
      ])
        node.disconnect();
    },
  };
}

export function audio(g: Game, signal: AbortSignal) {
  let ctx: AudioContext | undefined,
    sound: ReturnType<typeof mixer> | undefined,
    desired = false;
  const audible = () =>
    (!g.end || g.falling) && !g.panel && !document.hidden && !signal.aborted;
  // A hidden or stalled renderer cannot be responsible for silencing audio.
  // Serialize browser promises so a late resume cannot win over a newer pause.
  let pending = false;
  function sync() {
    if (!ctx || pending || ctx.state === "closed" || signal.aborted) return;
    if (desired ? ctx.state === "running" : ctx.state === "suspended") return;
    const request = desired;
    pending = true;
    (request ? ctx.resume() : ctx.suspend())
      .catch((error) => {
        if (!signal.aborted) console.warn("AudioContext", error);
      })
      .finally(() => {
        pending = false;
        if (request !== desired) sync();
      });
  }
  function toggle(on: boolean) {
    if (!ctx || desired === on) return;
    desired = on;
    sync();
  }
  g.onPauseChange = () => toggle(audible());
  function enable() {
    if (!window.AudioContext || signal.aborted) return;
    if (!ctx) {
      const audio = (ctx = new AudioContext());
      desired = true;
      void fetch("/foley.wav", { signal })
        .then((r) => {
          if (!r.ok) throw Error("Foley HTTP " + r.status);
          return r.arrayBuffer();
        })
        .then((data) => audio.decodeAudioData(data))
        .then((data) => {
          if (!signal.aborted) sound = mixer(audio, g, data);
        })
        .catch((error) => {
          if (!signal.aborted) console.error("音效無法載入", error);
        });
      if (audio.state === "suspended") desired = false;
    }
    toggle(audible());
  }
  window.addEventListener("keydown", enable, { signal });
  window.addEventListener("pointerdown", enable, { signal });
  document.addEventListener("visibilitychange", () => toggle(audible()), {
    signal,
  });
  window.addEventListener("blur", () => toggle(false), { signal });
  signal.addEventListener(
    "abort",
    () => {
      g.onPauseChange = undefined;
      sound?.dispose();
      sound = undefined;
      if (ctx && ctx.state !== "closed") void ctx.close();
      ctx = undefined;
    },
    { once: true },
  );
  return () => {
    toggle(audible());
    if (desired && ctx?.state === "running") sound?.update();
  };
}
