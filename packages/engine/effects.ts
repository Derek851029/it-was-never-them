import {
  Scene,
  Engine,
  DirectionalLight,
  ShadowGenerator,
  MeshBuilder,
  PBRMaterial,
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
  road: PBRMaterial,
) {
  const engine = scene.getEngine(),
    rng = random(981);
  // With software rasterization the first PCF frames can take seconds.
  // Start at the adaptive floor and allow the usual controller to recover
  // detail on fast machines. Keep the same materials and world simulation.
  const software =
    engine instanceof Engine &&
    /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
      engine.getGlInfo().renderer,
    );
  const shadows = new ShadowGenerator(software ? 512 : 1024, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.setDarkness(0.19);
  shadows.bias = 0.0003;
  shadows.normalBias = 0.018;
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
  const husk = new PBRMaterial("shed coat", scene);
  husk.albedoColor = new Color3(0.095, 0.036, 0.021);
  husk.roughness = 0.47;
  husk.metallic = 0;
  const shards = Array.from({ length: 14 }, () => {
    const m = MeshBuilder.CreatePolyhedron(
      "fragment",
      {
        type: 0,
        sizeX: 0.006 + rng() * 0.012,
        sizeY: 0.006,
        sizeZ: 0.013 + rng() * 0.026,
      },
      scene,
    );
    m.material = husk;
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
  let casting = true,
    priorRoom = -2,
    last = -1,
    flash = -2,
    previous = "",
    scale = software ? 1.85 : 1,
    frames = 0,
    elapsed = 0,
    angle = g.p.yaw;
  let moisture = 0;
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
    moisture +=
      (Number(g.weather === "雨") - moisture) *
      (1 - Math.exp(-dt / (wet ? 1200 : 7200)));
    road.roughness = 1 - 0.77 * moisture;
    road.albedoColor.setAll(1 - 0.37 * moisture);
    // Keep the depth sampler bound while Babylon swaps material variants.
    // Toggling scene.shadowsEnabled while PCF shaders are still live makes
    // WebGL sample a regular colour texture through a sampler2DShadow.
    const useShadows = config.quality >= 0.7 && (scale < 1.2 || !!g.room);
    if (casting !== useShadows) {
      casting = useShadows;
      shadows.setDarkness(casting ? 0.19 : 1);
      last = -100;
      const map = shadows.getShadowMap();
      if (map && !casting) {
        map.renderList = [];
        map.refreshRate = 0;
      }
    }
    if (priorRoom !== g.local) {
      last = -100;
      flash = -2;
      previous = "";
      priorRoom = g.local;
    }
    sun.shadowFrustumSize = g.room ? 16 : 14 + config.quality * 21;
    sun.position.copyFrom(sun.direction).normalize().scaleInPlace(-42);
    sun.position.x += g.room ? 0 : p.x;
    sun.position.z += g.room ? 0 : p.z;
    if (casting && g.tick - last >= (g.room ? 3 : 12)) {
      const map = shadows.getShadowMap();
      if (map) map.refreshRate = config.quality < 1 ? 4 : g.room ? 1 : 2;
      if (map)
        map.renderList = scene.meshes.filter(
          (m) =>
            m.isEnabled() &&
            m.name !== "street" &&
            (!g.room ||
              ![
                "plaster",
                "ceiling",
                "cube",
                "pane",
                "light",
                "ceramic",
                "timber",
                "rug",
              ].includes(m.name)) &&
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
    const event = point ? point.id + "/" + point.goal : "";
    if (flash > g.time) flash = -2;
    if (point && event !== previous) {
      flash = g.time;
      light.position.set(point.x, 0.48 * point.scale, point.z);
      for (const { m, body } of shards) {
        m.setEnabled(true);
        m.position.copyFrom(light.position);
        body.body.setAngularVelocity(
          new Vector3(rng() * 11, rng() * 8, rng() * 14),
        );
        body.body.setLinearVelocity(
          new Vector3(rng() * 1.8 - 0.9, rng() * 1.35, rng() * 1.8 - 0.9),
        );
      }
    }
    previous = event;
    if (g.time - flash > 1) for (const { m } of shards) m.setEnabled(false);
    light.setEnabled(point?.goal === "Hurt" && g.time - flash < 0.26);
    light.intensity = Math.max(0, 1 - (g.time - flash) * 4) * 2.4;
  };
}
