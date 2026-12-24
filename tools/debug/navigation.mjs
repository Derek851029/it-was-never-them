import { createServer } from "vite";
const v = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
});
try {
  const { Game } = await v.ssrLoadModule("/packages/simulation/index.ts"),
    { approach } = await v.ssrLoadModule("/packages/ai/index.ts");
  const all = process.argv.includes("--all");
  let failed = 0,
    worst = 0,
    hops = 0,
    cases = 0;
  let start = performance.now();
  for (let seed = 0; seed < (all ? 80 : 4); seed++) {
    const g = new Game(seed);
    for (const b of g.blocks.filter((b) => all || b.id % 3 === 1)) {
      const a = {
          ...b.door,
          breed: all ? seed % 9 : 1,
          scale: 1,
          command: all ? "returning" : "",
        },
        d = g.blocks[0].door;
      let i = 0;
      while (i < 400 && Math.hypot(a.x - d.x, a.z - d.z) > 0.28) {
        const t = performance.now();
        approach(a, d, 0.38, g.blocks);
        worst = Math.max(worst, performance.now() - t);
        i++;
      }
      if (i === 400) failed++;
      cases++;
      hops += i;
    }
  }
  console.log(
    JSON.stringify(
      { failed, cases, hops, worst, wall: performance.now() - start },
      null,
      2,
    ),
  );
  if (failed) throw Error("route failure");
} finally {
  await v.close();
}
