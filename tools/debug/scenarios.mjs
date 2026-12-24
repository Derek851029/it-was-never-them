import { chromium } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import assert from "node:assert/strict";
const gl = process.argv.includes("--webgl"),
  api = gl ? "WebGL" : "WebGPU";
const soak = process.argv.includes("--soak"),
  seconds = soak ? 1800 : Number(process.env.TRIAL || 0);
const prefix =
  "docs/phase7/" + (process.env.RUN ?? (soak ? "soak" : "route")) + "-" + api;
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-precise-memory-info",
    gl ? "--disable-webgpu" : "--enable-unsafe-webgpu",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
  ],
});
const report = {
  measuredAt: new Date().toISOString(),
  platform: os.platform(),
  release: os.release(),
  cpu: os.cpus()[0].model,
  chrome: browser.version(),
  api,
  viewport: [1280, 800],
  seconds,
  events: [],
  errors: [],
};
function save(data) {
  if (data) report.events.push(data);
  fs.writeFileSync(prefix + ".json", JSON.stringify(report, null, 2) + "\n");
}
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p.on("pageerror", (e) => report.errors.push(e.message));
  p.on("console", (m) => {
    if (
      m.type() === "error" ||
      /GPUValidationError|INVALID_OPERATION|uncaptured error/i.test(m.text())
    )
      report.errors.push(m.text());
  });
  p.on("response", (r) => {
    if (r.status() >= 400) report.errors.push(r.url());
  });
  await p.addInitScript((gl) => {
    performance.setResourceTimingBufferSize(30000);
    if (gl) Object.defineProperty(navigator, "gpu", { value: undefined });
    // Only the measurement page opts into timestamp queries. Keep the
    // production device requirements and the reference build unchanged.
    if (!gl && window.GPUAdapter) {
      const request = GPUAdapter.prototype.requestDevice;
      GPUAdapter.prototype.requestDevice = function (descriptor = {}) {
        if (!this.features.has("timestamp-query"))
          return request.call(this, descriptor);
        return request.call(this, {
          ...descriptor,
          requiredFeatures: [
            ...new Set([
              ...(descriptor.requiredFeatures ?? []),
              "timestamp-query",
            ]),
          ],
        });
      };
    }
    window.disposed = 0;
    window.released = [];
  }, gl);
  await p.goto((process.env.GAME_URL ?? "http://127.0.0.1:5185") + "/?seed=77");
  const start = Date.now();
  await p.locator("nav button").first().click();
  await p.locator(".hud").waitFor({ timeout: 60000 });
  report.hudMs = Date.now() - start;
  await p.keyboard.press("f");
  await p.keyboard.press("f");
  await p.waitForTimeout(2300);
  if (process.argv.includes("--shaders")) {
    // Track engine-issued effect identities, not browser/driver binaries.
    // Only the comparison page can opt out of our normal session policy.
    report.effectPolicy = await p.evaluate((releaseUnused) => {
      const { engine } = window.fog;
      const type = Object.values(engine._compiledEffects)[0]?.constructor;
      if (engine.name !== "WebGPU" || !type?.PersistentMode)
        throw Error("WebGPU effects missing");
      if (releaseUnused) type.PersistentMode = false;
      const ids = new Set(),
        keys = new Set();
      // Measure synchronous effect creation, not asynchronous GPU work.
      // Existing startup effects must not count as new on a cache hit.
      const known = new Set(
        Object.values(engine._compiledEffects).map((e) => e.uniqueId),
      );
      let added = 0,
        cost = 0,
        peak = 0,
        peakMs = 0;
      engine.onEndFrameObservable.add(() => {
        peak = Math.max(peak, added);
        peakMs = Math.max(peakMs, cost);
        cost = added = 0;
      });
      const create = engine.createEffect;
      engine.createEffect = function (...args) {
        const at = performance.now();
        const entry = create.apply(this, args);
        cost += performance.now() - at;
        if (!known.has(entry.uniqueId)) {
          known.add(entry.uniqueId);
          added++;
        }
        ids.add(entry.uniqueId);
        keys.add(entry.key);
        return entry;
      };
      window.resetEffectPeaks = () => {
        peak = peakMs = cost = added = 0;
      };
      window.effectSample = () => ({
        maxNewEffectsPerFrame: peak,
        maxCreateEffectMsPerFrame: +peakMs.toFixed(2),
        observedKeys: keys.size,
        rebuilds: ids.size - keys.size,
      });
      engine.onDisposeObservable.addOnce(() => {
        delete window.effectSample;
        delete window.resetEffectPeaks;
      });
      return type.PersistentMode ? "session" : "reference";
    }, process.argv.includes("--release-unused"));
  }
  report.info = await p.evaluate(() => {
    const { g, engine, scene } = window.fog;
    const cache = engine._cacheBindGroups?.constructor;
    let peakGroups = 0,
      groupDrops = 0,
      lastGroups = 0;
    if (cache)
      engine.onEndFrameObservable.add(() => {
        const count = cache.Statistics.totalCreated;
        if (lastGroups > count) groupDrops++;
        peakGroups = Math.max(peakGroups, count);
        lastGroups = count;
      });
    function resources() {
      const { g, scene, engine } = window.fog;
      const textures = new Set(
        scene.textures.map((t) => t.getInternalTexture()).filter(Boolean),
      );
      return {
        assets: window.fog.assets?.(),
        saveChars: localStorage.getItem("fog.trip.1")?.length,
        shaderVariants: Object.keys(engine._compiledEffects).length,
        ...(cache ? { peakGroups, groupDrops } : {}),
        bindGroups:
          engine._cacheBindGroups?.constructor.Statistics?.totalCreated,
        ...window.effectSample?.(),
        meshes: scene.meshes.length,
        materials: scene.materials.length,
        textures: scene.textures.length,
        textureRGBA8MiB:
          [...textures].reduce(
            (s, t) =>
              s +
              t.width *
                t.height *
                4 *
                (t.isCube ? 6 : 1) *
                (t.generateMipMaps ? 4 / 3 : 1),
            0,
          ) / 1048576,
        internal: engine.getLoadedTexturesCache().length,
        rigs: scene.skeletons.length,
        groups: scene.animationGroups.length,
        morphs: scene.morphTargetManagers.length,
        chunks: g.loaded,
        heapMiB: performance.memory?.usedJSHeapSize / 1048576,
        disposed: window.disposed,
      };
    }
    window.resources = resources;
    window.observeRelease = () => {
      const { scene, engine } = window.fog;
      scene.onDisposeObservable.addOnce(() => window.disposed++);
      engine.onDisposeObservable.addOnce(() =>
        window.released.push(Object.keys(engine._compiledEffects).length),
      );
    };
    window.observeRelease();
    if (engine.name === "WebGPU" && engine.getCaps().timerQuery)
      engine.enableGPUTimingMeasurements = true;
    let elapsedNs;
    if (engine.webGLVersion === 2) {
      const gl = engine._gl,
        timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
      if (timer) {
        const ring = [];
        let current;
        engine.onBeginFrameObservable.add(() => {
          elapsedNs = undefined;
          if (gl.getParameter(timer.GPU_DISJOINT_EXT)) {
            while (ring.length) gl.deleteQuery(ring.pop());
          }
          while (
            ring.length &&
            gl.getQueryParameter(ring[0], gl.QUERY_RESULT_AVAILABLE)
          ) {
            const query = ring.shift();
            elapsedNs = gl.getQueryParameter(query, gl.QUERY_RESULT);
            gl.deleteQuery(query);
          }
          if (ring.length < 8) {
            current = gl.createQuery();
            gl.beginQuery(timer.TIME_ELAPSED_EXT, current);
          }
        });
        engine.onEndFrameObservable.add(() => {
          if (current) {
            gl.endQuery(timer.TIME_ELAPSED_EXT);
            ring.push(current);
            current = null;
          }
        });
        engine.onDisposeObservable.addOnce(() => {
          for (const q of ring) gl.deleteQuery(q);
        });
      }
    } else engine.captureGPUFrameTime?.(true);
    let t = 0,
      cpu = 0;
    engine.onBeginFrameObservable.add(() => (t = performance.now()));
    engine.onEndFrameObservable.add(() => (cpu = performance.now() - t));
    const percentile = (v, x) =>
      v.length
        ? +v.sort((a, b) => a - b)[Math.ceil(v.length * x) - 1].toFixed(3)
        : null;
    window.sample = async (name, duration, act) => {
      window.resetEffectPeaks?.();
      const data = [],
        start = performance.now(),
        t0 = g.time,
        goals = new Set(),
        chunks = new Set(),
        near = [];
      let last = start;
      do {
        act?.(g.time - t0);
        await new Promise(requestAnimationFrame);
        const now = performance.now(),
          gpu = elapsedNs ?? engine.getGPUFrameTimeCounter?.()?.current;
        if (now - start > duration * 2000 + 4000)
          throw Error("stalled " + name);
        if (g.end || g.panel) throw Error(g.end || g.panel);
        data.push([
          now - last,
          cpu,
          gpu > 0 ? gpu / 1e6 : null,
          engine._drawCalls.current,
          scene.getActiveIndices() / 3,
          g.metrics.aiMs,
          g.metrics.animMs,
          g.metrics.cityMs,
          g.metrics.simMs,
          (engine.gpuTimeInFrameForMainPass?.counter.current || NaN) / 1e6,
        ]);
        last = now;
        const pets = g.near;
        near.push(pets.length);
        for (const a of pets) goals.add(a.goal);
        chunks.add(g.loaded);
      } while (g.time - t0 < duration);
      const row = {
        name,
        frames: data.length,
        wallMs: last - start,
        sim: g.time,
        fps: +((data.length * 1000) / (last - start)).toFixed(2),
        size: [engine.getRenderWidth(), engine.getRenderHeight()],
        chunkRange: [Math.min(...chunks), Math.max(...chunks)],
        maxPets: Math.max(...near),
        goals: [...goals],
        ...resources(),
      };
      for (const [i, key] of [
        "frame",
        "cpu",
        "gpu",
        "draws",
        "activeTriangles",
        "ai",
        "anim",
        "city",
        "simStep",
        "gpuMainPass",
      ].entries()) {
        const v = data.map((d) => d[i]).filter(Number.isFinite);
        row[key] = v.length
          ? {
              mean: +(v.reduce((s, n) => s + n, 0) / v.length).toFixed(3),
              p95: percentile(v, 0.95),
              p99: percentile(v, 0.99),
              max: percentile(v, 1),
            }
          : null;
      }
      row.navigation = g.metrics.nav ? { ...g.metrics.nav } : null;
      return row;
    };
    return {
      name: engine.name,
      timingSupported: !!engine.getCaps().timerQuery,
      webGL: engine.webGLVersion,
      renderer:
        engine.getGlInfo?.()?.renderer || engine._adapterInfo?.architecture,
      hour: g.hour,
      seed: g.seed,
      ...resources(),
    };
  });
  assert.equal(report.info.name, api);
  if (gl) assert.equal(report.info.webGL, 2);
  save();
  const sample = async (name, seconds) => {
    console.log(name);
    save(
      await p.evaluate(
        ([name, seconds]) => window.sample(name, seconds),
        [name, seconds],
      ),
    );
  };
  if (seconds) {
    await sustain(p);
  } else {
    await p.evaluate(() => {
      const { g } = window.fog;
      Object.assign(g.p, { x: -41, z: 0, yaw: Math.PI / 2 });
      g.keys.add("shift");
      g.keys.add("w");
    });
    await sample("move", 14);
    report.rangeEnd = await p.evaluate(() => {
      const { g } = window.fog;
      g.resetInput();
      return g.p.x;
    });
    assert(report.rangeEnd > 28);
    for (const kind of ["住宅", "超市"]) {
      const row = await p.evaluate(async (kind) => {
        const { g } = window.fog;
        const b = g.blocks.find((b) => b.kind === kind);
        Object.assign(g.p, b.door);
        await window.sample("warm", 0.8);
        const times = [];
        for (let k = 0; k < 5; k++) {
          for (const enter of [true, false]) {
            g.key(enter ? "e" : "q");
            if (enter !== !!g.room) throw Error("transition failure");
            const row = await window.sample("transfer", 0.38);
            times.push({
              enter,
              ms: row.frame.max,
              city: row.city?.max,
              actors: row.anim?.max,
              cpu: row.cpu?.max,
              ...window.resources(),
            });
          }
        }
        return { name: kind, times };
      }, kind);
      save(row);
    }
    await p.evaluate(() => {
      const { g } = window.fog;
      Object.assign(g.p, { x: 0, z: -3, yaw: 0 });
      g.pets.slice(0, 8).forEach((a, i) => {
        const x = i - 3.5;
        Object.assign(a, {
          room: -1,
          x,
          z: 1,
          anchor: { x, z: 1 },
          breed: i,
          level: 0,
          stage: a.immune ? "Immune" : "Healthy",
          yaw: Math.PI,
        });
      });
    });
    await sample("pack", 4);
    await p.evaluate(() => {
      const { g } = window.fog;
      g.time += ((22 - g.hour) * g.config.day) / 0.4;
      g.weather = "雨";
    });
    await sample("rain22", 4);
    for (const quality of [0.55, 0.8, 1, 0.55, 1]) {
      await p.evaluate((q) => (window.fog.g.config.quality = q), quality);
      await sample("quality" + quality, 1.2);
    }
    // A movement stress fixture starts before story discovery. Reproduce a
    // post-warning encounter here. No such edits are used by walk or soak.
    report.chaseFixture = "chapter 3 after warning";
    await p.evaluate(() => {
      const { g } = window.fog;
      g.trip.book.decision = "warn";
      g.trip.book.chapter = 3;
      for (const [k, a] of g.pets.slice(1, 4).entries()) {
        Object.assign(a, {
          immune: false,
          room: -1,
          x: k * 0.32,
          z: 1,
          level: k ? 0 : 1,
          stage: "Healthy",
          goal: k ? "Idle" : "蛻變",
          next: g.time + 1.6,
          yaw: Math.PI,
          until: g.time + 1.5,
        });
      }
      g.afterMeal(g.pets[1]);
      g.pets[1].next = g.time + 1.6;
      g.keys.add("s");
    });
    await sample("chase", 4.3);
    report.infection = await p.evaluate(() => {
      const { g } = window.fog;
      g.resetInput();
      return {
        events: g.events.length,
        exposed: g.pets.filter((a) => a.exposure > 0 || a.stage === "Exposed")
          .length,
        contacts: g.contacts?.length,
      };
    });
    assert(report.events.at(-1).goals.includes("追獵"));
    assert(report.infection.exposed > 0 || report.infection.events > 1);
    await p.screenshot({ path: prefix + ".jpg" });
  }
  const session = await p.context().newCDPSession(p);
  if (soak) {
    await session.send("HeapProfiler.collectGarbage");
    const usage = await session.send("Runtime.getHeapUsage");
    report.retainedMiB = usage.usedSize / 1048576;
    report.backingMiB = usage.backingStorageSize / 1048576;
  }
  for (let i = 1; i <= 3; i++) {
    await p.keyboard.press("Escape");
    assert.match(await p.getByRole("status").innerText(), /自動存檔完成/);
    if (i === 3)
      p.once("dialog", async (dialog) => {
        assert.match(dialog.message(), /覆蓋/);
        await dialog.accept();
      });
    await p.getByRole("button", { name: "重新開始" }).click();
    await p.locator(".hud").waitFor({ timeout: 60000 });
    await p.waitForTimeout(1250);
    const row = await p.evaluate(() => {
      window.observeRelease();
      return {
        name: "reset",
        ...window.resources(),
        previousShaders: window.released,
      };
    });
    await session.send("HeapProfiler.collectGarbage");
    row.retainedMiB =
      (await session.send("Runtime.getHeapUsage")).usedSize / 1048576;
    save(row);
    assert.equal(row.disposed, i);
    assert.deepEqual(row.previousShaders, Array(i).fill(0));
  }
  const assets = await p.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((r) => /\.(glb|jpg|wav|hdr)$/.test(r.name))
      .map((r) => [r.name.split("/").at(-1), r.duration, r.transferSize]),
  );
  report.assets = {
    count: assets.length,
    bytes: assets.reduce((a, b) => a + b[2], 0),
    slowest: assets.sort((a, b) => b[1] - a[1]).slice(0, 8),
  };
  assert.deepEqual(report.errors, []);
  // Check resource ownership at matching points in the fresh sessions.
  const resets = report.events.filter((e) => e.name === "reset");
  assert(
    resets.every(
      (r) =>
        r.rigs === resets[0].rigs &&
        r.morphs === resets[0].morphs &&
        r.textures === resets[0].textures,
    ),
  );
  report.complete = true;
} finally {
  save();
  await browser.close();
}

