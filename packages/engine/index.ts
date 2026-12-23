import { atmosphere } from "./surfaces";
import {
  AbstractEngine,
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
  MeshBuilder,
  HavokPlugin,
  PhysicsAggregate,
  PhysicsShapeType,
  StandardMaterial,
  Texture,
} from "./babylon";
import "@babylonjs/loaders/glTF";
import Havok from "@babylonjs/havok";
import wasm from "@babylonjs/havok/lib/esm/HavokPhysics.wasm?url";
import { Game } from "../simulation";
import { clamp } from "../shared";
import { effects } from "./effects";
import { audio } from "./sound";
import { city } from "./city";
import { actors } from "./actors";
async function graphics(canvas: HTMLCanvasElement): Promise<AbstractEngine> {
  if (await WebGPUEngine.IsSupportedAsync.catch(() => false)) {
    const engine = new WebGPUEngine(canvas);
    try {
      await engine.initAsync();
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
) {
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
    const road = new StandardMaterial("asphalt", scene),
      tex = new Texture("/road.jpg", scene);
    tex.uScale = tex.vScale = 33.6;
    road.diffuseTexture = tex;
    road.specularColor = Color3.Black();
    floor.material = road;
    floor.receiveShadows = true;
    new PhysicsAggregate(floor, PhysicsShapeType.BOX, { mass: 0 }, scene);
    const skybox = atmosphere(scene);
    const sync = city(scene, g),
      animate = await actors(scene, g);
    if (signal.aborted) {
      clean();
      return;
    }
    signal.addEventListener("abort", clean, { once: true });
    if (import.meta.env.DEV) {
      Object.assign(window, { fog: { g, scene, engine, refresh } });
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
    engine.runRenderLoop(() => {
      sounds();
      if (g.panel || g.end) {
        g.resetInput();
        if (document.pointerLockElement === canvas) document.exitPointerLock();
        return;
      }
      debt += Math.min(0.15, engine.getDeltaTime() / 1000);
      while (debt >= 1 / 60) {
        g.step(1 / 60);
        debt -= 1 / 60;
      }
      camera.position.set(
        p.x,
        p.y +
          (p.low ? 1 : 1.63) +
          (g.config.bob && p.noise ? Math.sin(g.time * 10) * 0.026 : 0),
        p.z,
      );
      camera.rotation.set(p.pitch, p.yaw, 0);
      camera.fov = Math.min(
        2.05,
        (g.config.fov * Math.PI) /
          180 /
          Math.min(1, Math.sqrt(engine.getAspectRatio(camera))),
      );
      lamp.intensity = p.lamp ? 18 : 0;
      sync();
      animate();
      const light =
        clamp(0.53 + 0.56 * Math.sin(((g.hour - 6) * Math.PI) / 12), 0.13, 1) *
        (g.weather === "晴" ? 1 : 0.78);
      sky.intensity = g.room ? 0.84 : 0.32 + light * 0.51;
      sun.intensity = g.room ? 0.45 : light;
      sun.direction.set(
        Math.cos((g.hour * Math.PI) / 12),
        -0.2 - light,
        g.room ? 0.38 : -0.86,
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

      skybox(light, !!g.room);
      fx();
      scene.render();
      if (g.time - last > 0.1 || g.time < last || g.end) {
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
