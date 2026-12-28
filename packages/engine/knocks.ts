import type { Game } from "../simulation";

// Peaks of the three impacts in the project's knock recording (seconds).
const impacts = [0.12, 0.36, 0.7];
export const doorCues = {
  dog: [
    [0, "knock"],
    [1.04, "bark2"],
  ],
  echo: [
    [0, "knock"],
    [1.04, "bark2"],
    [1.98, "knock"],
  ],
  reply: [
    [0, "knock"],
    [1.04, "tap"],
    [1.96, "knock"],
    [3, "tap"],
  ],
} as const;

export function doorAngle(g: Game) {
  const event = g.knocking;
  if (!event) return 0;
  const time = g.time - event.at;
  let angle = 0;
  for (const [start, cue] of doorCues[event.pattern]) {
    if (cue === "bark2") continue;
    for (const hit of impacts) {
      const t = time - start - hit;
      if (t >= 0 && t < 0.28)
        angle +=
          Math.sin(t * 39) * Math.exp(-t * 14) * (hit === 0.7 ? 0.19 : 0.115);
      if (cue === "tap") break;
    }
  }
  return -angle;
}
