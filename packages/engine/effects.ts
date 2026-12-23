import {
  Scene,
  DirectionalLight,
  ShadowGenerator,
  MeshBuilder,
  StandardMaterial,
  Matrix,
  Color3,
  Vector3,
  PhysicsAggregate,
  PhysicsShapeType,
  PointLight,
} from "./babylon";
import { Game } from "../simulation";
import { random, clamp } from "../shared";
export function effects(
  scene: Scene,
  g: Game,
  sun: DirectionalLight,
  road: StandardMaterial,
) {
  const engine = scene.getEngine(),
    rng = random(981);
  const shadows = new ShadowGenerator(1024, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.setDarkness(0.33);
  sun.shadowMinZ = 0.01;
  sun.shadowMaxZ = 94;
  const drops = MeshBuilder.CreateBox(
    "rain",
    { width: 0.013, height: 0.27, depth: 0.012 },
    scene,
  );
  const rainMat = new StandardMaterial("rain", scene);
  rainMat.emissiveColor = new Color3(0.58, 0.76, 0.86);
  rainMat.alpha = 0.38;
  drops.material = rainMat;
  drops.isPickable = false;
  const rain = new Float32Array(420 * 16);
  for (let i = 0; i < 420; i++)
    Matrix.Translation(
      rng() * 24 - 12,
      rng() * 15,
      rng() * 24 - 12,
    ).copyToArray(rain, i * 16);
  drops.thinInstanceSetBuffer("matrix", rain, 16, false);
  const light = new PointLight("pulse", Vector3.Zero(), scene);
  light.range = 6;
  light.diffuse = new Color3(0.44, 0.86, 1);
  const shards = Array.from({ length: 14 }, () => {
    const m = MeshBuilder.CreateBox("fragment", { size: 0.058 }, scene);
    m.position.set(rng() * 8, 0.14, rng() * 8);
    m.isPickable = false;
    const body = new PhysicsAggregate(
      m,
      PhysicsShapeType.BOX,
      { mass: 0.13, restitution: 0.44 },
      scene,
    );
    body.body.disablePreStep = false;
    m.setEnabled(false);
    return { m, body };
  });
  // Allow high-density phone displays to sharpen after sustained smooth
  // frames. Cap resolution so tablets don't allocate an oversized buffer.
  const detailFloor = () =>
    navigator.maxTouchPoints
      ? Math.max(
          1 / Math.min(1.55, devicePixelRatio),
          Math.min(1, Math.sqrt((innerWidth * innerHeight) / 960000)),
        )
      : 1;
  let last = -1,
    flash = -2,
    scale = 1,
    frames = 0,
    elapsed = 0,
    angle = g.p.yaw;
  return () => {
    const { p, config } = g;
    const dt = Math.min(100, engine.getDeltaTime());
    elapsed += dt;
    frames++;
    if (elapsed >= 650) {
      const fps = (1000 * frames) / elapsed;
      scale = clamp(
        scale + (fps < 25 ? 0.35 : fps < 36 ? 0.16 : fps > 54 ? -0.08 : 0),
        detailFloor(),
        1.85,
      );
      frames = elapsed = 0;
    }
    const res = Math.max(
      detailFloor() / config.quality,
      scale,
      config.quality < 1 ? 1 : 0,
    );
    if (Math.abs(engine.getHardwareScalingLevel() - res) > 0.02)
      engine.setHardwareScalingLevel(res);
    const canvas = engine.getRenderingCanvas()!;
    canvas.style.filter =
      config.blur && Math.abs(angle - p.yaw) > 0.05 ? "blur(1.4px)" : "";
    angle = p.yaw;
    const wet = g.weather === "雨" && !g.room;
    drops.setEnabled(wet);
    if (wet) {
      drops.position.set(p.x, 0, p.z);
      for (let i = 13; i < rain.length; i += 16)
        rain[i] = (rain[i] + 15 - Math.min(dt, 100) * 0.012) % 15;
      drops.thinInstanceBufferUpdated("matrix");
    }
    road.specularColor.setAll(wet ? 0.41 : 0.03);
    scene.shadowsEnabled = !g.room && config.quality >= 0.7 && scale < 1.15;
    sun.shadowFrustumSize = 20 + config.quality * 32;
    sun.position.copyFrom(sun.direction).normalize().scaleInPlace(-42);
    sun.position.x += p.x;
    sun.position.z += p.z;
    if (scene.shadowsEnabled && g.tick - last >= 12) {
      const map = shadows.getShadowMap();
      if (map) map.refreshRate = scale > 1 ? 4 : 2;
      if (map)
        map.renderList = scene.meshes.filter(
          (m) =>
            m.isEnabled() &&
            m.name !== "street" &&
            m.name !== "rain" &&
            m.name !== "shade" &&
            m.name !== "sky dome" &&
            m.name !== "contact" &&
            m.name !== "fragment" &&
            m
              .getBoundingInfo()
              .boundingSphere.centerWorld.subtract(scene.activeCamera!.position)
              .length() <
              config.quality * 29,
        );
      last = g.tick;
    }
    const point = g.near.find((a) => a.goal === "蛻變" || a.goal === "Hurt");
    if (point && flash < g.time - 1) {
      flash = g.time;
      light.position.set(point.x, 1, point.z);
      for (const { m, body } of shards) {
        m.setEnabled(true);
        m.position.copyFrom(light.position);
        body.body.setLinearVelocity(
          new Vector3(rng() * 4 - 2, 2 + rng() * 2, rng() * 4 - 2),
        );
      }
    }
    if (g.time - flash > 1) for (const { m } of shards) m.setEnabled(false);
    light.intensity = Math.max(0, 1 - (g.time - flash) * 2) * 8;
  };
}