// One real-time session. No writes to positions, stats, tick, clock or inventory.
// The driver uses the same simulation actions as the keyboard and menu.
async function sustain(p) {
  const escort = process.argv.includes("--companion");
  if (escort) {
    const walk = (target) =>
      p.evaluate(async (target) => {
        const { g } = window.fog;
        const start = performance.now();
        while (true) {
          const a = g.pets[0],
            shop = g.blocks.find((b) => b.kind === "超市");
          const { x, z } =
            target === "door"
              ? { x: shop.x, z: shop.door.z - 1 }
              : target === "dog"
                ? { x: a.x, z: a.z - 0.95 }
                : { x: shop.x, z: 1.4 };
          const dx = x - g.p.x,
            dz = z - g.p.z;
          g.p.yaw = Math.atan2(dx, dz);
          g.resetInput();
          if (Math.hypot(dx, dz) < 0.3) return;
          if (performance.now() - start > 10000)
            throw Error("no approach " + target);
          g.keys.add("w");
          await new Promise(requestAnimationFrame);
        }
      }, target);
    await walk("door");
    const press = (k) => p.keyboard.press(k);
    await press("e");
    await press("e");
    for (let i = 0; i < 3; i++)
      await p.getByRole("button", { name: /狗飼料/ }).click({ timeout: 4000 });
    await press("Escape");
    await press("q");
    await walk("road");
    await walk("dog");
    await press("r");
    for (let i = 0; i < 3; i++) {
      await press("g");
      await p.waitForFunction(
        () => window.fog.g.pets[0].until < window.fog.g.time,
        null,
        { timeout: 7000 },
      );
    }
    await press("t");
    assert.equal(
      await p.evaluate(() => window.fog.g.pets[0].command),
      "follow",
    );
    console.log("invited");
  }
  const start = Date.now();
  const first = await p.evaluate((escort) => {
    const { g } = window.fog;
    const shop = g.blocks.find((b) => b.kind === "超市");
    const home = g.blocks.find((b) => b.house && b.x < 0 && b.z === 11);
    const flat = (x) => ({ x, z: 0 });
    const door = (b) => ({ x: b.door.x, z: b.door.z - 1.2, id: b.id });
    const path = [
      flat(shop.x),
      door(shop),
      flat(shop.x),
      flat(41),
      flat(home.x),
      door(home),
      flat(home.x),
      flat(-41),
    ];
    let i = 0,
      left = 0,
      visits = 0,
      metres = 0,
      prior = null,
      meals = 0,
      quality = -1;
    let together = 0,
      inside = 0,
      apart = 0;
    window.drive = () => {
      if (escort) {
        const a = g.pets[0];
        if (a.command !== "follow" || a.hp <= 0) throw Error("lost companion");
        if (a.room === g.local && Math.hypot(a.x - g.p.x, a.z - g.p.z) < 5) {
          together++;
          if (g.room) inside++;
        } else apart++;
      }
      const point = path[i],
        p = g.p;
      const slot = Math.floor(g.time / 75);
      if (slot !== quality) {
        g.config.quality = [0.8, 1, 0.55][slot % 3];
        quality = slot;
      }
      if (g.room) {
        prior = null;
        if (g.time >= left) {
          g.key("q");
          i = (i + 1) % path.length;
        }
        return;
      }
      if (prior) metres += Math.hypot(prior.x - p.x, prior.z - p.z);
      prior = { x: p.x, z: p.z };
      if (p.hunger > 64) {
        const count = g.pack.bag[6];
        g.use(6);
        if (count === g.pack.bag[6]) throw Error("meal missing");
        meals++;
      }
      const dx = point.x - p.x,
        dz = point.z - p.z;
      p.yaw = Math.atan2(dx, dz);
      g.resetInput();
      if (Math.hypot(dx, dz) > 0.39) {
        g.keys.add("w");
        if (p.stamina > 23 && Math.abs(dx) > 4) g.keys.add("shift");
      } else if (point.id !== undefined) {
        g.key("e");
        if (g.local !== point.id) throw Error("door mismatch");
        left = g.time + 2.4;
        visits++;
        prior = null;
        if (visits === 1) {
          g.key("e");
          g.purchase(6);
          g.purchase(6);
          g.key("escape");
          if (g.pack.bag[6] !== 2) throw Error("shop mismatch");
        }
      } else i = (i + 1) % path.length;
    };
    window.progress = () => ({
      companion: escort
        ? { together, inside, apart, room: g.pets[0].room, hp: g.pets[0].hp }
        : undefined,
      visits,
      metres,
      meals,
      quality: g.config.quality,
      weather: g.weather,
      room: g.local,
      x: g.p.x,
      z: g.p.z,
      hp: g.p.hp,
    });
    return g.time;
  }, escort);
  const gc = process.argv.includes("--gc")
    ? await p.context().newCDPSession(p)
    : null;
  let simulated = 0;
  do {
    const row = await p.evaluate(
      async (duration) => ({
        ...(await window.sample("play", duration, window.drive)),
        ...window.progress(),
      }),
      Math.min(30, seconds),
    );
    simulated = row.sim - first;
    if (gc) {
      await gc.send("HeapProfiler.collectGarbage");
      const usage = await gc.send("Runtime.getHeapUsage");
      row.retainedMiB = usage.usedSize / 1048576;
      row.backingMiB = usage.backingStorageSize / 1048576;
    }
    row.elapsed = (Date.now() - start) / 1000;
    console.log(row.elapsed, row.sim, row.metres, row.visits, row.heapMiB);
    save(row);
    assert.deepEqual(report.errors, []);
  } while (simulated < seconds || Date.now() - start < seconds * 1000);
  report.activeSeconds = simulated;
  report.wallSeconds = (Date.now() - start) / 1000;
  if (soak) {
    const last = report.events.at(-1);
    if (!gl && report.info.bindGroups !== undefined) {
      assert(last.peakGroups < 8192);
      assert(last.groupDrops > 0);
    }
    if (escort) {
      assert(last.companion.inside > 0);
      assert(last.companion.together > last.companion.apart);
    }
    assert(
      last.visits > 30 &&
        last.metres > 3000 &&
        last.hp === 100 &&
        last.meals > 0,
    );
    assert(new Set(report.events.map((r) => r.quality)).size === 3);
    assert(new Set(report.events.map((r) => r.weather)).size === 4);
  }
  await p.evaluate(() => window.fog.g.resetInput());
  await p.screenshot({ path: prefix + ".jpg" });
  if (gc && !gl && !soak) {
    // Separate diagnostic after the run to identify resources still held by
    // the engine cache. Never run this probe during a scored soak.
    report.beforeTrim = await p.evaluate(() => {
      const { g, engine } = window.fog;
      g.panel = "暫停";
      const by = engine._cacheBindGroups.constructor;
      const total = by.Statistics.totalCreated;
      by.ResetCache();
      return total;
    });
    await gc.send("HeapProfiler.collectGarbage");
    const usage = await gc.send("Runtime.getHeapUsage");
    report.afterTrimMiB = usage.usedSize / 1048576;
    report.afterTrimBackingMiB = usage.backingStorageSize / 1048576;
    await p.keyboard.press("Escape");
    await p.waitForTimeout(600);
  }
}
