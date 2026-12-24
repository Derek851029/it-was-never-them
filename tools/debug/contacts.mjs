// Exercise the shipped GLBs, runtime clip mixer and world-space pins in Babylon.
// Use a flat stretch of roadway and a known path, independent of the AI tick.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
export async function contacts() {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-webgpu"],
  });
  try {
    const page = await browser.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (
        m.type() === "error" ||
        /GPUValidationError|INVALID_OPERATION/.test(m.text())
      )
        errors.push(m.text());
    });
    await page.goto(
      (process.env.GAME_URL ?? "http://127.0.0.1:5185") + "/?seed=77",
    );
    await page.locator("nav button").first().click();
    await page.locator(".hud").waitFor({ timeout: 60000 });
    const rows = await page.evaluate(async () => {
      const { scene, g } = window.fog;
      g.step = () => {};
      const { puppet } = await import("/packages/engine/pet.ts");
      const { LoadAssetContainerAsync } =
        await import("/packages/engine/babylon.ts");
      const registry = await fetch("/registry.json").then((r) => r.json());
      const results = [];
      for (const pet of registry) {
        const assets = await Promise.all(
          [pet.model, pet.lod].map((path) =>
            LoadAssetContainerAsync(path, scene),
          ),
        );
        const trials = [];
        for (const change of [0, 1]) {
          let actor = puppet(scene, assets[0], pet);
          let yaw = 0,
            x = 0,
            z = 0,
            t = 0,
            prev = [],
            maxAngle = 0,
            maxStretch = 0,
            minY = Infinity,
            minBlend = Infinity,
            swap = 0;
          const paws = Array.from({ length: 4 }, () => []);
          let overlap = 0,
            maxFootDrift = 0,
            maxSupportAngle = 0;
          let padEvent,
            lowestVertex,
            mesh,
            points,
            bones,
            pad,
            idx,
            wt,
            delta,
            edges,
            maxEdge = 0;
          function read() {
            mesh = actor.root.getChildMeshes().find((m) => m.name === "coat");
            bones = Object.fromEntries(
              actor.root.getChildTransformNodes().map((n) => [n.name, n]),
            );
            pad = bones.paw0.metadata.pad * pet.anatomy.scale;
            points = mesh.getVerticesData("position");
            delta = mesh.morphTargetManager.getTarget(0).getPositions();
            idx = mesh.getVerticesData("matricesIndices");
            wt = mesh.getVerticesData("matricesWeights");
            edges = mesh.getIndices();
          }
          read();
          for (let frame = 0; frame <= 353; frame++) {
            const speed =
              frame >= 246
                ? frame < 331
                  ? 0.76
                  : Math.max(0, (350 - frame) * 0.04)
                : frame < 12
                  ? frame / 12
                  : frame < 48
                    ? 1.15
                    : frame < 89
                      ? 3.5
                      : frame < 106
                        ? 1.15
                        : 0;
            const turn = frame >= 84 && frame < 126 ? 0.036 : 0;
            const state =
              frame >= 246
                ? "Follow"
                : frame >= 211
                  ? "Idle"
                  : frame < 48
                    ? "Walk"
                    : frame < 89
                      ? "Run"
                      : frame < 106
                        ? "Follow"
                        : frame < 128
                          ? "Idle"
                          : frame < 169
                            ? "Sit"
                            : "Sleep";
            if (frame === 40 || frame === 92) {
              const fresh = puppet(
                scene,
                assets[frame === 40 ? 1 : 0],
                pet,
                actor.clock,
              );
              actor.dispose();
              actor = fresh;
              read();
            }
            t += 1 / 60;
            yaw += turn;
            x += (Math.sin(yaw) * speed) / 60;
            z += (Math.cos(yaw) * speed) / 60;
            actor.root.position.set(x, 0, z);
            actor.root.rotation.y = yaw;
            actor.pose(
              t,
              state,
              speed,
              0,
              change,
              0,
              1,
              0,
              () => 0,
              speed / 60,
              turn,
            );
            const feet = [];
            for (let i = 0; i < 4; i++) {
              const paw = bones["paw" + i],
                p = paw.computeWorldMatrix(true).getTranslation();
              feet.push(p);
              const last = prev[i],
                pin = actor.clock.anchors[i];
              if ((frame === 40 || frame === 92) && last)
                swap = Math.max(swap, p.subtract(last).length());
              if (last && pin && actor.clock.fade === 1) {
                let step = paws[i].at(-1);
                if (!step || step.end !== frame - 1) {
                  step = {
                    start: frame,
                    end: frame,
                    clip: actor.clock.clip,
                    pathMM: 0,
                    xyz: [],
                  };
                  paws[i].push(step);
                } else step.pathMM += p.subtract(last).length() * 1000;
                step.end = frame;
                step.xyz.push(
                  p.asArray().map((v) => Math.round(v * 10000) / 10000),
                );
              }
              const q = bones["lower" + i].rotationQuaternion;
              maxAngle = Math.max(
                maxAngle,
                (2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180) / Math.PI,
              );
              const { knee } = pet.anatomy.landmarks;
              maxStretch = Math.max(
                maxStretch,
                paw.position.length() /
                  Math.hypot(
                    knee * pet.anatomy.scale - pad,
                    (i < 2 ? 0.054 : 0.094) *
                      (pet.id === 3 ? 0.67 : 1) *
                      pet.anatomy.scale,
                  ),
              );
            }
            for (let i = 0; i < 4; i++) {
              const pin = actor.clock.anchors[i];
              if (pin)
                maxFootDrift = Math.max(
                  maxFootDrift,
                  pin.subtract(feet[i]).length(),
                );
              const dir = bones["upper" + i].rotationQuaternion;
              maxSupportAngle = Math.max(
                maxSupportAngle,
                (2 * Math.acos(Math.min(1, Math.abs(dir.w))) * 180) / Math.PI,
              );
            }
            prev = feet;
            if (frame % 3 === 0) {
              mesh.skeleton.prepare(true);
              const matrices = mesh.skeleton.getTransformMatrices(mesh);
              let low = Infinity;
              const world = new Float32Array(points.length);
              // Conservative intersection screen for the fully weighted
              // regions of each pad in the deformed coat's local frame.
              const bounds = Array.from({ length: 4 }, () => [
                Infinity,
                Infinity,
                Infinity,
                -Infinity,
                -Infinity,
                -Infinity,
              ]);
              for (let j = 0, k = 0; j < points.length; j += 3, k += 4) {
                const a = points[j] + change * (delta[j] - points[j]),
                  b = points[j + 1] + change * (delta[j + 1] - points[j + 1]),
                  c = points[j + 2] + change * (delta[j + 2] - points[j + 2]);
                for (let l = k; l < k + 4; l++)
                  if (wt[l]) {
                    const off = idx[l] * 16;
                    for (let h = 0; h < 3; h++)
                      world[j + h] +=
                        wt[l] *
                        (matrices[off + h] * a +
                          matrices[off + h + 4] * b +
                          matrices[off + h + 8] * c +
                          matrices[off + h + 12]);
                  }
                for (let l = k; l < k + 4; l++) {
                  if (
                    wt[l] < 0.8 ||
                    idx[l] < 10 ||
                    idx[l] > 19 ||
                    (idx[l] - 10) % 3
                  )
                    continue;
                  const box = bounds[(idx[l] - 10) / 3];
                  for (let h = 0; h < 3; h++) {
                    box[h] = Math.min(box[h], world[j + h]);
                    box[h + 3] = Math.max(box[h + 3], world[j + h]);
                  }
                }
                if (world[j + 1] < low && world[j + 1] < minY)
                  lowestVertex = [
                    frame,
                    ...points.slice(j, j + 3),
                    ...idx.slice(k, k + 4),
                  ];
                low = Math.min(low, world[j + 1]);
              }
              for (const [i, a] of bounds.entries()) {
                if (!a.every(Number.isFinite))
                  throw Error(pet.breed + " missing pad " + i);
                for (const b of bounds.slice(i + 1)) {
                  const depth = Math.min(
                    ...[0, 1, 2].map(
                      (h) =>
                        Math.min(a[h + 3], b[h + 3]) - Math.max(a[h], b[h]),
                    ),
                  );
                  if (depth > overlap)
                    padEvent = { frame, pair: [i, bounds.indexOf(b)], a, b };
                  overlap = Math.max(overlap, depth);
                }
              }
              minY = Math.min(minY, low);
              if (actor.clock.fade < 1) minBlend = Math.min(minBlend, low);
              for (let j = 0; j < edges.length; j += 3) {
                const a = edges[j] * 3,
                  b = edges[j + 1] * 3;
                const d =
                  (world[a] - world[b]) ** 2 +
                  (world[a + 1] - world[b + 1]) ** 2 +
                  (world[a + 2] - world[b + 2]) ** 2;
                maxEdge = Math.max(maxEdge, d);
              }
            }
          }
          const values = [
            maxAngle,
            maxStretch,
            minY * 1000,
            minBlend * 1000,
            swap * 1000,
            Math.sqrt(maxEdge) * 1000,
            overlap * 1000,
            maxFootDrift * 1000,
            maxSupportAngle,
          ];
          if (!values.every(Number.isFinite))
            throw Error("bad sample " + pet.breed);
          trials.push({
            change,
            padEvent,
            lowestVertex,
            metrics: values.map((n) => +n.toFixed(3)),
            paws,
          });
          actor.dispose();
        }
        assets.forEach((a) => a.dispose());
        results.push({ breed: pet.breed, trials });
      }
      return results;
    });
    assert.deepEqual(errors, []);
    for (const { breed, trials } of rows) {
      for (const { metrics, paws, padEvent } of trials) {
        assert(
          metrics[1] < 1.001 && metrics[2] >= -2 && metrics[3] >= -2,
          breed + " skin or chain",
        );
        assert(
          metrics[6] === 0,
          breed + " pad overlap " + JSON.stringify(padEvent),
        );
        assert(metrics[7] < 1, breed + " anchor miss");
        for (const clip of ["Walk", "Run", "Follow"])
          assert(
            paws
              .flat()
              .some((step) => step.clip === clip && step.end > step.start),
            breed + " unsupported " + clip,
          );
        for (const steps of paws) {
          assert(
            steps.some((s) => s.xyz.length >= 2),
            breed + " no support samples",
          );
          assert(
            steps.every((s) => s.pathMM < 1),
            breed + " sliding pivot",
          );
        }
      }
    }
    console.log(
      JSON.stringify({
        metrics: [
          "lowerAngleDeg",
          "maxLowerLengthRatio",
          "minYMM",
          "minBlendMM",
          "swapFrameTravelMM",
          "maxSampleEdgeMM",
          "padBoxOverlapMM",
          "pinErrorMM",
          "upperAngleDeg",
        ],
        rows,
      }),
    );
  } finally {
    await browser.close();
  }
}
