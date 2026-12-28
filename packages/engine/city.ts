import { doorAngle } from "./knocks";
import { worldMaterial } from "./materials";
import { homes } from "../content/streets";
import { library, type Library } from "./library";
import { kit } from "./kit";
import { surface } from "./surfaces";
import {
  Scene,
  PBRMaterial,
  MeshBuilder,
  StandardMaterial,
  DynamicTexture,
  Color3,
  Matrix,
  TransformNode,
  Quaternion,
  Vector3,
} from "./babylon";
import { Building, visible, shops } from "../world";
import { Game } from "../simulation";
import { distance, random } from "../shared";
const paint = [
  "#b56345",
  "#327470",
  "#bd803c",
  "#475e70",
  "#a84231",
  "#4f6758",
];
const wall = ["#e3cead", "#ceb996", "#9fa9a1", "#d1a887", "#e5dbc5"];
const ink = "#314446",
  wood = "#9b603c",
  white = "#f9e7be";
function construct(
  scene: Scene,
  assets: Library,
  b?: Building,
  inside = false,
  near = true,
  closed = false,
  level = 0,
  below = false,
  fixtures = 0,
  camp = false,
) {
  const base = new TransformNode("block", scene),
    batch = new Map<string, Matrix[]>();
  const { place, mount } = kit(scene, assets, base);
  const colors = new Map<string, number[]>();
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    shape = "cube",
    angle = 0,
    pitch = 0,
    roll = 0,
  ) {
    const key = shape;
    let list = batch.get(key);
    if (!list) {
      list = [];
      batch.set(key, list);
      colors.set(key, []);
    }
    colors.get(key)!.push(...Color3.FromHexString(c).asArray(), 1);
    list.push(
      Matrix.Compose(
        new Vector3(w, h, d),
        Quaternion.RotationYawPitchRoll(angle, pitch, roll),
        new Vector3(x, y, z),
      ),
    );
  }
  function sign(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: string,
    vertical = false,
  ) {
    const m = MeshBuilder.CreatePlane("sign", { width: w, height: h }, scene);
    m.position.set(x, y, z);
    if (vertical) m.rotation.y = Math.PI / 2;
    m.parent = base;
    const mat = worldMaterial(new StandardMaterial("lettering", scene)),
      tx = new DynamicTexture(
        "text",
        vertical ? { width: 128, height: 512 } : { width: 512, height: 128 },
        scene,
        false,
      );
    if (vertical) {
      const ctx = tx.getContext() as CanvasRenderingContext2D;
      const gradient = ctx.createLinearGradient(0, 0, 128, 0);
      gradient.addColorStop(0, "#17252b");
      gradient.addColorStop(0.14, color);
      gradient.addColorStop(0.85, color);
      gradient.addColorStop(1, "#182428");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 512);
      ctx.font = "bold 83px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff1cf";
      ctx.fillRect(16, 26, 96, 4);
      ctx.fillRect(16, 475, 96, 4);
      Array.from(text).forEach((v, j) =>
        ctx.fillText(v, 64, 84 + ((j + 0.5) * 350) / text.length),
      );
      tx.update();
    } else
      tx.drawText(
        text,
        null,
        91,
        "bold " + Math.min(84, 440 / text.length) + "px sans-serif",
        "#fff5df",
        color,
      );
    mat.diffuseTexture = tx;
    mat.emissiveColor = new Color3(0.36, 0.31, 0.26);
    mat.backFaceCulling = vertical;
    m.material = mat;
    if (vertical) {
      const back = m.clone("sign reverse", base);
      back.rotation.y = -Math.PI / 2;
      back.position.x += 0.215;
    }
    m.onDisposeObservable.addOnce(() => mat.dispose(false, true));
  }
  const rng = random(400 + (b?.id ?? 0) + 103 * (b?.facade ?? 0));
  const style = b?.facade ?? 0;
  function shade(x: number, z: number, w: number, d: number, y = 0.003) {
    box(x, y, z, w, d, 1, "#ffffff", "shade", 0, Math.PI / 2);
  }
  function crown(x: number, y: number, z: number, r: number, count: number) {
    for (let j = 0; j < count; j++) {
      const a = j * 2.4,
        height = (j / count - 0.5) * r;
      box(
        x + Math.sin(a) * r * 0.44,
        y + height,
        z + Math.cos(a) * r * 0.44,
        r * (1.16 + rng() * 0.4),
        r * 1.33,
        1,
        j < count * 0.46 ? "#879684" : "#e6eca9",
        "canopy",
        a,
        rng() - 0.54,
        rng() - 0.5,
      );
    }
  }
  function tree(x: number, z: number) {
    const species = (style + Number(x > 0) + Number(z > 0)) % 3;
    const h = [2.37, 3.43, 2.94][species] + rng() * 0.62;
    box(x, h / 2, z, 0.235, h, 0.213, "#825d42", "bark");
    for (let j = 0; j < 5; j++) {
      const a = j * 1.25;
      box(
        x + 0.35 * Math.sin(a),
        h - 0.18,
        z + 0.35 * Math.cos(a),
        0.092,
        1.54,
        0.094,
        "#63442d",
        "bark",
        a,
        0.54,
      );
    }
    if (species === 0)
      for (const side of [-1, 1])
        crown(x + side * 0.79, h + 0.56, z + side * 0.17, 1.54, 14);
    else if (species === 1)
      for (let j = 0; j < 3; j++)
        crown(x, h + j * 0.94, z, 1.38 - j * 0.31, 11);
    else crown(x, h + 0.69, z, 1.8 + rng() * 0.52, 21);
    shade(x, z, 3.9, 3.5, b?.out ? 0.001 : 0.005);
  }
  if (!b) {
    for (let j = -44; j <= 44; j += 4) {
      for (const z of [-21, 0, 21])
        box(j, 0.011, z, 2, 0.015, 0.105, "#e9c775", "paint");
      box(0, 0.013, j, 0.13, 0.015, 2, white, "paint");
    }
    for (const s of [-1, 1])
      for (let i = -4; i <= 4; i++)
        box(i, 0.014, s * 4, 0.55, 0.01, 2, white, "paint");
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        for (let j = 0; j < 2; j++) {
          const x = 25 * s,
            z = t * (11 + j * 20);
          box(x, 0.033, z, 40, 0.06, 15, "#a4a4a1", "paving");
          for (const side of [-1, 1]) {
            const edge = z + 7.5 * side;
            box(
              x,
              0.016,
              edge + side * 0.17,
              40,
              0.03,
              0.33,
              "#575b57",
              "paving",
            );
            for (let k = -18; k < 20; k += 8) {
              box(
                x + k,
                0.033,
                edge + side * 0.17,
                0.69,
                0.009,
                0.3,
                "#282e31",
              );
              for (let i = 0; i < 9; i++)
                box(
                  x + k - 0.32 + i * 0.08,
                  0.041,
                  edge + side * 0.17,
                  0.027,
                  0.01,
                  0.3,
                  "#686d69",
                );
            }
          }
          box(x, 0.01, z - 8.14 * t, 39.7, 0.012, 0.075, "#e9ddd0", "paint");
          box(x, 0.072, z - 7.42 * t, 40, 0.04, 0.12, "#c45135");
          for (let j = 0; j < 3; j++)
            box(x, 6 + j * 0.21, z - (7 + j * 0.28) * t, 40, 0.032, 0.032, ink);
          for (let i = -79; i < 80; i++)
            box(
              x + i * 0.25,
              0.086,
              z - 7.12 * t,
              0.011,
              0.012,
              0.141,
              "#99714d",
            );
          for (let j = -19; j <= 19; j++)
            box(x + j, 0.069, z - 6.25 * t, 0.018, 0.006, 2.5, "#777976");
          box(x, 0.074, z - 7.12 * t, 40, 0.01, 0.14, "#dfb570");
          for (let k = 0; k < 8; k++)
            box(x - 19 + k * 5, 0.014, z + 7.68 * t, 3, 0.014, 0.096, white);
        }
    for (const x of [-31, -9, 11, 35])
      for (const z of [-20, 1.28, 20]) {
        box(x, 0.013, z, 0.76, 0.021, 0.76, "#373939", "pole");
        box(x, 0.025, z, 0.69, 0.012, 0.69, "#686862", "pole");
        for (let j = -3; j <= 3; j++)
          box(
            x + j * 0.074,
            0.035,
            z,
            0.02,
            0.01,
            0.59 - 0.022 * j * j,
            "#323431",
          );
      }
    for (let j = -6; j <= 6; j++)
      for (const s of [-1, 1]) {
        const h = 9 + rng() * 18,
          w = 8 + rng() * 3;
        const color = ["#b8b9b3", "#d4c6b3", "#a2b0b6"][Math.abs(j) % 3];
        for (const axis of [0, 1]) {
          const x = axis ? s * (55 + rng() * 4) : j * 11,
            z = axis ? j * 11 : s * (54 + rng() * 4);
          box(x, h / 2, z, w, h, w, color, "tower");
          box(x, h + 0.16, z, w + 0.28, 0.32, w + 0.28, ink);
          box(x, h + 1.2, z, 4, 2.4, 5, "#9eaaa5");
          if (j % 2 === 0)
            for (let y = 4; y < h - 1; y += 4.2)
              box(x, y, z, w + 0.55, 0.21, w + 0.55, "#b8c1c1");
          else
            box(x + w * 0.39, h * 0.5, z, w * 0.26, h + 2, w + 0.79, "#778385");
          box(x + 2, h + 2, z + 1, 1.8, 3.9, 1.8, "#9ea19d", "pole");
          box(
            x * 1.32,
            14,
            z * 1.32,
            13,
            22 + rng() * 20,
            14,
            "#9ba5ac",
            "tower",
          );
        }
      }
  } else if (inside) {
    if (b.house) {
      sign(homes[b.plan], 0, 2.19, 5.64, 1.8, 0.46, paint[b.plan]);
      box(0, 1.27, 5.73, 1.37, 0.82, 0.1, wood);
      for (let j = -2; j <= 2; j++) {
        const x = j * 0.23;
        if (!b.plan) {
          box(x, 1.25, 5.6, 0.18, 0.49, 0.08, paint[j + 2]);
          box(x, 1.48, 5.55, 0.2, 0.05, 0.11, white);
        } else if (b.plan === 1) {
          box(x, 1.53, 5.6, 0.18, 0.17, 0.04, white);
          box(x, 1.28, 5.57, 0.04, 0.41, 0.03, ink);
          box(x, 1.09, 5.53, 0.13, 0.12, 0.07, "#dcb667", "leaf");
        } else if (b.plan === 2) {
          box(x, 1.24, 5.62, 0.2, 0.32, 0.04, white);
          box(x, 1.26, 5.57, 0.16, 0.21, 0.03, ink);
          box(x, 1.47, 5.57, 0.035, 0.12, 0.06, "#ad6949");
        } else box(x, 1.25, 5.61, 0.17, 0.48, 0.06, j === 1 ? ink : white);
      }
    }
    const industrial = ["倉庫", "工廠", "廢屋"].includes(b.kind);
    if (below) {
      box(0, 1.58, 5.75, 11.9, 3.15, 0.14, "#203938", "alloy");
      sign("B2　潮 汐　／　零 號 機", 0, 2.28, 5.61, 4.6, 0.66, "#5ac7b7");
      for (let i = -5; i <= 5; i++) {
        box(
          i * 0.85,
          3,
          -0.2,
          0.16,
          0.21,
          11.6,
          i % 2 ? "#458980" : "#884531",
          "alloy",
        );
        box(i * 0.75, 1.2, 5.54, 0.6, 0.7, 0.2, "#112526");
        box(
          i * 0.75,
          1.25,
          5.4,
          0.45,
          0.07 + ((i * i) % 4) * 0.1,
          0.08,
          "#54e0c1",
        );
      }
      for (const x of [-1, 1])
        for (let i = 0; i < 6; i++)
          box(x * 5.55, 1.5, i * 1.85 - 5, 0.32, 3, 0.36, "#2a8181", "alloy");
    } else if (b.kind === "廢屋")
      sign("排 水 井　↓　封 閉", 0, 1.67, 5.64, 3.3, 0.62, "#e0b466");
    if (industrial) {
      for (const side of [-1, 1]) {
        box(side * 1.74, 0.068, 0, 0.089, 0.013, 11.7, "#d3a03a");
        for (let i = 0; i < 12; i++)
          box(
            side * 1.51,
            0.068,
            i - 5.5,
            0.41,
            0.012,
            0.103,
            "#d3a03a",
            "cube",
            side * 0.64,
          );
        for (let i = 0; i < 4; i++) {
          const z = -4.3 + 2.8 * i;
          box(side * 5.75, 1.68, z, 0.28, 3.3, 0.21, "#6c786f", "alloy");
          for (let j = 0; j < 4; j++)
            box(side * 5.74, 0.25 + j * 0.24, z, 0.32, 0.12, 0.255, "#efa830");
          box(side * 2.9, 3.11, z, 5.77, 0.23, 0.21, "#654a38");
        }
        for (let j = 0; j < 3; j++) {
          const x = side * (4.45 + j * 0.25);
          box(x, 2.91, 0, 0.128, 0.135, 11.8, paint[j]);
          for (let i = 0; i < 5; i++)
            box(x, 2.91, i * 2.42 - 4.84, 0.158, 0.16, 0.097, ink);
        }
        sign(
          side < 0 ? "高壓危險" : "非職員禁入",
          side * 3.44,
          1.98,
          5.77,
          1.66,
          0.49,
          "#944933",
        );
      }
    }
    box(
      0,
      0.03,
      0,
      12,
      0.05,
      12,
      b.store ? "#e7dac3" : "#f0dece",
      industrial ? "concrete" : b.store ? "ceramic" : "timber",
    );

    for (const s of [-1, 1]) {
      box(s * 6, 1.65, 0, 0.16, 3.3, 12, "#f0ece5", "plaster");
      box(0, 1.65, s * 6, 12, 3.3, 0.16, "#f4f0e8", "plaster");
      box(0, 1.7, s * 5.88, 3.7, 1.72, 0.06, "#f6f5ec", "pane");
      box(0, 1.7, s * 5.83, 0.12, 1.72, 0.07, white);
    }
    box(0, 3.36, 0, 12, 0.15, 12, "#f9f7f3", "ceiling");
    for (const x of b.store ? [-3.8, 0, 3.8] : [-3, 2.8])
      for (const z of b.store ? [-3, 0, 3] : [-2.5, 2.5]) {
        box(x, 3.24, z, 1.93, 0.06, 0.37, ink);
        for (const t of [-0.09, 0.09])
          box(x, 3.19, z + t, 1.87, 0.055, 0.094, "#fff9e3", "light");
      }
    for (const side of [-1, 1]) {
      for (const z of [-5.87, 5.87]) {
        for (const y of [0.82, 2.59]) box(0, y, z, 3.86, 0.07, 0.15, ink);
        box(side * 1.86, 1.7, z, 0.065, 1.8, 0.15, ink);
      }
      for (const z of [-4, 0, 4]) {
        box(side * 5.89, 1.88, z, 0.07, 1.62, 2.94, "#f8efe3", "pane");
        for (const y of [1.04, 2.72])
          box(side * 5.86, y, z, 0.12, 0.07, 3.13, ink);
        for (const t of [-1.5, 0, 1.5])
          box(side * 5.83, 1.88, z + t, 0.065, 1.68, 0.063, ink);
      }
    }
    if (b.kind === "住所" || b.house) {
      // Separate the leaf from the frozen architecture, pivot at the hinge.
      for (const x of [-0.85, 0.85]) box(x, 1.25, -5.75, 0.1, 2.5, 0.24, ink);
      box(0, 2.48, -5.75, 1.8, 0.09, 0.24, ink);
      box(0.8, 1.22, 0, 1.6, 2.46, 0.2, wood, "front door");
      for (const y of [0.62, 1.8]) {
        box(0.8, y, 0.104, 1.28, 0.93, 0.026, "#653b28", "front door");
        box(0.8, y, 0.121, 1.19, 0.84, 0.024, "#81513a", "front door");
      }
      box(1.43, 1.1, 0.151, 0.12, 0.34, 0.06, ink, "front door");
      box(1.35, 1.16, 0.21, 0.26, 0.053, 0.074, white, "front door");
      box(0.8, 1.65, 0.14, 0.051, 0.051, 0.02, ink, "front door");
    } else {
      box(0, 1.22, -5.78, 1.6, 2.46, 0.2, wood);
      box(0.54, 1, -5.61, 0.12, 0.12, 0.13, white);
    }
    sign(b.store ? b.kind : b.name, 0, 2.75, 5.75, 3, 0.7, ink);
    if (b.store)
      for (const side of [-1, 1]) {
        sign(
          b.kind === "寵物店"
            ? side < 0
              ? "新客試吃"
              : "每月洗護"
            : side < 0
              ? "新鮮直送"
              : "本週特價",
          side * 3.86,
          1.96,
          5.8,
          2.51,
          0.82,
          side < 0 ? "#964632" : "#266762",
        );
      }
    b.objects.forEach(({ x, z, w, d }, i) => {
      if (b.store) {
        sign(
          b.kind === "寵物店"
            ? ["犬用食品", "外出用品", "貓用食品", "玩具"][i]
            : b.kind === "五金行"
              ? ["維修", "電池", "鋁材", "照明"][i]
              : ["生鮮", "乾糧", "飲料", "日用品"][i],
          x,
          2.22,
          z - 1.5,
          1.63,
          0.4,
          paint[i],
        );
        box(x, 2.22, z - 1.44, 1.24, 0.44, 0.08, ink);
        for (const t of [-0.46, 0.46])
          box(x + t, 2.08, z - 1.44, 0.033, 0.51, 0.033, ink);
        shade(x, z, w * 1.8, d * 1.37, 0.066);
        const pet = b.kind === "寵物店";
        if (b.kind === "五金行") {
          for (const s of [-1, 1]) {
            box(x + s * 0.53, 1, z, 0.07, 1.92, d, ink);
            for (let j = 0; j < 9; j++)
              for (let k = 0; k < 4; k++) {
                const X = x + s * 0.576,
                  Z = z - 1.28 + j * 0.31,
                  Y = 0.32 + 0.44 * k;
                box(X, Y, Z, 0.054, 0.337, 0.216, paint[(j + k) % 6]);
                box(
                  X + s * 0.034,
                  Y - 0.046,
                  Z,
                  0.055,
                  0.142,
                  0.082,
                  "#d9ddd4",
                  "alloy",
                );
                box(X + s * 0.033, Y + 0.1, Z, 0.037, 0.045, 0.18, white);
              }
          }
          return;
        }
        if (!pet && (i === 0 || i === 2)) {
          // Slanted produce trays and double-sided chilled drinks.
          const chilled = i === 2;
          box(x, 0.148, z, w, 0.182, d, ink);
          box(x, 1, z, 0.075, 1.74, d, "#cbc8bc");
          for (const t of [-1, 1])
            box(x, 1, z + t * 1.465, w, 1.89, 0.07, chilled ? ink : wood);
          box(x, 1.938, z, w, 0.105, d, ink);
          for (const side of [-1, 1]) {
            box(x + side * 0.48, 1.862, z, 0.072, 0.044, 2.8, white, "light");
            for (let j = 0; j < (chilled ? 5 : 4); j++) {
              const y = 0.26 + j * (chilled ? 0.32 : 0.392);
              box(
                x + side * 0.31,
                y,
                z,
                0.56,
                0.041,
                2.88,
                chilled ? "#d8dfd7" : "#946642",
                "cube",
                0,
                0,
                chilled ? 0 : -side * 0.19,
              );
              box(
                x + side * 0.574,
                y - (chilled ? 0 : 0.023),
                z,
                0.045,
                chilled ? 0.068 : 0.119,
                2.91,
                chilled ? ink : wood,
              );
              for (let t = 0; t < 16; t++) {
                const pos = z - 1.33 + t * 0.176;
                const c = (
                  chilled
                    ? ["#875626", "#87b69f", "#eee3c8", "#557d66", "#c1d7e4"]
                    : ["#eeb047", "#a7bc5f", "#cd4627", "#79964c"]
                )[(j + Math.floor(t / 8)) % (chilled ? 5 : 4)];
                if (chilled) {
                  const X = x + side * 0.46;
                  box(X, y + 0.12, pos, 0.124, 0.19, 0.124, c, "pole");
                  box(X, y + 0.223, pos, 0.067, 0.035, 0.067, c, "pole");
                  box(X, y + 0.25, pos, 0.069, 0.028, 0.069, paint[j], "pole");
                  box(X, y + 0.109, pos, 0.128, 0.071, 0.128, white, "pole");
                } else {
                  for (let m = 0; m < 3; m++)
                    box(
                      x + side * (0.49 - m * 0.157),
                      y + 0.067 + m * 0.031,
                      pos,
                      0.155,
                      0.138 + rng() * 0.052,
                      0.155,
                      c,
                      "leaf",
                      rng(),
                      rng() * 0.44,
                    );
                }
              }
              for (let t = -1; t <= 1; t++)
                box(
                  x + side * 0.6,
                  y,
                  z + t * 0.92,
                  0.014,
                  0.055,
                  0.148,
                  "#ffedb4",
                );
            }
          }
        } else if (!pet) {
          for (const side of [-1, 1])
            place(
              "market",
              x + side * 0.29,
              0.058,
              z,
              2.97,
              1.94,
              0.58,
              (side * Math.PI) / 2,
            );
          // Shelf assets are narrower than the bay after uniform fitting.
          for (const t of [-1, 1]) {
            box(x, 0.99, z + t * 1.263, 1.18, 1.87, 0.43, paint[i]);
            for (let k = 0; k < 6; k++) {
              box(x, 0.23 + 0.297 * k, z + t * 1.487, 1.12, 0.053, 0.03, white);
              for (let u = -2; u <= 2; u++)
                box(
                  x + u * 0.202,
                  0.37 + 0.297 * k,
                  z + t * 1.475,
                  0.17,
                  0.214,
                  0.047,
                  paint[(k + u + 6) % 6],
                );
            }
          }
        } else if (i === 3) {
          for (let j = -1; j <= 1; j++)
            place(
              "treehouse",
              x,
              0.06,
              z + j * 0.93,
              0.9,
              1.77 - j * 0.19,
              0.86,
              j * 0.27,
            );
        } else {
          box(x, 1, z, 0.09, 1.9, d, ink);
          for (let j = 0; j < 4; j++) {
            const y = 0.15 + j * 0.46;
            box(x, y, z, w, 0.055, d, "#d9d5be");
            for (const side of [-1, 1]) {
              box(x + side * 0.57, y, z, 0.05, 0.082, d, "#a05334");
              for (let t = 0; t < 10; t++) {
                const q = z - 1.34 + t * 0.297;
                if (i === 1 && j >= 2) {
                  box(
                    x + side * 0.32,
                    y + 0.135,
                    q,
                    0.187,
                    0.19,
                    0.19,
                    paint[(t + j) % 6],
                    "leaf",
                  );
                } else if (i === 1 && j < 2)
                  place("bowl", x + side * 0.34, y + 0.03, q, 0.27, 0.16, 0.28);
                else
                  place(
                    "kibble:" + ((j + i + Math.floor(t / 5)) % 4),
                    x + side * 0.34,
                    y + 0.03,
                    q,
                    0.264,
                    0.345 + 0.048 * (j % 2),
                    0.31,
                    (side * Math.PI) / 2,
                  );
              }
            }
          }
        }
      } else if (["倉庫", "工廠", "廢屋"].includes(b.kind)) {
        for (let j = 0; j < 3; j++) {
          box(x, 0.55 + j, z, w, 0.96, d, j === 1 ? wood : ink);
          box(x, 0.65 + j, z - d / 2, 0.35, 0.15, 0.03, white);
          for (const t of [-0.4, 0.4])
            box(x + w * t, 0.55 + j, z, 0.064, 0.977, d + 0.028, "#545d57");
          for (let k = -2; k <= 2; k++)
            box(
              x + w * k * 0.205,
              0.11 + j,
              z,
              0.08,
              0.09,
              d + 0.036,
              "#bd935e",
            );
        }
      } else {
        const dir = Math.sign(x);
        shade(x, z, w + 1, d + 1, 0.066);
        if (i === 0) {
          box(x, 1.61, z, w, 3.12, d, "#eee5d8", "plaster");
          for (const side of [-1, 1])
            box(x + side * 0.1, 0.115, z, 0.06, 0.105, d, wood);
        }
        if (i === 1) {
          place("sofa", x, 0.057, z - 0.19, 2.84, 0.96, 1.21, Math.PI);
          place("shelves", x, 0.057, z + 0.548, 0.515, 2.14, 2.67, Math.PI / 2);
        }
        if (i === 2) place("bed", x, 0.058, z, w, 1.13, 2.46, Math.PI);
        if (i === 4) {
          // Tin tea caddies, handles and a tiled backsplash.
          for (let c = -2; c <= 2; c++) {
            box(
              x + c * 0.766,
              1.425,
              z + 0.46,
              0.752,
              0.748,
              0.033,
              "#8dafa8",
              "tile",
            );
            if (!c || Math.abs(c) === 1) continue;
            for (let k = 0; k <= 2; k++) {
              const cx = x + c * 0.766 + k * 0.185 - 0.19;
              box(
                cx,
                1.134,
                z - 0.16,
                0.158,
                0.226,
                0.158,
                paint[(k + b.id) % 6],
                "pole",
              );
              box(cx, 1.26, z - 0.16, 0.167, 0.035, 0.167, ink, "pole");
            }
          }
          const cabinet = ["#ab8050", "#667e74", "#906557", "#53697d"][b.plan];
          box(x, 0.49, z, w, 0.873, 0.81, cabinet);
          box(x, 0.965, z, w + 0.038, 0.092, 0.89, "#d1cdc2", "ceramic");
          for (let k = -2; k <= 2; k++) {
            const cx = x + k * 0.766;
            box(cx, 0.51, z - 0.417, 0.746, 0.773, 0.04, cabinet);
            box(cx, 0.825, z - 0.451, 0.29, 0.026, 0.043, ink, "alloy");
            if (k !== 0) {
              box(cx, 2.23, z + 0.16, 0.756, 0.899, 0.48, cabinet);
              box(cx, 1.88, z - 0.103, 0.33, 0.026, 0.052, ink, "alloy");
            }
          }
          box(x, 1.938, z + 0.076, 0.802, 0.122, 0.65, ink);
          box(x, 2.34, z + 0.2, 0.47, 0.76, 0.386, "#626566", "alloy");
          box(x, 1.024, z, 0.82, 0.048, 0.608, ink);
          for (const t of [-1, 1])
            box(
              x + t * 0.218,
              1.052,
              z,
              0.297,
              0.026,
              0.297,
              "#14191c",
              "pole",
            );
          box(
            x + dir * 1.13,
            1.012,
            z,
            0.716,
            0.033,
            0.595,
            "#70787b",
            "alloy",
          );
          box(x + dir * 1.13, 1.03, z, 0.641, 0.014, 0.509, ink);
          box(
            x + dir * 1.13,
            1.204,
            z + 0.295,
            0.043,
            0.36,
            0.043,
            white,
            "pole",
          );
          box(x + dir * 1.13, 1.37, z + 0.157, 0.042, 0.044, 0.31, white);
          for (let k = 0; k < 4; k++) {
            const cx = x - dir * (1.12 + k * 0.156);
            box(cx, 1.14, z, 0.132, 0.25, 0.132, paint[k], "pole");
            box(cx, 1.27, z, 0.132, 0.029, 0.132, ink, "pole");
          }
        }
        if (i === 3) {
          place(
            "desk",
            x + dir * 0.3,
            0.058,
            z,
            1.92,
            1.13,
            0.73,
            (-dir * Math.PI) / 2,
          );
          place(
            "chair",
            x - dir * 0.38,
            0.058,
            z,
            0.69,
            0.92,
            0.6,
            (dir * Math.PI) / 2,
          );
        }
      }
    });
    if (!b.store) {
      if (b.house || b.kind === "住所") {
        for (const side of [-1, 1])
          for (const z of [-4, 0, 4]) {
            box(side * 5.832, 2.823, z, 0.059, 0.058, 3.58, ink);
            for (const edge of [-1, 1])
              for (let k = 0; k < 7; k++)
                box(
                  side * (5.822 - 0.046 * (k % 2)),
                  1.819,
                  z + edge * (1.58 - 0.076 * k),
                  0.077,
                  1.91,
                  0.092,
                  ["#ceb799", "#adbbb8", "#b08670", "#98a5b8"][b.plan],
                  "cube",
                  k % 2 ? 0.36 : -0.36,
                );
          }
        const divider = b.objects[0];
        for (const side of [-1, 1]) {
          box(
            divider.x + side * 0.13,
            1.65,
            divider.z,
            0.061,
            0.86,
            1.22,
            wood,
          );
          box(
            divider.x + side * 0.17,
            1.65,
            divider.z,
            0.027,
            0.783,
            1.14,
            "#d3c3a8",
          );
          for (let k = -3; k <= 3; k++)
            box(
              divider.x + side * 0.188,
              1.52,
              divider.z + k * 0.141,
              0.023,
              0.31 + rng() * 0.31,
              0.125,
              paint[(k + 4) % 6],
            );
        }
        place("bowl", -1, 0.09, -1, 0.36, 0.124, 0.36);
        place(
          "plant",
          b.objects[2].x,
          0.06,
          b.objects[2].z + 1.338,
          0.63,
          1.25,
          0.42,
        );

        box(
          0,
          0.072,
          -1,
          3.52,
          0.02,
          3.62,
          ["#d9c6b6", "#92a5a1", "#bda892"][b.id % 3],
          "rug",
        );
        for (const x of [-2.28, 2.28]) {
          box(x, 1.72, 5.74, 0.93, 2.41, 0.17, white);
          for (let j = 0; j < 6; j++)
            box(x - 0.38 + j * 0.15, 1.72, 5.64, 0.04, 2.41, 0.055, "#d6c2a0");
        }
        for (const s of [-1, 1]) box(s * 5.84, 0.21, 0, 0.14, 0.29, 12, wood);
        if (b.kind === "住所" && level) {
          if (fixtures & 1) {
            box(3.65, 1.1, 5.5, 2.55, 0.14, 0.78, wood);
            for (let j = 0; j < 9; j++)
              box(2.77 + j * 0.17, 1.59, 5.62, 0.09, 0.44, 0.17, ink, "alloy");
          }
          if (fixtures & 2)
            for (const x of [-1, 1]) {
              box(x, 0.105, 3, 1.32, 0.14, 1, "#597c75");
              box(x, 0.18, 3.43, 1.3, 0.16, 0.19, "#9fb79a");
            }
          if (fixtures & 4) {
            box(-1, 1.36, 5.56, 0.84, 0.74, 0.21, white);
            for (const side of [-1, 1])
              box(
                -1,
                1.36,
                5.4,
                side > 0 ? 0.52 : 0.14,
                side < 0 ? 0.52 : 0.14,
                0.11,
                "#b04631",
              );
          }
          if (fixtures & 8)
            for (const x of [-1, 1])
              box(x * 1.4, 1.52, -5.7, 0.19, 3, 0.27, ink, "alloy");
          if (fixtures & 16)
            for (const x of [-1, 1])
              box(x * 1.84, 2.93, 0.6, 0.39, 0.24, 3.6, white);
          if (fixtures & 32) {
            box(1.14, 1.3, 5.55, 0.74, 0.54, 0.36, ink);
            box(1.29, 1.88, 5.51, 0.05, 0.91, 0.09, white);
            box(1.17, 1.3, 5.35, 0.37, 0.05, 0.1, "#ffa833");
          }
          if (fixtures & 64)
            for (let i = 0; i < 7; i++)
              box(i * 0.24 - 0.72, 2.88, -4, 0.13, 0.19, 0.12, "#439d9a");
          sign("安 置 站　0" + level, 0, 2.02, 5.7, 2.8, 0.61, paint[1]);
          box(0, 0.11, 0.84, 2, 0.13, 1.2, "#628a77");
          box(0, 0.24, 1.4, 2, 0.24, 0.17, "#618172");
        }
      }
      if (b.kind === "倉庫") {
        box(0, 1.25, 5.46, 2.1, 2.45, 0.66, ink);
        for (let i = 0; i < 12; i++) {
          box(0, 0.22 + i * 0.18, 5.1, 1.92, 0.12, 0.07, "#172528");
          box(-0.8, 0.22 + i * 0.18, 5.04, 0.08, 0.08, 0.08, paint[i % 2]);
        }
        sign("聲 紋 試 驗 室", 0, 2.78, 5.01, 3, 0.65, paint[4]);
      }
    }
  } else {
    base.position.set(b.x, 0.07, b.z);
    base.rotation.y = b.dir === 1 ? 0 : Math.PI;
    const c = b.store
        ? ["#a94430", "#14736e", "#a46c29", "#2d6578"][shops.indexOf(b.kind)]
        : paint[b.id % 6],
      w = b.w;
    if (b.out) {
      if (b.kind === "公園") {
        box(0, -0.026, 0, 9, 0.04, 12, "#d4d4bc", "grass");
        for (let j = 0; j < 9; j++)
          box(
            rng() * 0.12 - 0.06,
            0.001,
            j * 1.28 - 5.05,
            1.32 + rng() * 0.11,
            0.012,
            1.18,
            "#beb8a8",
            "paving",
            rng() * 0.09 - 0.045,
          );
        // Separate this scatter stream from the crowns and pavement.
        const scatter = random(12371 + style * 39 + b.id);
        for (let k = 0; k < 310; k++) {
          const x = (k % 2 ? -1 : 1) * (0.89 + scatter() * 3.49),
            z = (scatter() - 0.5) * 11.8;
          const h = 0.072 + (Math.abs(x) > 3.2 ? 0.162 : 0.078) * scatter();
          box(
            x,
            h * 0.43 - 0.006,
            z,
            h * 2.12,
            h,
            1,
            scatter() < 0.4 ? "#cad18e" : "#c4cfa3",
            "tuft",
            scatter() * Math.PI,
          );
        }
        for (const x of [-3, 3]) {
          tree(x, 2);
          tree(x, -3);
          for (let k = 0; k < 24; k++) {
            const angle = (k * Math.PI) / 12;
            const px = x + Math.cos(angle) * 0.61,
              pz = 2 + Math.sin(angle) * 0.61;
            box(px, 0.086, pz, 0.183, 0.168, 0.119, "#af8b70", "cube", -angle);
            box(
              px,
              0.275,
              pz,
              0.14,
              0.124,
              0.119,
              k % 3 ? "#eebc69" : "#dc6d6c",
              "leaf",
              angle,
            );
          }
          sign(
            closed ? "尋犬　請聯絡里辦" : "遛狗請繫牽繩",
            x,
            1.42,
            -3.18,
            1.25,
            0.36,
            "#30534a",
          );
          for (const side of [-1, 1])
            box(x + side * 0.776, 0.22, 0, 0.1, 0.377, 0.487, ink);
          for (let k = -2; k <= 2; k++)
            box(x, 0.428, k * 0.113, 2, 0.098, 0.102, wood);
          for (let k = 0; k < 3; k++)
            box(x, 0.59 + k * 0.13, 0.254, 2, 0.112, 0.061, wood);
          for (let k = 0; k < 46; k++) {
            const z = (k % 2 === 0 ? -3 : 2) + rng() * 1.49 - 0.7;
            const dx = x + (rng() - 0.5) * 2.38;
            crown(dx, 0.141, z, 0.178 + rng() * 0.24, 3);
          }
        }
      } else {
        if (camp) {
          sign("海 棠　避 難 站", 0, 2.3, -1.34, 3.47, 0.56, "#28665f");
          for (const x of [-3, 0, 3]) {
            box(x, 2.76, 1, 2.95, 0.16, 4.7, x === 0 ? "#bc7a45" : "#48665e");
            for (const side of [-1, 1])
              for (const z of [-0.74, 2.75])
                box(x + side * 0.76, 1.37, z, 0.07, 2.7, 0.07, ink, "alloy");
            for (let j = -2; j <= 2; j++)
              box(x + j * 0.52, 2.61, -1.26, 0.31, 0.22, 0.08, white);
          }
        }
        for (const x of [-3, 0, 3]) {
          if (camp && x) {
            box(x, 0.37, 1, 1.86, 0.73, 4, x < 0 ? "#826953" : "#557669");
            box(x, 0.78, 1, 1.9, 0.12, 4, white);
            if (x < 0) {
              for (let j = 0; j < 5; j++)
                box(
                  x,
                  0.93,
                  j * 0.69 - 0.35,
                  1.69,
                  0.21,
                  0.54,
                  ["#8f5c43", "#657989"][j % 2],
                );
              box(x, 1.35, 2.66, 1.69, 1, 0.25, "#516257");
              sign("臨 時 床 位", x, 1.46, 2.51, 1.47, 0.39, paint[1]);
            } else {
              for (let j = 0; j < 3; j++)
                for (const s of [-1, 1]) {
                  box(
                    x + s * 0.42,
                    1.19,
                    j * 0.98,
                    0.76,
                    0.69,
                    0.9,
                    j === 1 ? white : "#ae825d",
                  );
                  box(x + s * 0.42, 1.53, j * 0.98, 0.14, 0.03, 0.93, wood);
                }
              for (const v of [-1, 1])
                box(
                  x - 0.42,
                  1.2,
                  -0.47,
                  v < 0 ? 0.11 : 0.45,
                  v < 0 ? 0.45 : 0.11,
                  0.05,
                  "#aa3c33",
                );
              sign("飲 水　藥 品", x, 2.05, 1.58, 1.76, 0.38, paint[0]);
            }
          } else place("sedan", x, 0, 1, 1.86, 1.47, 4, x === 0 ? Math.PI : 0);
          shade(x, 1, 2.8, 5, 0.015);
        }
      }
    } else {
      box(
        0,
        b.h / 2,
        0,
        w,
        b.h,
        12,
        wall[style % 5],
        near && style % 2 === 0 ? "tile" : "concrete",
      );
      box(0, b.h, 0, w + 0.26, 0.36, 12.2, ink);
      if (style % 2 === 0)
        box(1, b.h + 0.95, 1, 1.7, 1.9, 1.7, "#899596", "pole");
      if (style === 1 || style === 4) {
        box(
          -w * 0.186,
          b.h + 1.28,
          -1.16,
          w * 0.587,
          2.49,
          6.17,
          "#9a9488",
          "concrete",
        );
        box(
          -w * 0.186,
          b.h + 2.55,
          -1.16,
          w * 0.67,
          0.171,
          6.61,
          style === 1 ? "#546967" : "#814838",
          "cube",
          0,
          -0.058,
        );
      } else if (style === 3 || style === 5) {
        for (const t of [-1, 1])
          box(0, b.h + 0.547, t * 5.86, w, 1.047, 0.218, "#c0b69e");
        for (let j = 0; j < 3; j++)
          box(
            -2 + j * 1.55,
            b.h + 0.66,
            -2,
            1.43,
            0.09,
            3.11,
            "#364958",
            "cube",
            0,
            -0.25,
          );
      }
      if (style === 2 || style === 5)
        for (const t of [-1, 1])
          box(
            t * (w * 0.5 - 0.196),
            b.h * 0.5,
            -6.165,
            0.329,
            b.h + 0.79,
            0.437,
            style === 2 ? ink : "#b5907a",
          );
      const bays =
        style === 1 || style === 4
          ? [-2.98, -1.695, 1.695, 2.98]
          : [-2.55, 2.55];
      if (near)
        for (const t of [-1, 1]) {
          box(
            t * 1.057,
            1.335,
            -6.209,
            0.133,
            2.721,
            0.228,
            style % 2 ? wood : ink,
          );
          if (!b.store)
            for (let j = 0; j < (style % 3) + 1; j++)
              box(
                t * 0.743,
                1.435 - j * 0.21,
                -6.281,
                0.244,
                0.144,
                0.078,
                "#788483",
              );
        }
      for (let y = 1.6; y < b.h - 1; y += 3.15) {
        if (y > 4 && [0, 3, 5].includes(style)) {
          const span = style === 0 ? w * 0.89 : w * 0.466,
            mid = style === 0 ? 0 : style === 3 ? 2.16 : -2.16;
          box(mid, y - 0.962, -6.546, span, 0.188, 1.141, ink);
          box(
            mid,
            y - 0.466,
            -7.052,
            span,
            0.913,
            0.092,
            style === 5 ? "#728082" : "#bcb6a4",
            style === 3 ? "pane" : "tile",
          );
          box(mid, y + 0.013, -7.056, span, 0.069, 0.132, ink);
          if (near) {
            for (const side of [-1, 1])
              box(
                mid + side * (span / 2 - 0.058),
                y - 0.461,
                -6.54,
                0.097,
                0.892,
                0.979,
                ink,
              );
            for (let k = 0; k < 4; k++)
              crown(mid + span * 0.31 - k * 0.24, y + 0.115, -6.81, 0.275, 5);
            if (style !== 5) {
              box(mid - 0.59, y + 0.757, -6.69, 1.96, 0.032, 0.034, ink);
              for (let k = 0; k < 3; k++)
                box(
                  mid - 0.11 - k * 0.489,
                  y + 0.44,
                  -6.704,
                  0.42,
                  0.626,
                  0.03,
                  ["#a69c7c", "#b1ced5", "#d3b5af"][k],
                );
            }
          }
        }
        if (style === 2)
          box(
            0,
            y + 1.172,
            -6.432,
            w,
            0.149,
            0.948,
            "#a06b52",
            "cube",
            0,
            -0.121,
          );
        for (const x of y < 4 ? [-2.55, 2.55] : bays) {
          const narrow = y > 4 && bays.length === 4;
          box(x, y, -6.03, narrow ? 1.17 : 2.35, 1.91, 0.13, ink);
          box(
            x,
            y,
            -6.11,
            narrow ? 1.04 : 2.17,
            1.74,
            0.05,
            y > 4 && (b.id + Math.round(y) + Math.sign(x)) % 4 === 0
              ? "#ffbf77"
              : "#e1f1f9",
            y < 4 && b.store ? "shop" : "pane",
          );
          if (near) {
            if (style === 2 || narrow)
              box(
                x,
                y + 0.386,
                -6.158,
                narrow ? 1.091 : 2.186,
                0.045,
                0.076,
                ink,
              );
            else box(x, y, -6.16, 0.085, 1.76, 0.07, white);
            box(x, y - 0.95, -6.22, narrow ? 1.208 : 2.65, 0.115, 0.43, white);
            if (y > 4 && style === 2) {
              for (let j = -4; j <= 4; j++)
                box(
                  x + j * 0.25,
                  y,
                  -6.29,
                  0.032,
                  1.81,
                  0.046,
                  "#bfc2bc",
                  "alloy",
                );
              for (let j = -2; j <= 2; j++)
                box(
                  x,
                  y + j * 0.34,
                  -6.31,
                  2.24,
                  0.037,
                  0.03,
                  "#bfc2bc",
                  "alloy",
                );
            } else if (
              y > 4 &&
              !narrow &&
              ((style === 3 && x < 0) || (style === 5 && x > 0))
            ) {
              box(x, y - 1, -6.44, 3, 0.19, 1, ink);
              box(x, y - 0.24, -6.92, 3, 0.08, 0.08, ink);
              for (let j = -3; j <= 3; j++)
                box(x + j * 0.45, y - 0.63, -6.92, 0.044, 0.82, 0.06, ink);
            }
          }
        }
        if (near) {
          if (y > 4) box(0, y, -6.1, 1.38, 1.53, 0.17, "#dae2e4", "pane");
          // Service elevation. Keep ground-level details within the pavement clearance.
          for (const s of [-1, 1]) {
            const edge = (s * w) / 2;
            if (style % 2 === 1)
              box(
                edge + s * 0.061,
                y + 1.342,
                0,
                0.22,
                0.184,
                12.05,
                style === 3 ? ink : "#9c7360",
              );
            if (style === 0 || style === 4)
              for (const z of [-4.18, 1.45, 4.63])
                box(edge + s * 0.089, y, z, 0.19, 3.14, 0.185, "#b6a58d");
            if (style !== 4)
              for (let j = 0; j < 7; j++) {
                const length = 0.4 + rng() * 1.25;
                box(
                  edge + s * 0.064,
                  y + 1.18 - length / 2,
                  -5.27 + rng() * 0.66,
                  0.012,
                  length,
                  0.036 + rng() * 0.101,
                  "#948c7c",
                  "runoff",
                );
              }
            for (const z of [-3, 0, 3]) {
              const utility = !z && b.id % 2 === 0;
              const rise = utility ? 0.87 : 1.58;
              const center = y + (utility ? 0.35 : 0);
              box(edge, center, z, 0.12, rise + 0.12, 1.83, ink);
              box(
                edge + s * 0.065,
                center,
                z,
                0.036,
                rise,
                1.71,
                utility ? "#abbfc0" : "#cedce4",
                "pane",
              );
              box(edge + s * 0.093, center, z, 0.038, rise, 0.049, ink);
              box(
                edge + s * 0.079,
                center - rise / 2 - 0.05,
                z,
                0.18,
                0.094,
                1.96,
                "#a8a397",
              );
              if (utility) {
                for (let l = -1; l <= 1; l++)
                  box(
                    edge + s * 0.1,
                    center + l * 0.22,
                    z,
                    0.04,
                    0.028,
                    1.75,
                    ink,
                  );
              } else if (y > 4 && (z === 3 || b.id % 3 === 0)) {
                box(
                  edge + s * 0.21,
                  center + 0.95,
                  z,
                  0.52,
                  0.065,
                  2.03,
                  "#667678",
                  "cube",
                  0,
                  0,
                  -s * 0.14,
                );
              }
            }
            box(edge, y + 1.32, 0, 0.15, 0.115, 12, "#b8ad97");
            if (y < 4) {
              box(edge, 0.34, 0, 0.11, 0.68, 12, "#84796c");
              for (const z of [-5.36, 4.92]) {
                box(
                  edge + s * 0.08,
                  b.h / 2,
                  z,
                  0.105,
                  b.h,
                  0.105,
                  "#878d88",
                  "pole",
                );
                for (let j = 0.64; j < b.h; j += 2.21)
                  box(edge + s * 0.08, j, z, 0.143, 0.065, 0.143, ink);
              }
            }
          }
        }
      }
      if (closed && b.store)
        for (let i = 0; i < 9; i++)
          box(0, 0.15 + i * 0.29, -6.39, w, 0.27, 0.07, ink);
      box(0, 1.29, -6.13, 1.84, 2.67, 0.2, ink);
      box(
        0,
        1.29,
        -6.18,
        1.65,
        2.58,
        0.15,
        b.store ? "#d9edf5" : "#e1bc99",
        b.store ? "shop" : "panel",
      );
      box(0.5, 1.17, -6.31, 0.08, 0.43, 0.1, white);
      box(0, 2.83, -6.54, w, 0.16, 1.28, c);
      if (near) {
        shade(0, -6.2, w * 1.34, 3.7);
        box(0, 0.048, -6.41, 1.92, 0.096, 0.52, "#82817b", "paving");
        box(0, 0.102, -6.48, 1.69, 0.012, 0.34, ink);
        box(
          0,
          3.38,
          -6.31,
          b.store ? 6.13 : 3.5,
          b.store ? 1.2 : 0.87,
          0.68,
          ink,
        );
        for (const side of [-1, 1]) {
          box(side * 0.84, 1.28, -6.26, 0.065, 2.55, 0.055, "#a4a6a1");
          box(side * 2.55, 0.35, -6.06, 2.56, 0.64, 0.13, "#a59e92", "tile");
          if (b.store) {
            box(
              side * 0.153,
              1.23,
              -6.323,
              0.042,
              0.62,
              0.067,
              "#e1dacc",
              "pole",
            );
            box(side * 0.4, 1.49, -6.27, 0.8, 0.074, 0.017, c);
          }
        }
        if (b.store) {
          box(-3.15, 4.67, -7.39, 0.21, 2.59, 0.88, ink);
          for (const y of [3.66, 5.61])
            box(-3.15, y, -6.52, 0.082, 0.079, 1.08, ink);
          sign(
            (
              {
                超市: "生鮮超市",
                寵物店: "寵物用品",
                便利店: "便利商店",
                五金行: "五金百貨",
              } as Record<string, string>
            )[b.kind],
            -3.258,
            4.67,
            -7.39,
            0.84,
            2.54,
            c,
            true,
          );
          box(-0.41, 1.81, -6.27, 0.54, 0.22, 0.023, ink);
          if (!closed)
            sign(
              b.kind === "便利店" ? "全天營業" : "07 – 22",
              -0.41,
              1.81,
              -6.295,
              0.48,
              0.18,
              "#345958",
            );
          for (let j = 0; j < 2; j++) {
            box(
              -2.06 + j * 0.55,
              1.76,
              -6.17,
              0.47,
              0.64,
              0.02,
              j ? c : "#bc5635",
            );
            sign(
              j ? "新 到" : "特 賣",
              -2.06 + j * 0.55,
              1.87,
              -6.194,
              0.43,
              0.2,
              j ? c : "#bc5635",
            );
            sign(
              j ? "每日鮮選" : "限量供應",
              -2.06 + j * 0.55,
              1.64,
              -6.194,
              0.41,
              0.12,
              ink,
            );
          }
          for (let j = -8; j <= 8; j++)
            box(j * 0.48, 2.72, -7.16, 0.48, 0.32, 0.12, j % 2 ? white : c);
          for (const s of [-1, 1])
            for (let j = 0; j < 3; j++)
              box(
                s * 2.55,
                0.94 + 0.24 * j,
                -6.18,
                2.14,
                0.036,
                0.04,
                j === 1 ? white : c,
              );
        } else if (b.id % 2) {
          place("scooter", -2, 0, -7.36, 0.48, 1.11, 1.55, Math.PI / 2);
          shade(-2, -7.36, 2.12, 0.79);
        }
        for (const s of [-1, 1]) {
          box(s * (w / 2 - 0.14), 1.42, -6.09, 0.29, 2.83, 0.39, wall[0]);
          if (b.h > 5.5) {
            place(
              "cooler",
              s * 3.16,
              3.93,
              -6.56,
              0.43,
              0.61,
              0.91,
              Math.PI / 2,
            );
            box(s * 3.67, 4.64, -6.18, 0.054, 1.52, 0.05, "#978571", "pole");
          }
        }
        if (b.sign) {
          box(1.23, 2.42, -6.33, 0.027, 0.84, 0.03, wood);
          box(1.23, 2.13, -6.33, 0.23, 0.24, 0.23, "#efba65", "leaf");
        }
        sign(
          b.name,
          0,
          3.38,
          -6.66,
          b.store ? 6 : 3.4,
          b.store ? 1.11 : 0.78,
          c,
        );
        if (b.sign) sign(b.sign, 1.23, 1.74, -6.35, 1.17, 0.44, ink);
        for (const x of [-3.45, 3.45]) {
          const size = 0.34 + rng() * 0.18;
          shade(x, -6.61, 1.18, 0.97);
          box(x, size / 2, -6.61, size, size, size, "#a16248", "pole");
          box(
            x,
            size,
            -6.61,
            size + 0.065,
            0.072,
            size + 0.065,
            "#c48862",
            "pole",
          );
          box(
            x,
            size + 0.04,
            -6.61,
            size - 0.016,
            0.013,
            size - 0.016,
            "#44372a",
            "pole",
          );
          if ((style + Number(x > 0)) % 2 === 0)
            crown(x, size + 0.215, -6.61, 0.39 + rng() * 0.22, 7);
          else
            for (let k = 0; k < 8; k++)
              box(
                x,
                size + 0.292,
                -6.61,
                0.112,
                0.512 + rng() * 0.35,
                0.041,
                "#49744b",
                "leaf",
                k * 2.399,
                0.57,
              );
        }
        box(-3.78, b.h / 2, -6.16, 0.12, b.h, 0.12, "#6b6d68", "pole");
        for (let y = 0.55; y < b.h; y += 1.74)
          box(-3.78, y, -6.16, 0.157, 0.073, 0.157, ink, "pole");
        box(3.78, 0.45, -7, 0.28, 0.9, 0.28, "#60635f", "pole");
        box(3.8, 3.26, -7, 0.15, 6.52, 0.15, ink, "pole");
        box(3.8, 6.22, -7.32, 0.09, 0.086, 0.93, ink);
        box(3.8, 5.76, -7.52, 0.25, 0.15, 1.24, ink);
        box(
          3.8,
          5.64,
          -8,
          0.39,
          0.13,
          0.68,
          white,
          closed && b.id % 2 ? "cube" : "light",
        );
        if (!(b.id % 4)) {
          const address = [
            "海棠路　河堤",
            "青田街　市場",
            "松川巷　老街",
            "南港路　廠區",
          ][b.q];
          box(3.09, 3.48, -7, 1.81, 0.39, 0.08, ink);
          sign(
            closed ? "疏散中　禁止通行" : address,
            3.09,
            3.48,
            -7.06,
            1.74,
            0.346,
            closed ? "#963e2d" : "#246657",
          );
        }
        if (b.id % 3 === 0) tree(b.store ? 2.64 : -4, -6.9);
      }
    }
  }
  for (const [key, list] of batch) {
    const m =
      key === "shade" || key === "canopy" || key === "tuft"
        ? MeshBuilder.CreatePlane(key, {}, scene)
        : key.startsWith("leaf")
          ? MeshBuilder.CreateSphere(key, { segments: 4 }, scene)
          : key.startsWith("pole") || key === "bark"
            ? MeshBuilder.CreateCylinder(
                key,
                { height: 1, tessellation: 10 },
                scene,
              )
            : MeshBuilder.CreateBox(key, {}, scene);
    m.parent = base;
    m.receiveShadows = true;
    m.isPickable = false;
    m.material = surface(scene, key === "front door" ? "cube" : key);
    if (inside && m.material instanceof PBRMaterial) m.layerMask |= 0x10000000;
    const array = new Float32Array(list.length * 16);
    list.forEach((v, i) => v.copyToArray(array, i * 16));
    m.thinInstanceSetBuffer("matrix", array, 16, true);
    m.thinInstanceSetBuffer(
      "color",
      new Float32Array(colors.get(key)!),
      4,
      true,
    );
    if (key === "front door") m.position.set(-0.8, 0, -5.78);
    else m.freezeWorldMatrix();
  }
  mount();
  return base;
}
export async function city(scene: Scene, g: Game) {
  const chunks = new Map<string, TransformNode>(),
    assets = library(scene),
    street = construct(scene, assets);
  await Promise.all(
    [
      "cooler",
      "scooter",
      ...(g.blocks.some((b) => b.kind === "停車場" && distance(g.p, b) < 55)
        ? ["sedan"]
        : []),
    ].map((key) => assets.request("/" + key + ".glb")),
  );
  let indoor:
    | {
        key: string;
        block: Building;
        node: TransformNode;
        door?: TransformNode;
      }
    | undefined;
  let prior = "",
    lastX = -100,
    lastZ = -100;
  return () => {
    const camp = g.trip.has("camp");
    const state =
      g.detail +
      ":" +
      g.refuge.grade(g) +
      ":" +
      g.local +
      ":" +
      g.evacuated +
      "/" +
      g.trip.book.below +
      "/" +
      g.refuge.signature +
      "/" +
      camp;
    if (indoor?.door) indoor.door.rotation.y = doorAngle(g);
    if (g.room && prior === state) return;
    if (
      prior === state &&
      Math.abs(lastX - g.p.x) + Math.abs(lastZ - g.p.z) < 0.18
    )
      return;
    lastX = g.p.x;
    lastZ = g.p.z;
    prior = state;
    street.setEnabled(!g.room);
    // Keep the doorway view intact while inside. Only one fully batched
    // interior can be dormant, and only while its door is still nearby.
    // No actors, colliders or other simulation state live in this cache.
    if (g.room) {
      const b = g.room;
      for (const node of chunks.values()) node.setEnabled(false);
      const key =
        b.id +
        "/" +
        g.refuge.grade(g) +
        "/" +
        g.evacuated +
        "/" +
        g.trip.book.below +
        "/" +
        g.refuge.signature;
      if (indoor?.key !== key) {
        indoor?.node.dispose(false, false);
        indoor = {
          key,
          block: b,
          node: construct(
            scene,
            assets,
            b,
            true,
            true,
            g.evacuated,
            g.refuge.grade(g),
            g.trip.book.below,
            g.refuge.signature,
          ),
        };
        indoor.door = indoor.node
          .getChildMeshes()
          .find((m) => m.name === "front door");
      }
      indoor.node.setEnabled(true);
      g.loaded = 1;
      return;
    }
    if (indoor) {
      if (distance(g.p, indoor.block.door) > 12) {
        indoor.node.dispose(false, false);
        indoor = undefined;
      } else indoor.node.setEnabled(false);
    }
    const wanted = new Set<string>();
    for (const b of visible(g.p, g.blocks, undefined)) {
      const shelter = camp && b.kind === "停車場";
      const suffix = "/" + g.evacuated + (shelter ? "/camp" : "");
      const close =
        distance(g.p, b) <
        10 + 16 * g.detail + (chunks.has(b.id + "/true" + suffix) ? 1 : 0);
      const key = b.id + "/" + close + suffix;
      wanted.add(key);
      const old = chunks.get(key);
      if (!old)
        chunks.set(
          key,
          construct(
            scene,
            assets,
            b,
            false,
            close,
            g.evacuated,
            g.refuge.grade(g),
            false,
            0,
            shelter,
          ),
        );
      else if (!old.isEnabled()) old.setEnabled(true);
    }
    for (const [id, m] of chunks)
      if (!wanted.has(id)) {
        m.dispose(false, false);
        chunks.delete(id);
      }
    g.loaded = chunks.size;
  };
}
