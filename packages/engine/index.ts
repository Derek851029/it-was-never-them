import { FieldMeter, profiles } from "../shared/field-meter";
import { environment, finish } from "./materials";
import { atmosphere } from "./surfaces";
import {
  AbstractEngine,
  Effect,
  WebGPUCacheBindGroups,
  Engine,
  WebGPUEngine,
  Scene,
  Vector3,
  FreeCamera,
  Color3,
  Color4,
  HemisphericLight,
  DirectionalLight,
  SpotLight,
  PointLight,
  MeshBuilder,
  HavokPlugin,
  PhysicsAggregate,
  PhysicsShapeType,
} from "./babylon";
import "@babylonjs/loaders/glTF";
import Havok from "@babylonjs/havok";
import wasm from "@babylonjs/havok/lib/esm/HavokPhysics.wasm?url";
import { navStats } from "../ai/navigation";
import { Game } from "../simulation";
import { clamp } from "../shared";
import { effects } from "./effects";
import { audio } from "./sound";
import { city } from "./city";
import { library } from "./library";
import { actors } from "./actors";
import { biteSeconds, fall } from "./fall";
// Shader includes are expensive to rebuild when the last visible mesh
// using a variant streams out. Babylon keeps compiled effects per engine
// and force-releases them on dispose. Only the policy switch is static.
let webgpuUsers = 0;
let priorMode = false;
function retainVariants(engine: WebGPUEngine) {
  if (webgpuUsers++ === 0) {
    priorMode = Effect.PersistentMode;
    Effect.PersistentMode = true;
  }
  // Babylon 9.40 stores every buffer/texture combination in a static
  // lookup tree, even after the source chunk is disposed. Drop only that
  // lookup tree after submission. Live draw contexts keep their bindings.
  // The measured 59k groups retained ~43 MiB, so budget about 6 MiB.
  engine.onEndFrameObservable.add(() => {
    if (
      webgpuUsers === 1 &&
      WebGPUCacheBindGroups.NumBindGroupsCreatedTotal >= 8192
    )
      WebGPUCacheBindGroups.ResetCache();
  });
  engine.onDisposeObservable.addOnce(() => {
    if (--webgpuUsers === 0) Effect.PersistentMode = priorMode;
  });
}
async function graphics(canvas: HTMLCanvasElement): Promise<AbstractEngine> {
  if (await WebGPUEngine.IsSupportedAsync.catch(() => false)) {
    const engine = new WebGPUEngine(canvas);
    try {
      await engine.initAsync();
      retainVariants(engine);
      return engine;
    } catch (error) {
      console.warn(error);
      engine.dispose();
    }
  }
  return new Engine(canvas, false);
}
export async function start(
  canvas: HTMLCanvasElement,
  g: Game,
  refresh: () => void,
  signal: AbortSignal,
  onLost: () => void,
) {
  const started = import.meta.env.DEV ? performance.now() : 0;
  const engine = await graphics(canvas);
  if (signal.aborted) {
    engine.dispose();
    return;
  }
  const scene = new Scene(engine);
  const clean = () => {
    if (scene.isDisposed) return;
    engine.stopRenderLoop();
    scene.dispose();
    engine.dispose();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  };
  engine.onContextLostObservable.addOnce(() => {
    if (g.fatalBite && g.falling) {
      g.fatalBite.progress = 1;
      refresh();
    } else if (!signal.aborted && !g.end) {
      g.resetInput();
      g.onCheckpoint?.();
      onLost();
    }
  });
  try {
    const physics = await Havok({ locateFile: () => wasm });
    if (signal.aborted) {
      clean();
      return;
    }
    scene.enablePhysics(
      new Vector3(0, -9.8, 0),
      new HavokPlugin(true, physics),
    );
    const camera = new FreeCamera("eyes", Vector3.Zero(), scene);
    camera.minZ = 0.045;
    camera.maxZ = 140;
    camera.inputs.clear();
    scene.clearColor = new Color4(0.62, 0.8, 0.89, 1);
    const sky = new HemisphericLight("sky", Vector3.Up(), scene);
    sky.groundColor = new Color3(0.38, 0.32, 0.29);
    sky.intensity = 0.88;
    const sun = new DirectionalLight(
      "sun",
      new Vector3(-0.55, -1, 0.42),
      scene,
    );
    sun.diffuse = new Color3(1, 0.85, 0.66);
    const local = new PointLight(
      "interior",
      new Vector3(-1.2, 2.82, -1),
      scene,
    );
    local.range = 8;
    local.includeOnlyWithLayerMask = 0x10000000;
    const lamp = new SpotLight(
      "torch",
      Vector3.Zero(),
      Vector3.Forward(),
      0.9,
      3,
      scene,
    );
    lamp.parent = camera;
    const floor = MeshBuilder.CreateGround(
      "street",
      { width: 168, height: 168 },
      scene,
    );
    environment(scene);
    const road = finish(scene, "asphalt_02", 33.6, 33.6, "road");
    floor.material = road;
    floor.receiveShadows = true;
    new PhysicsAggregate(floor, PhysicsShapeType.BOX, { mass: 0 }, scene);
    const skybox = atmosphere(scene);
    // Warm up the road material alongside the first visible GLBs.
    const [sync, animate] = await Promise.all([
      city(scene, g),
      actors(scene, g),
      road.forceCompilationAsync(floor),
    ]);
    if (signal.aborted) {
      clean();
      return;
    }
    signal.addEventListener("abort", clean, { once: true });
    let meter: FieldMeter | undefined;
    if (import.meta.env.DEV) {
      if (new URLSearchParams(location.search).get("measure") === "1") {
        meter = new FieldMeter(started, () => ({
          backend: engine.name,
          viewport: [innerWidth, innerHeight],
          canvas: [engine.getRenderWidth(), engine.getRenderHeight()],
          quality: g.detail,
          mode: g.config.quality,
          meshes: scene.meshes.length,
          textures: scene.textures.length,
          materials: scene.materials.length,
          rigs: scene.skeletons.length,
          assets: library(scene).stats(),
          chunks: g.loaded,
          chapter: g.trip.chapter,
          room: g.room?.kind ?? "街道",
          hour: g.hour,
          weather: g.weather,
          heapBytes:
            (
              performance as Performance & {
                memory?: { usedJSHeapSize: number };
              }
            ).memory?.usedJSHeapSize ?? null,
        }));
        profiles.set(g, () => meter?.report());
        const suspend = () => meter?.interrupt();
        document.addEventListener("visibilitychange", suspend, { signal });
        window.addEventListener("blur", suspend, { signal });
        signal.addEventListener("abort", () => profiles.delete(g), {
          once: true,
        });
        scene.onAfterRenderObservable.add(() =>
          meter?.frame(
            performance.now(),
            engine._drawCalls.current,
            scene.getActiveIndices() / 3,
          ),
        );
      }
      scene.onBeforeAnimationsObservable.add(() =>
        engine._drawCalls.fetchNewFrame(),
      );
      Object.assign(window, {
        fog: { g, scene, engine, refresh, assets: library(scene).stats },
      });
      signal.addEventListener(
        "abort",
        () => {
          if (Reflect.get(window, "fog")?.g === g)
            Reflect.deleteProperty(window, "fog");
        },
        { once: true },
      );
    }
    const sounds = audio(g, signal),
      fx = effects(scene, g, sun, road);
    const p = g.p;
    function lock() {
      if (!g.panel && !g.end && !document.pointerLockElement)
        canvas.requestPointerLock?.()?.catch(() => {
          g.message = "可拖曳畫面或使用方向鍵轉向";
        });
    }
    canvas.addEventListener(
      "click",
      () => {
        if (g.end) return;
        lock();
        const hit = scene.pickWithRay(
          camera.getForwardRay(3.6),
          (m) => m.name !== "contact" && m.isEnabled() && m.isPickable,
        );
        let node = hit?.pickedMesh?.parent;
        while (node && node.metadata?.animalId === undefined)
          node = node.parent;
        const id = node?.metadata?.animalId;
        if (g.choices.some((a) => a.id === id)) {
          g.focus = id;
          g.notice = 0;
          refresh();
        }
      },
      { signal },
    );
    window.addEventListener(
      "mousemove",
      (e) => {
        if (
          !g.panel &&
          !g.end &&
          (document.pointerLockElement === canvas ||
            (e.buttons === 1 && e.target === canvas))
        ) {
          p.yaw += e.movementX * 0.002 * g.config.sensitivity;
          p.pitch = clamp(
            p.pitch + e.movementY * 0.002 * g.config.sensitivity,
            -1.45,
            1.45,
          );
        }
      },
      { signal },
    );
    window.addEventListener(
      "keydown",
      (e) => {
        if (g.end) return;
        const k = e.key.toLowerCase();
        if (import.meta.env.DEV && k === "f3") {
          e.preventDefault();
          g.panel = g.panel ? "" : "Debug";
          refresh();
          return;
        }
        if (g.panel === "旅程" && (k === "tab" || k === " ")) return;
        if (["tab", " ", "control"].includes(k)) e.preventDefault();
        if (e.repeat) return;
        g.key(k);
        if (!g.panel) g.keys.add(k);
        else g.resetInput();
        refresh();
      },
      { signal },
    );
    window.addEventListener(
      "keyup",
      (e) => g.keys.delete(e.key.toLowerCase()),
      { signal },
    );
    function pause() {
      g.resetInput();
      if (!g.panel && !g.end) g.panel = "暫停";
      refresh();
    }
    window.addEventListener("blur", pause, { signal });
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) pause();
      },
      { signal },
    );
    document.addEventListener(
      "pointerlockchange",
      () => {
        if (!document.pointerLockElement && !g.panel) pause();
      },
      { signal },
    );
    window.addEventListener("resize", () => engine.resize(), { signal });
    let debt = 0,
      last = -1;
    let sprint = 0;
    const viewfinder = document.createElement("canvas");
    engine.runRenderLoop(() => {
      sounds();
      if (g.panel && !document.hidden && document.hasFocus())
        g.trip.read(g, engine.getDeltaTime() / 1000);
      if (g.panel || (g.end && !g.falling) || document.hidden) {
        if (import.meta.env.DEV) meter?.interrupt();
        g.resetInput();
        if (document.pointerLockElement === canvas) document.exitPointerLock();
        return;
      }
      const simStart = import.meta.env.DEV ? performance.now() : 0;
      const dt = Math.min(0.15, engine.getDeltaTime() / 1000);
      if (g.fatalBite) {
        g.fatalBite.progress = Math.min(
          1,
          g.fatalBite.progress + dt / biteSeconds,
        );
      } else {
        debt += dt;
        while (debt >= 1 / 60 && !g.end) {
          g.step(1 / 60);
          debt -= 1 / 60;
        }
      }
      if (import.meta.env.DEV) g.metrics.simMs = performance.now() - simStart;
      camera.position.set(
        p.x,
        p.y +
          (p.low ? 1 : 1.63) +
          (g.config.bob && p.noise
            ? Math.sin(g.time * 10) * 0.029 * g.config.shake
            : 0),
        p.z,
      );
      camera.rotation.set(p.pitch, p.yaw, 0);
      camera.fov = Math.min(
        2.05,
        (g.config.fov * Math.PI) /
          180 /
          Math.min(1, Math.sqrt(engine.getAspectRatio(camera))),
      );
      sprint += (Number(p.noise > 4) - sprint) * (1 - Math.exp(-dt * 9));
      if (g.config.bob) camera.fov += 0.12 * sprint * g.config.shake;
      if (g.fatalBite) {
        fall(camera, g);
        canvas.style.opacity = String(
          clamp((1 - g.fatalBite.progress) / 0.36, 0, 1),
        );
      }
      lamp.setEnabled(p.lamp);
      lamp.intensity = p.lamp ? 18 : 0;
      local.setEnabled(!!g.room);
      local.position.set(
        g.room?.store ? 0 : -3,
        2.79,
        g.room?.store ? 0 : -2.5,
      );
      const event = g.director.active;
      const dim =
        event && g.director.dim
          ? 1 -
            0.65 *
              event.intensity *
              Math.sin(
                (Math.PI * (g.time - event.at)) / (event.end - event.at),
              ) **
                2
          : 1;
      local.intensity =
        (g.local === 0 && g.refuge.has("lamp")
          ? 9
          : g.local === 0 && g.refuge.state.crisis === "斷電"
            ? 0.3
            : g.evacuated
              ? 2
              : g.room?.store
                ? 8
                : 6) * dim;
      local.diffuse.set(
        1,
        g.room?.store ? 0.96 : 0.83,
        g.room?.store ? 0.93 : 0.66,
      );
      floor.setEnabled(!g.room);
      const cityStart = import.meta.env.DEV ? performance.now() : 0;
      sync();
      const animStart = import.meta.env.DEV ? performance.now() : 0;
      animate();
      if (import.meta.env.DEV) {
        g.metrics.animMs = performance.now() - animStart;
        g.metrics.cityMs = animStart - cityStart;
        g.metrics.nav = navStats(g.blocks);
      }
      const light =
        clamp(0.53 + 0.56 * Math.sin(((g.hour - 6) * Math.PI) / 12), 0.13, 1) *
        (g.weather === "晴" ? 1 : 0.78);
      scene.environmentIntensity = g.room ? 0.24 : 0.12 + light * 0.54;
      sky.diffuse.set(0.76 + 0.24 * light, 0.85 + 0.15 * light, 1);
      sky.intensity = g.room ? 0.48 : 0.22 + light * 0.48;
      sun.intensity = g.room
        ? 0.24 + 0.58 * light
        : light * (g.weather === "晴" ? 1.14 : 0.77);
      const warmth = 1 - light;
      const dusk = Math.max(0, 1 - Math.abs(g.hour - 17.9) / 2.4);
      sun.diffuse.set(
        0.76 + 0.24 * light + 0.14 * dusk,
        0.94 - 0.13 * warmth - 0.19 * dusk,
        0.84 + 0.16 * warmth - 0.41 * dusk,
      );
      scene.imageProcessingConfiguration.exposure =
        (g.room ? 1.32 : 1.24 + 0.18 * warmth) * dim;
      sun.direction.set(
        Math.cos((g.hour * Math.PI) / 12),
        -0.2 - light,
        g.room ? 0.54 : -0.86,
      );
      scene.clearColor.set(
        0.1 + 0.54 * light,
        0.16 + 0.65 * light,
        0.23 + 0.68 * light,
        1,
      );
      scene.fogMode = Scene.FOGMODE_EXP2;
      scene.fogDensity = g.room
        ? 0
        : g.weather === "霧"
          ? 0.052
          : g.weather === "雨"
            ? 0.029
            : 0.014;
      scene.fogColor.set(
        scene.clearColor.r,
        scene.clearColor.g,
        scene.clearColor.b,
      );

      skybox(light, !!g.room, g.evacuated, dim, g.weather === "雨");
      fx();
      scene.render();
      // WebGPU queues the draw calls until endFrame. Capture after submission
      // and before the browser releases the frame's presentation texture.
      if (g.photoRequest)
        engine.onEndFrameObservable.addOnce(() => {
          const request = g.photoRequest;
          if (request) {
            const ratio = Math.min(
              1,
              360 / Math.max(canvas.width, canvas.height),
            );
            viewfinder.width = Math.round(canvas.width * ratio);
            viewfinder.height = Math.round(canvas.height * ratio);
            const ctx = viewfinder.getContext("2d");
            ctx?.drawImage(canvas, 0, 0, viewfinder.width, viewfinder.height);
            g.savePhoto(
              request,
              ctx ? viewfinder.toDataURL("image/jpeg", 0.82) : "",
            );
          }
        });
      if (
        g.time - last > (g.detail < 0.7 ? 0.16 : 0.1) ||
        g.time < last ||
        (g.end && (!g.falling || g.fatalBite?.progress === 0))
      ) {
        g.metrics.fps = Math.round(engine.getFps());
        g.metrics.frameMs = +engine.getDeltaTime().toFixed(2);
        g.metrics.meshes = scene.getActiveMeshes().length;
        refresh();
        last = g.time;
      }
    });
    return { scene, engine };
  } catch (e) {
    clean();
    throw e;
  }
}
