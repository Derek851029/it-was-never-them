import { finish, worldMaterial } from "./materials";
import {
  Scene,
  StandardMaterial,
  PBRMaterial,
  DynamicTexture,
  Texture,
  MeshBuilder,
  Color3,
} from "./babylon";
import { random } from "../shared";

// Scene-owned materials survive streaming. Only the one-off address plates
// are unique to a particular building.
export function surface(scene: Scene, key: string) {
  const name = "district/" + key;
  const cached = scene.getMaterialByName(name);
  if (cached) return cached;
  if (
    [
      "concrete",
      "timber",
      "tile",
      "ceramic",
      "paving",
      "plaster",
      "rug",
    ].includes(key)
  ) {
    const mat =
      key === "timber"
        ? finish(scene, "wood_floor", 4, 4)
        : key === "rug"
          ? finish(scene, "dirty_carpet", 1, 1)
          : key === "ceramic"
            ? finish(scene, "interior_tiles", 5, 5)
            : key === "tile"
              ? finish(scene, "rectangular_facade_tiles", 4, 4)
              : key === "plaster"
                ? finish(scene, "white_plaster_02", 4, 1.12)
                : finish(
                    scene,
                    "concrete_wall_007",
                    key === "paving" ? 12 : 3,
                    key === "paving" ? 5 : 3,
                    "concrete_wall_007",
                  );
    mat.name = name;
    mat.albedoColor.setAll(
      key === "timber" ? 1.16 : key === "plaster" ? 1 : 1.32,
    );
    return mat;
  }
  if (key === "alloy" || key === "light") {
    const mat = worldMaterial(new PBRMaterial(name, scene));
    mat.metallic = key === "alloy" ? 0.78 : 0;
    mat.roughness = 0.36;
    if (key === "light") mat.emissiveColor.set(2, 1.93, 1.82);
    return mat;
  }
  const mat = worldMaterial(new StandardMaterial(name, scene));
  mat.specularColor = Color3.Black();
  if (
    ![
      "grass",
      "tuft",
      "runoff",
      "canopy",
      "shop",
      "pane",
      "tower",
      "tile",
      "shade",
      "sky",
      "panel",
      "paint",
    ].includes(key)
  )
    return mat;
  const n =
    key === "canopy" || key === "panel" ? 256 : key === "shade" ? 64 : 512;
  const tx = new DynamicTexture(name, { width: n, height: n }, scene, true);
  const c = tx.getContext() as CanvasRenderingContext2D;
  const rng = random(401);
  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string | CanvasGradient,
  ) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function grad(y: number, h: number, ...colors: string[]) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((color, j) =>
      g.addColorStop(j / (colors.length - 1), color),
    );
    return g;
  }
  if (key === "pane" || key === "shop") {
    const shop = key === "shop";
    rect(0, 0, n, n, grad(0, n, "#131e25", "#47535a", "#232b2b", "#1b292d"));
    if (shop) {
      const colors = [
        "#d58944",
        "#edd39a",
        "#8a9c89",
        "#b65436",
        "#608385",
        "#e6ddd0",
      ];
      for (let row = 0; row < 5; row++) {
        const y = 180 + row * 75;
        for (let x = 2; x < 512;) {
          const color = colors[Math.floor(rng() * colors.length)],
            w = 7 + rng() * 14,
            h = 24 + rng() * 34;
          for (let m = 0; m < 4; m++, x += w + 3) {
            rect(x, y - h, w, h, color);
            rect(x, y - h * 0.62, w, h * 0.3, "#f4eddb91");
            rect(x, y - h, 3, h, "#ffffff33");
            rect(x + w - 4, y - h, 4, h, "#0c121a55");
          }
        }
        rect(0, y, 512, 8, "#bdb29e");
        rect(0, y + 8, 512, 10, "#0718218c");
        for (let x = 10; x < 512; x += 78) rect(x, y, 20, 9, "#ffe8a4");
      }
      for (let x = 12; x < 512; x += 250) {
        rect(x, 41, 196, 5, "#fffadc");
        rect(x + 36, 75, 142, 3, "#fffadc");
      }
    } else {
      for (const x of [0, 394])
        for (let j = 0; j < 118; j += 3)
          rect(
            x + j,
            0,
            3,
            n,
            `rgba(238,215,181,${0.26 + 0.125 * Math.sin(j * 0.2)})`,
          );
      for (let j = 0; j < 12; j++) {
        rect(0, 13 * j, n, 10, "#c5c4b99c");
        rect(0, 13 * j + 10, n, 3, "#202c34ad");
      }
      rect(0, 154, n, 6, "#555650");
    }
    // Reflected skyline and mullions in the glazing.
    rect(
      0,
      0,
      n,
      n,
      grad(0, n, "#86b0d5a8", "#b3d1d848", "#52809129", "#09131cc7"),
    );
    for (let j = -1; j < 6; j++) {
      const y = 120 + rng() * 110;
      rect(j * 104, y, 103, 430, "#1326306b");
      for (let k = 0; k < 5; k++)
        for (let l = 0; l < 3; l++)
          rect(j * 104 + l * 30 + 9, y + k * 40 + 10, 19, 21, "#a1ccd128");
    }
    for (const x of [94, 115, 382]) {
      c.save();
      c.transform(1, 0, -0.24, 1, 0, 0);
      rect(x, 0, x === 94 ? 12 : 42, n, "#e1fcff0e");
      c.restore();
    }
    rect(0, 0, n, 75, grad(0, 75, "#080f18b0", "#0b172100"));
    for (const x of [0, 248, 501]) {
      rect(x, 0, 12, n, "#182733");
      rect(x + 9, 0, 4, n, "#abbabb");
    }
    rect(0, 114, n, 9, "#243238");
    rect(0, 123, n, 3, "#a9ac9e");
    mat.specularColor.setAll(0.22);
    mat.specularPower = 48;
    mat.emissiveColor.setAll(shop ? 0.44 : 0.18);
  }
  if (key === "paint") {
    rect(0, 0, n, n, "#eae8de");
    for (let j = 0; j < 7000; j++)
      rect(rng() * n, rng() * n, 1 + rng() * 4, 1 + rng() * 8, "#292c304f");
    for (let j = 0; j < 300; j++)
      rect(rng() * n, rng() * n, 1 + rng() * 8, 3 + rng() * 17, "#48494599");
  }
  if (key === "tower") {
    rect(0, 0, n, n, grad(0, n, "#c3bfae", "#909692", "#6c7778"));
    for (let y = 0; y < n; y += 64) {
      rect(0, y, n, 7, "#4f5858");
      rect(0, y + 7, n, 3, "#e2d4bb");
      for (let x = 12; x < n; x += 84) {
        rect(x, y + 15, 66, 40, "#495159");
        rect(
          x + 3,
          y + 18,
          60,
          34,
          rng() < 0.11 ? "#d8b477" : grad(y + 18, 34, "#31434f", "#77959b"),
        );
        rect(x + 29, y + 16, 3, 37, "#c1bfae");
        if (rng() < 0.3) rect(x + 38, y + 43, 35, 16, "#ced2cd");
      }
    }
  }
  if (key === "panel") {
    rect(0, 0, n, n, "#ce976e");
    for (let j = 0; j < 270; j++) rect(rng() * n, 0, 1, rng() * n, "#54261828");
    for (const y of [20, 122, 167, 212]) {
      rect(14, y, 228, 4, "#653c29");
      rect(14, y + 4, 228, 2, "#ecc092");
    }
    for (const x of [13, 233]) rect(x, 20, 5, 196, "#734c30");
    rect(
      0,
      0,
      n,
      n,
      grad(0, n, "#1b1a1840", "#1b1a1800", "#1b1a1800", "#1b1a1860"),
    );
  }
  if (key === "runoff") {
    for (let i = 0; i < 512; i++)
      rect(
        i,
        0,
        1,
        n,
        grad(
          0,
          n,
          "#584b4010",
          "#765f4632",
          rng() < 0.5 ? "#7c665d85" : "#64513d73",
        ),
      );
    tx.hasAlpha = true;
    mat.useAlphaFromDiffuseTexture = true;
  }
  if (key === "grass") {
    rect(0, 0, n, n, "#687643");
    for (let k = 0; k < 325; k++) {
      const x = rng() * n,
        y = rng() * n;
      c.fillStyle = rng() < 0.5 ? "#bfbd7321" : "#32392924";
      c.beginPath();
      c.arc(x, y, 12 + rng() * 28, 0, Math.PI * 2);
      c.fill();
    }
    for (let k = 0; k < 69000; k++) {
      const x = rng() * n,
        y = rng() * n;
      c.strokeStyle = rng() > 0.47 ? "#baba6975" : "#2635247a";
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 3 * rng() - 1.5, y - 1 - rng() * 3);
      c.stroke();
    }
    tx.wrapU = tx.wrapV = Texture.WRAP_ADDRESSMODE;
    tx.uScale = 2;
    tx.vScale = 3;
  }
  if (key === "tuft") {
    for (let j = 0; j < 35; j++) {
      const x = n * (0.22 + 0.56 * rng()),
        end = x + (rng() - 0.5) * n * 0.46,
        top = n * (0.08 + rng() * 0.64 + 0.21 * Math.abs(x / n - 0.5));
      c.fillStyle = grad(top, n - top, "#fcf8bf", "#afc277", "#778c47");
      c.beginPath();
      c.moveTo(x - 8, n);
      c.quadraticCurveTo(x - 8, top + 81, end, top);
      c.quadraticCurveTo(x + 12, top + 81, x + 9, n);
      c.fill();
    }
    tx.hasAlpha = true;
    mat.backFaceCulling = false;
    mat.twoSidedLighting = true;
    mat.emissiveColor.set(0.32, 0.34, 0.21);
  }
  if (key === "canopy") {
    for (let j = 0; j < 62; j++) {
      const a = rng() * Math.PI * 2,
        r = 92 * Math.sqrt(rng()),
        x = 128 + Math.cos(a) * r,
        y = 128 + Math.sin(a) * r;
      c.strokeStyle = "#53452f";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(128, 156);
      c.lineTo(x, y);
      c.stroke();
      for (let k = 0; k < 38; k++) {
        const l = 23 + (1 - y / 256) * 23 + rng() * 22;
        c.fillStyle = `hsl(${73 + rng() * 37},${22 + rng() * 30}%,${l}%)`;
        c.beginPath();
        c.ellipse(
          x + rng() * 46 - 23,
          y + rng() * 42 - 21,
          3 + rng() * 5,
          2 + rng() * 3,
          rng() * Math.PI,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
    }
    tx.hasAlpha = true;
    mat.backFaceCulling = false;
    mat.twoSidedLighting = true;
    mat.emissiveColor.setAll(0.12);
  }
  if (key === "shade") {
    const fade = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, "#101524c0");
    fade.addColorStop(0.56, "#0c101566");
    fade.addColorStop(1, "#0000");
    rect(0, 0, n, n, fade);
    tx.hasAlpha = true;
    mat.useAlphaFromDiffuseTexture = true;
    mat.backFaceCulling = false;
  }
  if (key === "sky") {
    rect(
      0,
      0,
      n,
      n,
      grad(0, 264, "#306096", "#467cb0", "#679aca", "#8cbfe1", "#f2e7cd"),
    );
    // Layer periodic value noise into wisps that fade into the horizon.
    const pixels = c.getImageData(0, 0, n, n);
    const field = new Float32Array(256 * 256).map(() => rng());
    for (let y = 0; y < 252; y++)
      for (let x = 0; x < n; x++) {
        let noise = 0;
        for (let freq = 8; freq <= 256; freq *= 2) {
          const u = (x * freq) / n,
            v = ((y * freq) / n) * 0.74,
            i = Math.floor(u),
            j = Math.floor(v),
            t = u - i;
          const line = (row: number) =>
            field[row * 256 + i] * (1 - t) +
            field[row * 256 + ((i + 1) % freq)] * t;
          noise +=
            ((1 - v + j) * line(j) + (v - j) * line(j + 1) - 0.5) *
            Math.pow(8 / freq, 0.72);
        }
        const k = (y * n + x) * 4,
          alpha =
            Math.min(0.84, Math.max(0, noise - 0.065) * 2.15) *
            Math.min(1, (252 - y) / 15);
        for (let d = 0; d < 3; d++)
          pixels.data[k + d] += (255 - pixels.data[k + d]) * alpha;
      }
    c.putImageData(pixels, 0, 0);
    mat.backFaceCulling = false;
    mat.disableLighting = true;
    mat.emissiveColor = Color3.White();
  }
  tx.update(key !== "sky");
  if (key === "pane" || key === "shop") {
    mat.dispose();
    const window = worldMaterial(new PBRMaterial(name, scene));
    window.albedoTexture = tx;
    window.metallic = 0.12;
    window.roughness = 0.19;
    window.emissiveTexture = tx;
    window.emissiveColor.setAll(key === "shop" ? 0.44 : 0.18);
    return window;
  }
  mat.diffuseTexture = tx;
  return mat;
}
export function atmosphere(scene: Scene) {
  const dome = MeshBuilder.CreateSphere(
    "sky dome",
    { diameter: 216, segments: 24 },
    scene,
  );
  const mat = surface(scene, "sky") as StandardMaterial;
  dome.infiniteDistance = true;
  dome.applyFog = false;
  dome.isPickable = false;
  dome.material = mat;
  return (
    light: number,
    indoor: boolean,
    shutdown: boolean,
    dim: number,
    rain: boolean,
  ) => {
    for (const key of ["pane", "shop", "light"]) {
      const m = scene.getMaterialByName("district/" + key);
      if (!(m instanceof PBRMaterial)) continue;
      const night = 1 - light;
      if (key === "light") {
        const lamp =
          (indoor ? 1.9 : 0.19 + night * 2.7) * dim * (shutdown ? 0.28 : 1);
        m.emissiveColor.set(lamp, lamp * 0.925, lamp * 0.76);
      } else {
        const lamp =
          (key === "shop" ? 0.43 + 0.66 * night : 0.16 + 0.32 * night) *
          dim *
          (shutdown ? 0.13 : 1);
        m.emissiveColor.set(lamp, lamp * 0.92, lamp * (indoor ? 1.13 : 0.77));
        m.roughness = rain && !indoor ? 0.109 : 0.22;
      }
    }
    dome.setEnabled(!indoor);
    mat.emissiveColor.set(light, light * 0.96 + 0.04, light * 0.87 + 0.13);
  };
}
