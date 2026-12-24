// Opt in on a physical device with ?measure=1 in a development build.
// Neither a Game snapshot nor a network request owns profiling data.
export const profiles = new WeakMap<object, () => unknown>();

type Sample = {
  frames: number;
  activeMs: number;
  fps: number;
  p95Ms: number;
  maxMs: number;
  draws: number;
  triangles: number;
  resources: object;
};
export class FieldMeter {
  private bins = new Uint32Array(4001);
  private windows: Sample[] = [];
  private dropped = 0;
  private previous: number | undefined;
  private draws = 0;
  private triangles = 0;
  private frames = 0;
  private elapsed = 0;
  private longest = 0;
  private total = 0;
  private firstFrameMs: number | undefined;
  constructor(
    private start: number,
    private read: () => object,
  ) {}
  interrupt() {
    this.previous = undefined;
  }
  frame(now: number, draws: number, triangles: number) {
    this.firstFrameMs ??= Math.round(now - this.start);
    const before = this.previous;
    this.previous = now;
    if (before === undefined || now <= before) return;
    const dt = now - before;
    this.total += dt;
    this.elapsed += dt;
    this.longest = Math.max(this.longest, dt);
    this.frames++;
    this.draws += draws;
    this.triangles += triangles;
    this.bins[Math.min(Math.ceil(dt * 4), 4000)]++;
    if (this.elapsed >= 30000) {
      this.windows.push(this.sample());
      if (this.windows.length > 120) {
        this.windows.shift();
        this.dropped++;
      }
      this.draws =
        this.triangles =
        this.elapsed =
        this.frames =
        this.longest =
          0;
      this.bins.fill(0);
    }
  }
  private sample(): Sample {
    let count = 0,
      p = 0;
    const goal = Math.ceil(this.frames * 0.95);
    for (; p < this.bins.length; p++) {
      count += this.bins[p];
      if (count >= goal) break;
    }
    return {
      frames: this.frames,
      activeMs: this.elapsed,
      fps: (this.frames * 1000) / this.elapsed,
      p95Ms: p / 4,
      maxMs: this.longest,
      draws: this.draws / this.frames,
      triangles: this.triangles / this.frames,
      resources: this.read(),
    };
  }
  report() {
    return {
      firstFrameMs: this.firstFrameMs,
      totalActiveMs: this.total,
      dropped: this.dropped,
      windows: this.windows.slice(),
      partial: this.frames ? this.sample() : null,
    };
  }
}
export function downloadProfile(game: object) {
  const value = profiles.get(game)?.();
  if (!value) return;
  const link = document.createElement("a");
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  link.href = url;
  link.download = "fog-profile-" + Date.now() + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
