import { vec3 } from "gl-matrix";
import { smooth } from "./anatomy.mjs";
// Add to the same skinned primitive. Roots inherit UV, joint indices, weights
// and mutation deltas, including at seams. No separate transparent draw pass.
export function groom(i, h, { P, N, I, C, J, W, D, uv }) {
  const count = P.length / 3,
    triangles = I.length;
  let seed = 345 + i;
  const rnd = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const read = (arr, k) => arr.slice(k * 3, k * 3 + 3);
  function point(k, p, n, shade = 1) {
    const id = P.length / 3;
    P.push(...p);
    N.push(...n);
    uv.push(uv[k * 2], uv[k * 2 + 1]);
    C.push(...read(C, k).map((c) => c * shade));
    J.push(...J.slice(k * 4, k * 4 + 4));
    W.push(...W.slice(k * 4, k * 4 + 4));
    D.push(...read(D, k));
    return id;
  }
  if (i === 4) {
    // Refine the skin, including around UV boundaries, before carving ringlets.
    const edges = new Map();
    function split(a, b) {
      const key = Math.min(a, b) * count + Math.max(a, b);
      if (edges.has(key)) return edges.get(key);
      const n = vec3.normalize([], vec3.add([], read(N, a), read(N, b)));
      const k = point(a, vec3.lerp([], read(P, a), read(P, b), 0.5), n);
      for (const [arr, size] of [
        [uv, 2],
        [D, 3],
        [C, 3],
      ])
        for (let j = 0; j < size; j++)
          arr[k * size + j] = (arr[a * size + j] + arr[b * size + j]) * 0.5;
      const skin = new Map();
      for (const v of [a, b])
        for (let j = 4 * v; j < 4 * v + 4; j++)
          skin.set(J[j], (skin.get(J[j]) || 0) + W[j]);
      const influence = [...skin].sort((a, b) => b[1] - a[1]).slice(0, 4),
        sum = influence.reduce((s, v) => s + v[1], 0);
      for (let j = 0; j < 4; j++) {
        J[k * 4 + j] = influence[j]?.[0] ?? 0;
        W[k * 4 + j] = (influence[j]?.[1] ?? 0) / sum;
      }
      edges.set(key, k);
      return k;
    }
    for (let f = 0; f < triangles; f += 3) {
      const [a, b, c] = I.slice(f, f + 3),
        ab = split(a, b),
        bc = split(b, c),
        ca = split(c, a);
      I[f + 1] = ab;
      I[f + 2] = ca;
      I.push(ab, b, bc, ca, bc, c, ab, bc, ca);
    }
    const seams = new Map();
    for (let k = 0; k < P.length / 3; k++) {
      const key = read(P, k)
        .map((x) => Math.round(x * 100000))
        .join();
      const n = vec3.add([], seams.get(key) || [0, 0, 0], read(N, k));
      seams.set(key, n);
    }
    for (let k = 0; k < P.length / 3; k++) {
      const p = read(P, k),
        [x, y, z] = p.map((v) => v / h),
        n = vec3.normalize(
          [],
          seams.get(p.map((x) => Math.round(x * 100000)).join()),
        );
      const amount =
        smooth(y, 0.06, 0.16) *
        Math.max(
          smooth(z, 0.608, 0.49),
          smooth(Math.abs(x), 0.106, 0.156),
          smooth(y, 0.924, 1),
        );
      const a = 117 * x + 1.45 * Math.sin(65 * z),
        b = 136 * y + Math.sin(78 * x),
        c = 119 * z + 1.26 * Math.cos(83 * y);
      const wave =
        (Math.sin(a) * Math.cos(b) +
          Math.sin(b) * Math.cos(c) +
          Math.sin(c) * Math.cos(a)) /
        1.52;
      for (let j = 0; j < 3; j++) {
        P[3 * k + j] += n[j] * amount * (0.029 + 0.018 * wave) * h;
        C[3 * k + j] *= 1 + amount * wave * 0.36;
      }
    }
    return;
  }
  const density = [720, 380, 110, 315, 0, 780, 550, 109, 167][i];
  for (let f = 0; f < triangles; f += 3) {
    const k = I[f],
      p = read(P, k),
      n = read(N, k);
    const [, y, z] = p.map((v) => v / h);
    if (
      (z < -0.17 && y < 0.534) ||
      y < (i === 3 ? 0.31 : 0.384) ||
      z > 0.54 ||
      y > 0.82 ||
      Math.abs(n[1]) > 0.94
    )
      continue;
    const b = read(P, I[f + 1]),
      c = read(P, I[f + 2]);
    const area =
      vec3.length(vec3.cross([], vec3.sub([], b, p), vec3.sub([], c, p))) /
      (2 * h * h);
    const ruff = smooth(z, 0.03, 0.32) * smooth(y, 0.28, 0.47),
      tail = smooth(-z, 0.44, 0.55),
      rump = smooth(-z, 0.08, 0.28) * smooth(y, 0.22, 0.41);
    const len = [
      0.025 + 0.051 * ruff + 0.089 * tail + 0.04 * rump,
      0.013 + 0.023 * ruff,
      0.006 + 0.009 * ruff,
      0.02 + 0.05 * rump,
      0,
      0.024 + 0.069 * ruff + 0.041 * rump + 0.04 * tail,
      0.026 + 0.042 * ruff + 0.019 * rump,
      0.007 + 0.007 * rump,
      0.009 + 0.018 * ruff,
    ][i];
    const limit = Math.floor(rnd() + density * area * (1 + ruff + tail));
    for (let j = 0; j < limit; j++) {
      const u = rnd(),
        v = rnd() * (1 - u),
        root = p.map((a, l) => a + (b[l] - a) * u + (c[l] - a) * v);
      const L = h * len * (0.31 + 0.44 * rnd()),
        tangent = vec3.normalize([], vec3.cross([], n, [0, -1, -0.36]));
      // Sink the base into the undercoat. Thin the exposed ends of the
      // guard hairs where a long triangular silhouette reads as a spike.
      const shade = 0.94 + rnd() * 0.097;
      const width = (0.025 + rnd() * 0.021) * (tail ? 1.21 : 1);
      const wind = rnd() * 0.42 - 0.21;
      const lock = (w, d, l, light) =>
        point(
          k,
          root.map(
            (a, t) =>
              a + L * (w * tangent[t] + n[t] * d - l * [0, 0.83, 0.31][t]),
          ),
          n,
          shade * light,
        );
      const a = lock(-width, -0.109, 0, 0.978),
        b0 = lock(width, -0.109, 0, 0.978),
        tip = lock(wind, 0.19, 1, 1.028);
      if (len > 0.039) {
        const mid = wind * 0.29,
          l = lock(mid - width * 0.6, 0.22, 0.45, 1),
          r = lock(mid + width * 0.6, 0.22, 0.45, 1);
        I.push(a, b0, l, b0, r, l, l, r, tip);
      } else I.push(a, b0, tip);
    }
  }
  if (i === 8) {
    // Fan fine tapered whiskers from the two muzzle pads.
    for (const side of [-1, 1])
      for (let row = 0; row < 9; row++) {
        let k = 0,
          best = Infinity;
        for (let j = 0; j < count; j++) {
          const [x, y, z] = read(P, j).map((v) => v / h);
          const d = Math.hypot(
            x - side * 0.071,
            y - 0.8 - row * 0.004,
            z - 0.87,
          );
          if (d < best) {
            k = j;
            best = d;
          }
        }
        const root = read(P, k);
        let prev;
        for (let t = 0; t <= 1; t += 0.25) {
          const p = root.map(
            (a, j) =>
              a +
              h *
                t *
                [
                  side * (0.16 + row * 0.002),
                  0.012 * (row - 3) - 0.021 * t,
                  0.065 - 0.014 * row,
                ][j],
          );
          const w = 0.00165 * h * (1 - 0.93 * t);
          const a = point(k, p, [0, 1, 0], 4),
            b = point(k, [p[0], p[1] + w, p[2] + w], [0, 1, 0], 4);
          if (prev) I.push(prev, prev + 1, b, prev, b, a);
          prev = a;
        }
      }
  }
}
