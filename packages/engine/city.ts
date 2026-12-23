import { surface } from "./surfaces";
import {
  Scene,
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
  glass = "#54777d",
  white = "#f9e7be";
function construct(
  scene: Scene,
  b?: Building,
  inside = false,
  near = true,
  closed = false,
  level = 0,
) {
  const base = new TransformNode("block", scene),
    batch = new Map<string, Matrix[]>();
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
    const mat = new StandardMaterial("lettering", scene),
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
  const rng = random(400 + (b?.id ?? 0));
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
    const h = 2.8 + rng() * 0.7;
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
    crown(x, h + 0.69, z, 1.8 + rng() * 0.52, 19);
    shade(x, z, 3.9, 3.5, b?.out ? 0.05 : 0.005);
  }
  function car(x: number, z: number) {
    box(x, 0.56, z, 1.87, 0.63, 4, paint[Math.floor(Math.abs(x)) % 6]);
    box(x, 1.08, z - 0.1, 1.63, 0.6, 2.45, glass);
    box(x, 1.42, z - 0.1, 1.72, 0.1, 2.5, white);
    for (const s of [-1, 1]) {
      box(x + s * 0.59, 0.67, z - 2, 0.47, 0.19, 0.09, white);
      for (const t of [-1, 1])
        box(x + s * 0.85, 0.34, z + t * 1.3, 0.32, 0.69, 0.69, ink, "leaf");
    }
  }
  function scooter(x: number, z: number, c: string) {
    for (const s of [-1, 1]) {
      box(x + s * 0.58, 0.23, z, 0.46, 0.46, 0.17, "#282d30", "leaf");
      box(x + s * 0.58, 0.23, z, 0.24, 0.24, 0.19, "#aab5af", "leaf");
      box(x + 0.52, 1.15, z + s * 0.2, 0.035, 0.31, 0.03, ink);
      box(x + 0.52, 1.32, z + s * 0.2, 0.17, 0.1, 0.07, ink, "leaf");
    }
    box(x, 0.31, z, 1.25, 0.12, 0.38, ink);
    box(x - 0.35, 0.49, z, 0.81, 0.44, 0.46, c, "leaf");
    box(x - 0.3, 0.68, z, 0.88, 0.19, 0.44, ink, "leaf");
    box(x + 0.53, 0.66, z, 0.26, 0.64, 0.43, c, "leaf");
    box(x + 0.53, 0.99, z, 0.21, 0.15, 0.72, ink);
    box(x + 0.61, 0.95, z, 0.16, 0.18, 0.28, white, "leaf");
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
    box(
      0,
      0.03,
      0,
      12,
      0.05,
      12,
      b.store ? "#e7dac3" : "#f0dece",
      b.store ? "cube" : "timber",
    );
    for (let j = -6; j < 6; j++) box(0, 0.061, j, 12, 0.01, 0.018, wood);
    for (const s of [-1, 1]) {
      box(s * 6, 1.65, 0, 0.16, 3.3, 12, "#e2dbc2");
      box(0, 1.65, s * 6, 12, 3.3, 0.16, "#f3e5ce");
      box(0, 1.7, s * 5.88, 3.7, 1.72, 0.06, glass);
      box(0, 1.7, s * 5.83, 0.12, 1.72, 0.07, white);
    }
    box(0, 3.36, 0, 12, 0.15, 12, white);
    box(0, 3.23, 0, 2, 0.1, 1, white);
    box(0, 1.22, -5.78, 1.6, 2.46, 0.2, wood);
    box(0.54, 1, -5.61, 0.12, 0.12, 0.13, white);
    sign(b.store ? b.kind : b.name, 0, 2.75, 5.75, 3, 0.7, ink);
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
        for (let a = 0; a < 4; a++) {
          box(x, 0.19 + a * 0.5, z, w, 0.08, d, white);
          for (let j = 0; j < 9; j++)
            for (const s of [-1, 1])
              box(
                x + s * 0.36,
                0.42 + a * 0.5,
                z + j * 0.32 - 1.26,
                0.28,
                0.38,
                0.25,
                paint[(a + j + i) % 6],
                a % 2 ? "cube" : "pole",
              );
        }
        box(x, 1, z, 0.08, 2, d, ink);
      } else if (["倉庫", "工廠", "廢屋"].includes(b.kind)) {
        for (let j = 0; j < 3; j++) {
          box(x, 0.55 + j, z, w, 0.96, d, j === 1 ? wood : ink);
          box(x, 0.65 + j, z - d / 2, 0.35, 0.15, 0.03, white);
        }
      } else {
        box(
          x,
          i ? 0.36 : 1.54,
          z,
          w,
          i ? 0.72 : 3.1,
          d,
          [wall[0], paint[b.id % 6], wood, ink][i],
        );
        if (i === 1)
          for (const s of [-1, 1]) {
            box(x + s * 1.32, 0.8, z, 0.32, 0.53, d, paint[b.id % 6]);
            box(x + s * 0.64, 0.88, z + 0.05, 0.71, 0.27, 0.62, white, "leaf");
          }
        if (i === 1) box(x, 0.88, z + 0.52, w, 0.78, 0.45, paint[b.id % 6]);
        if (i === 2) {
          box(x, 0.79, z, w, 0.19, d, white);
          box(x, 0.95, z + 0.91, w * 0.8, 0.16, 0.62, glass);
        }
        if (i === 3) box(x, 1.1, z, 0.46, 0.78, 0.46, white, "pole");
      }
    });
    if (!b.store) {
      box(-1, 0.13, -1, 0.42, 0.15, 0.42, "#a74528", "pole");
      box(-1, 0.212, -1, 0.34, 0.02, 0.34, glass, "pole");
      box(0, 0.072, -1, 3.52, 0.02, 3.62, paint[(b.id + 3) % 6]);
      for (const x of [-2.28, 2.28]) {
        box(x, 1.72, 5.74, 0.93, 2.41, 0.17, white);
        for (let j = 0; j < 6; j++)
          box(x - 0.38 + j * 0.15, 1.72, 5.64, 0.04, 2.41, 0.055, "#d6c2a0");
      }
      for (const s of [-1, 1]) box(s * 5.84, 0.21, 0, 0.14, 0.29, 12, wood);
      if (b.kind === "住所" && level) {
        sign("安 置 站　0" + level, 0, 2.02, 5.7, 2.8, 0.61, paint[1]);
        box(0, 0.11, 0.84, 2, 0.13, 1.2, "#628a77");
        box(0, 0.24, 1.4, 2, 0.24, 0.17, "#618172");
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
        box(0, 0.02, 0, 9, 0.04, 12, "#709555");
        for (const x of [-3, 3]) {
          tree(x, 2);
          tree(x, -3);
          box(x, 0.41, 0, 2, 0.15, 0.58, wood);
        }
      } else for (const x of [-3, 0, 3]) car(x, 1);
    } else {
      box(
        0,
        b.h / 2,
        0,
        w,
        b.h,
        12,
        wall[b.id % 5],
        near && b.id % 3 === 0 ? "tile" : "concrete",
      );
      box(0, b.h, 0, w + 0.26, 0.36, 12.2, ink);
      box(1, b.h + 0.95, 1, 1.7, 1.9, 1.7, "#899596", "pole");
      for (let y = 1.6; y < b.h - 1; y += 3.15) {
        for (const x of [-2.55, 2.55]) {
          box(x, y, -6.03, 2.35, 1.91, 0.13, ink);
          box(
            x,
            y,
            -6.11,
            2.17,
            1.74,
            0.05,
            y > 4 && (b.id + Math.round(y) + Math.sign(x)) % 4 === 0
              ? "#ffbf77"
              : "#e1f1f9",
            y < 4 && b.store ? "shop" : "pane",
          );
          if (near) {
            box(x, y, -6.16, 0.085, 1.76, 0.07, white);
            box(x, y - 0.95, -6.22, 2.65, 0.115, 0.43, white);
            if (y > 4) {
              box(x, y - 1, -6.44, 3, 0.19, 1, ink);
              box(x, y - 0.24, -6.92, 3, 0.08, 0.08, ink);
              for (let j = -3; j <= 3; j++)
                box(x + j * 0.45, y - 0.63, -6.92, 0.044, 0.82, 0.06, ink);
            }
          }
        }
        if (near) {
          if (y > 4) box(0, y, -6.1, 1.38, 1.53, 0.17, "#dae2e4", "pane");
          for (const s of [-1, 1])
            for (const z of [-3, 0, 3])
              box((s * w) / 2, y, z, 0.12, 1.58, 1.71, "#cedce4", "pane");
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
        } else if (b.id % 2) scooter(-2, -7.36, c);
        for (const s of [-1, 1]) {
          box(s * (w / 2 - 0.14), 1.42, -6.09, 0.29, 2.83, 0.39, wall[0]);
          box(s * 3.19, 4.71, -6.29, 0.96, 0.54, 0.51, white);
          for (let j = 0; j < 5; j++)
            box(s * 3.19, 4.53 + j * 0.089, -6.56, 0.81, 0.035, 0.06, ink);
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
          crown(x, size + 0.215, -6.61, 0.39 + rng() * 0.22, 7);
        }
        box(-3.78, b.h / 2, -6.16, 0.12, b.h, 0.12, "#6b6d68", "pole");
        for (let y = 0.55; y < b.h; y += 1.74)
          box(-3.78, y, -6.16, 0.157, 0.073, 0.157, ink, "pole");
        box(3.78, 0.45, -7, 0.28, 0.9, 0.28, "#60635f", "pole");
        box(3.8, 3.26, -7, 0.15, 6.52, 0.15, ink, "pole");
        box(3.8, 6.22, -7.32, 0.09, 0.086, 0.93, ink);
        box(3.8, 5.76, -7.52, 0.25, 0.15, 1.24, ink);
        box(3.8, 5.64, -8, 0.39, 0.13, 0.68, white);
        if (b.id % 3 === 0) tree(b.store ? 2.64 : -4, -6.9);
      }
    }
  }
  for (const [key, list] of batch) {
    const m =
      key === "shade" || key === "canopy"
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
    m.material = surface(scene, key);
    const array = new Float32Array(list.length * 16);
    list.forEach((v, i) => v.copyToArray(array, i * 16));
    m.thinInstanceSetBuffer("matrix", array, 16, true);
    m.thinInstanceSetBuffer(
      "color",
      new Float32Array(colors.get(key)!),
      4,
      true,
    );
    m.freezeWorldMatrix();
  }
  return base;
}
export function city(scene: Scene, g: Game) {
  const chunks = new Map<string, TransformNode>(),
    street = construct(scene);
  let prior = "",
    lastX = -100,
    lastZ = -100;
  return () => {
    const state = g.story.level + ":" + g.local + ":" + g.evacuated;
    if (
      prior === state &&
      Math.abs(lastX - g.p.x) + Math.abs(lastZ - g.p.z) < 0.18
    )
      return;
    lastX = g.p.x;
    lastZ = g.p.z;
    prior = state;
    street.setEnabled(!g.room);
    const wanted = new Set<string>();
    for (const b of visible(g.p, g.blocks, g.room)) {
      const close = distance(g.p, b) < 26,
        key =
          g.story.level +
          ":" +
          b.id +
          ":" +
          (g.room ? "inside" : close) +
          ":" +
          g.evacuated;
      wanted.add(key);
      if (!chunks.has(key))
        chunks.set(
          key,
          construct(scene, b, !!g.room, close, g.evacuated, g.story.level),
        );
    }
    for (const [id, m] of chunks)
      if (!wanted.has(id)) {
        m.dispose(false, false);
        chunks.delete(id);
      }
    g.loaded = chunks.size;
  };
}
