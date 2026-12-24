import { clamp } from "../shared";

// Keep the player's setting separate from measured, scene-local performance.
export class Quality {
  private mean = 1000 / 60;
  private low = 0;
  private high = 0;
  private elapsed = 0;
  private tier = 1;
  private scale = 1;
  constructor(
    private mobile: boolean,
    software = false,
  ) {
    if (software) this.scale = 1.85;
    if (mobile) this.tier = 0.8;
  }
  sample(milliseconds: number, mode: number, area: number, dpr: number) {
    const dt = clamp(milliseconds, 1, 120);
    this.mean += (dt - this.mean) * (1 - Math.exp(-dt / 900));
    const fps = 1000 / this.mean;
    this.low = fps < 29 ? this.low + dt : 0;
    this.high = fps > 53 ? this.high + dt : 0;
    const power = mode === -1;
    const floor = power
      ? 1
      : this.mobile
        ? Math.max(1 / Math.min(1.55, dpr), Math.sqrt(area / 960000))
        : 1;
    if (mode === 0 && (this.low >= 2400 || this.high >= 8500)) {
      this.tier =
        this.low >= 2400
          ? this.tier === 1
            ? 0.8
            : 0.55
          : this.tier === 0.55
            ? 0.8
            : 1;
      this.high = this.low = 0;
    }
    const detail = power ? 0.55 : mode || this.tier;
    this.elapsed += dt;
    if (this.elapsed >= 900) {
      this.scale = clamp(
        this.scale + (fps < 25 ? 0.28 : fps < 32 ? 0.12 : fps > 53 ? -0.07 : 0),
        floor,
        Math.max(1.85, floor),
      );
      this.elapsed = 0;
    }
    const resolution = Math.max(floor / detail, this.scale, detail < 1 ? 1 : 0);
    return { detail, resolution, power };
  }
}

// A single 0.28 resolution adjustment on the first busy frames should
// not invalidate all PCF materials. Keep a separate recovery threshold.
export function castShadows(
  active: boolean,
  detail: number,
  scale: number,
  indoor: boolean,
) {
  return detail >= 0.7 && (indoor || scale <= (active ? 1.39 : 1.26));
}
