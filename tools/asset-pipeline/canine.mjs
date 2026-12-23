export function sections(low, h, size, { P, N, C, J, W, I, D, U }) {
  // Each row gives Z, Y, half-width, half-depth and optional lateral offset.
  return function loft(b, rows, coat, detail = 16, axis = "auto") {
    const n = low ? Math.max(6, detail / 2) : detail,
      base = P.length / 3;
    const rings = rows.map(([z, y, w, d, x = 0], j) => {
      const prev = rows[Math.max(0, j - 1)],
        next = rows[Math.min(rows.length - 1, j + 1)];
      const a =
        axis === "forward"
          ? 0
          : axis === "down"
            ? -Math.PI / 2
            : Math.atan2(next[1] - prev[1], next[0] - prev[0]);
      return Array.from({ length: n }, (_, k) => {
        const theta = (2 * Math.PI * k) / n;
        const v = Math.sin(theta) * d;
        return [
          x + Math.cos(theta) * w,
          y + Math.cos(a) * v,
          z - Math.sin(a) * v,
        ];
      });
    });
    const diff = (a, b) => a.map((v, k) => v - b[k]);
    for (let j = 0; j < rows.length; j++) {
      const ring = rings[j];
      for (let k = 0; k <= n; k++) {
        const [x, y, z] = ring[k % n],
          r = base + j * (n + 1) + k;
        const [ax, ay, az] = diff(ring[(k + 1) % n], ring[(k + n - 1) % n]);
        const [bx, by, bz] = diff(
          rings[Math.min(rows.length - 1, j + 1)][k % n],
          rings[Math.max(0, j - 1)][k % n],
        );
        const normal = [
          ay * bz - az * by,
          az * bx - ax * bz,
          ax * by - ay * bx,
        ];
        const len = Math.hypot(...normal);
        const col = coat(x, y, z, j);
        const shade =
          (0.91 + (0.16 * normal[1]) / len) *
          (1 + 0.04 * Math.sin(717 * x + 385 * y + 207 * z));
        P.push(x * size, h + y * size, z * size);
        N.push(...normal.map((v) => v / len));
        U.push((k / n) * 3, j * 0.26);
        C.push(
          ...col
            .match(/../g)
            .map((v) => shade * (parseInt(v, 16) / 255) ** 2.2),
          1,
        );
        // Blend across the root of the neck and at the wrist/hock.
        const neck = b === 1 ? Math.max(0, Math.min(1, (0.34 - z) * 5)) : 0;
        const ankle =
          b >= 5 ? Math.max(0, Math.min(1, ((-y * size) / h - 0.47) * 5)) : 0;
        J.push(b, ankle ? b + 4 : 0, 0, 0);
        W.push(1 - neck - ankle, neck + ankle, 0, 0);
        D.push(
          x * 0.15,
          b === 1 ? 0.28 : b === 0 ? 0.13 : 0,
          b === 1 ? 0.16 : 0,
        );
        if (j < rows.length - 1 && k < n)
          I.push(r, r + 1, r + n + 1, r + 1, r + n + 2, r + n + 1);
      }
    }
  };
}
// Cross sections in metres, from rump to nose (+Z). The section normal
// follows the spine of each part, including the bend in the curled tail.
export function canine(
  i,
  low,
  h,
  size,
  fur,
  cream,
  black,
  part,
  origins,
  loft,
) {
  const bib = [1, 3, 5, 6].includes(i),
    blaze = [3, 5, 6].includes(i),
    drop = [0, 4, 7].includes(i);
  const saddle = [
    "bb763f",
    "994720",
    "4a332a",
    "aa5126",
    "955134",
    "1e2023",
    "384151",
    "543729",
  ][i];
  const chest = bib ? cream : i === 0 ? "ffdf97" : fur;
  const width = [1, 0.95, 0.84, 1, 0.82, 0.9, 1, 1.09][i];
  const length = i === 3 ? 1.14 : i === 4 ? 0.89 : 1;
  const face = i === 7 ? 1.09 : i === 2 || i === 4 ? 0.9 : 1;
  const muzzle = [0.697, 0.644, 0.689, 0.654, 0.663, 0.673, 0.684, 0.706][i];
  const peach = "c58374";
  loft(
    0,
    [
      [-0.434, 0.028, 0.001, 0.001],
      [-0.405, 0.018, 0.092, 0.096],
      [-0.35, 0.008, 0.138, 0.146],
      [-0.27, 0, 0.156, 0.175],
      [-0.19, 0.021, 0.135, 0.153],
      [-0.098, 0.031, 0.123, 0.143],
      [0.012, 0.009, 0.136, 0.17],
      [0.123, -0.009, 0.154, 0.201],
      [0.216, 0.002, 0.162, 0.218],
      [0.285, 0.038, 0.152, 0.216],
      [0.342, 0.07, 0.133, 0.183],
      [0.386, 0.092, 0.094, 0.122],
      [0.416, 0.098, 0.001, 0.001],
    ].map(([z, y, w, d]) => [z * length, y, w * width, d]),
    (x, y, z) =>
      y < -0.118 || (z > 0.32 && y < 0.12) || (i === 5 && z > 0.2)
        ? chest
        : y > 0.126 && i !== 4
          ? saddle
          : fur,
    24,
    "forward",
  );
  // Sloping neck and throat ruff.
  loft(
    0,
    [
      [0.203, 0.008, 0.139, 0.148],
      [0.26, 0.099, 0.15, 0.158],
      [0.305, 0.17, 0.138, 0.14],
      [0.346, 0.234, 0.125, 0.135],
      [0.379, 0.297, 0.101, 0.092],
    ],
    (x, y, z) => (z > 0.353 || i === 5 ? chest : fur),
    20,
  );
  loft(
    1,
    [
      [0.224, 0.272, 0.003, 0.003],
      [0.25, 0.272, 0.082, 0.094],
      [0.3, 0.275, 0.13, 0.136],
      [0.359, 0.279, 0.152, 0.154],
      [0.407, 0.273, 0.15, 0.15],
      [0.454, 0.267, 0.137, 0.131],
      [0.493, 0.257, 0.12, 0.108],
      [0.517, 0.245, 0.093, 0.09],
      [0.539, 0.236, 0.083, 0.068],
      [muzzle - 0.059, 0.224, 0.076, 0.058],
      [muzzle - 0.022, 0.224, 0.067, 0.051],
      [muzzle, 0.227, 0.045, 0.036],
      [muzzle + 0.012, 0.233, 0.002, 0.002],
    ].map(([z, y, w, d]) => [z, y, w * face, d]),
    (x, y, z) => {
      if (blaze && z > 0.393 && Math.abs(x) < (y > 0.33 ? 0.021 : 0.045))
        return cream;
      if (
        bib &&
        ((y < 0.256 && z > 0.33) ||
          (z > 0.52 && y < 0.27) ||
          (i === 6 && y < 0.34 && z > 0.435))
      )
        return cream;
      if (i === 2 && z > 0.52) return "43302b";
      if (z > 0.54 && y < 0.222) return chest;
      return y < 0.188 ? saddle : fur;
    },
    28,
    "forward",
  );
  const lip = bib ? cream : i === 2 ? "493732" : fur;
  part(1, 0, 0.174, muzzle - 0.073, 0.069, 0.014, 0.081, black);
  part(1, 0, 0.158, muzzle - 0.082, 0.066, 0.023, 0.082, lip);
  part(1, 0, 0.244, muzzle + 0.002, 0.046, 0.034, 0.029, "211e20", -0.26);
  for (const side of [-1, 1]) {
    const x = side * 0.077 * face;
    part(1, x, 0.302, 0.498, 0.033, 0.022, 0.014, "271d1a");
    part(1, x, 0.3, 0.503, 0.021, 0.018, 0.011, i === 6 ? "94bbcc" : "92582e");
    part(1, x, 0.301, 0.509, 0.014, 0.015, 0.008, "141216");
    if (!low) {
      part(1, x - 0.006, 0.31, 0.518, 0.005, 0.005, 0.004, "ffffff");
      part(
        1,
        0.022 * side,
        0.242,
        muzzle + 0.025,
        0.012,
        0.009,
        0.005,
        "0e0d0f",
      );
      part(1, 0.034 * side, 0.203, muzzle - 0.042, 0.041, 0.033, 0.051, lip);
      for (let k = 0; k < 3; k++)
        part(
          1,
          side * (0.054 + k * 0.007),
          0.206 + (k % 2) * 0.009,
          muzzle - 0.006 - k * 0.012,
          0.003,
          0.003,
          0.003,
          saddle,
        );
    }
    if ([1, 2, 3, 6, 7].includes(i))
      part(1, x, 0.34, 0.469, 0.029, 0.012, 0.011, bib ? cream : "bc8754");
    const ear = side < 0 ? 3 : 4;
    origins.push([side * 0.112 * size, h + 0.367 * size, 0.337 * size]);
    if (drop) {
      const end = i === 4 ? 0.102 : i === 0 ? 0.135 : 0.185;
      loft(
        ear,
        [
          [0.329, 0.408, 0.007, 0.01, 0.095 * side],
          [0.344, 0.388, 0.04, 0.065, 0.127 * side],
          [0.353, 0.342, 0.041, 0.08, 0.151 * side],
          [0.345, 0.272, 0.036, 0.084, 0.171 * side],
          [0.335, end + 0.029, 0.031, 0.059, 0.164 * side],
          [0.343, end, 0.002, 0.004, 0.156 * side],
        ],
        () => saddle,
        14,
        "down",
      );
    } else {
      const tip = i === 3 ? 0.564 : i === 5 ? 0.47 : 0.528;
      loft(
        ear,
        [
          [0.324, 0.343, 0.066, 0.061, 0.097 * side],
          [0.34, 0.394, 0.073, 0.047, 0.111 * side],
          [0.351, 0.43, 0.062, 0.036, 0.123 * side],
          [0.355, tip - 0.042, 0.04, 0.026, 0.136 * side],
          [i === 5 ? 0.407 : 0.356, tip - 0.01, 0.018, 0.013, 0.142 * side],
          [i === 5 ? 0.419 : 0.35, tip, 0.001, 0.001, 0.141 * side],
        ],
        (x, y, z, j) =>
          z > 0.367 && j > 0 && j < 4 ? peach : j >= 4 ? saddle : fur,
        16,
      );
    }
  }
  // Knee and ankle paths differ for forelegs and hindlegs.
  const lower = [];
  for (let k = 0; k < 4; k++) {
    const x = (k % 2 ? 1 : -1) * 0.099 * width,
      front = k < 2,
      z = (front ? 0.231 : -0.275) * length,
      d = h / size,
      b = 5 + k;
    origins.push([x * size, h, z * size]);
    lower.push([x * size, h * 0.43, (z + (front ? -0.014 : -0.035)) * size]);
    const sock = bib ? cream : fur;
    loft(
      b,
      [
        [z, 0.105, 0.003, 0.005, x],
        [z, 0.036, 0.066, front ? 0.083 : 0.107, x],
        [z, -d * 0.17, 0.071, front ? 0.081 : 0.109, x],
        [
          z + (front ? -0.021 : 0.043),
          -d * 0.33,
          0.056,
          front ? 0.062 : 0.076,
          x,
        ],
        [z + (front ? -0.027 : 0.035), -d * 0.45, 0.044, 0.051, x],
        [z + (front ? -0.015 : -0.021), -d * 0.6, 0.035, 0.04, x],
        [z + (front ? -0.009 : -0.062), -d * 0.72, 0.031, 0.037, x],
        [z + (front ? -0.004 : -0.044), -d * 0.84, 0.033, 0.032, x],
        [z + (front ? 0.008 : -0.03), -d * 0.95, 0.032, 0.029, x],
      ],
      (x, y) => (y < -d * 0.62 ? sock : fur),
      14,
      "down",
    );
    const foot = z + (front ? 0.026 : -0.011);
    part(b + 4, x, -d + 0.036, foot, 0.049, 0.035, 0.067, sock);
    if (!low)
      for (let j = -1; j <= 1; j++)
        part(
          b + 4,
          x + j * 0.026,
          -d + 0.022,
          foot + 0.043 - 0.007 * j * j,
          0.02,
          0.022,
          0.029,
          sock,
        );
    if (i === 4) part(b + 4, x, -d * 0.79, foot - 0.03, 0.063, 0.065, 0.063);
  }
  origins.push(...lower);
  const curl = i === 1 || i === 6;
  const tail = curl
    ? [
        [-0.35, 0.094, 0.046],
        [-0.43, 0.141, 0.064],
        [-0.486, 0.224, 0.077],
        [-0.477, 0.31, 0.074],
        [-0.41, 0.366, 0.07],
        [-0.318, 0.374, 0.059],
        [-0.241, 0.329, 0.052],
        [-0.222, 0.271, 0.041],
        [-0.237, 0.226, 0.004],
      ]
    : [
        [-0.35, 0.095, 0.054],
        [-0.45, 0.058, 0.055],
        [-0.528, -0.013, 0.055],
        [-0.604, -0.09, 0.047],
        [-0.682, -0.128, 0.037],
        [-0.761, -0.139, 0.026],
        [-0.827, -0.126, 0.002],
      ];
  if (i === 4)
    tail.splice(
      4,
      3,
      [-0.667, -0.117, 0.035],
      [-0.697, -0.13, 0.066],
      [-0.751, -0.14, 0.085],
      [-0.808, -0.15, 0.067],
      [-0.84, -0.156, 0.04],
      [-0.85, -0.157, 0.002],
    );
  loft(
    2,
    tail.map(([z, y, r]) => [
      z * length,
      i === 4 ? 0.18 - y : y,
      r,
      r * (i === 0 || i === 5 ? 1.6 : 1),
    ]),
    (x, y, z, j) => (j >= 5 && bib ? cream : fur),
  );
  if (i === 4) {
    for (let k = -2; k <= 2; k++)
      part(1, 0.054 * k, 0.424 - 0.011 * k * k, 0.379, 0.071, 0.069, 0.086);
  }
}
