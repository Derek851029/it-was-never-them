import { Game } from "../simulation";
import { items } from "../content";
import { names } from "../simulation/story";
import { changing } from "../simulation/outbreak";
import { useState } from "react";
export default function Debug({
  g,
  paint,
  restart,
}: {
  g: Game;
  paint: () => void;
  restart: () => void;
}) {
  const [id, set] = useState(0);
  const run = (fn: () => void) => () => {
    fn();
    paint();
  };
  return (
    <>
      <pre>
        {JSON.stringify(
          {
            ...g.metrics,
            seed: g.seed,
            tick: g.tick,
            phase: names[g.story.phase(g)],
            chunks: g.loaded,
            npcs: g.visiblePeople.length,
            animals: g.near.length,
            monsters: g.near.filter(changing).length,
            infections: g.events.length,
          },
          null,
          2,
        )}
      </pre>
      <select value={id} onChange={(e) => set(+e.target.value)}>
        {g.pets.map((a) => (
          <option key={a.id} value={a.id}>
            {a.id} {a.name}
          </option>
        ))}
      </select>
      <details>
        <summary>Inspect</summary>
        <pre>{JSON.stringify(g.pets[id], null, 2)}</pre>
      </details>
      <label>
        Teleport
        <select
          value={g.local}
          onChange={(e) => {
            const b = g.blocks[+e.target.value];
            g.travel();
            if (b) Object.assign(g.p, b.door);
            paint();
          }}
        >
          <option value={-1}>街道</option>
          {g.blocks.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        時間
        <input
          type="range"
          min="0"
          max="23"
          value={Math.floor(g.hour)}
          onChange={(e) => {
            g.minuteOffset = 0;
            g.time = (((+e.target.value + 10) % 24) * g.config.day) / 0.4;
            paint();
          }}
        />
      </label>
      <div className="goods">
        {["雨", "晴", "霧", "陰"].map((w) => (
          <button key={w} onClick={run(() => (g.weather = w))}>
            {w}
          </button>
        ))}
        {items.map(([n], i) => (
          <button key={n} onClick={run(() => g.pack.add(i))}>
            + {n}
          </button>
        ))}
        {[0, 1].map((level) => (
          <button
            key={level}
            onClick={run(() => {
              const a = structuredClone(g.pets[id]);
              Object.assign(a, {
                id: g.pets.length,
                room: g.local,
                x: g.p.x,
                z: g.p.z + 1,
                level,
                stage: "Healthy",
                immune: false,
                hp: 100,
                command: "",
              });
              g.pets.push(a);
              set(a.id);
            })}
          >
            {level ? "Spawn Mimic" : "Spawn Animal"}
          </button>
        ))}
        <button
          onClick={run(() => {
            const n = structuredClone(g.people[0]);
            n.id = g.local;
            g.people.unshift(n);
          })}
        >
          Spawn NPC
        </button>
        <button
          onClick={run(() => {
            const a = g.pets[id];
            if (!a.immune && !a.level) {
              a.stage = "Incubating";
              a.next = g.time;
              g.discovered.add(g.pets[1].id);
              g.events.push({ id, at: g.time, source: 1, stage: "Debug" });
            }
          })}
        >
          Trigger Infection
        </button>
        <button
          onClick={run(() => {
            g.story.level = 2;
            g.discovered.add(1);
            g.events.push({ id: 1, source: 1, at: g.time, stage: "Debug" });
            g.evacuated = true;
          })}
        >
          生存情境
        </button>
        <button onClick={restart}>Reset / Reload assets</button>
      </div>
    </>
  );
}
