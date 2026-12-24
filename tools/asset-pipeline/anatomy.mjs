// Metres per unit, then joint centres in the breed's sculpt space (Y up, Z forward).
// Segment lengths, paw paths and skin masks are derived from these same stations.
const profile = (
  source,
  scale,
  front,
  rear,
  neck,
  head,
  tail,
  shoulder,
  knee,
  track,
  walk,
  run,
  coat,
  roughness,
  parts,
  flex,
) => ({
  source,
  scale,
  landmarks: { front, rear, neck, head, tail, shoulder, knee, track },
  // Keep opposing feet apart as the hind foot draws forward under the belly.
  // Reserve space for both pads and the short interval after toe-off.
  stride: {
    walk,
    run,
    runSupport: Math.min(0.32, (front - rear - 0.209) / run),
  },
  coat,
  roughness,
  parts,
  flex,
});
export const anatomy = [
  profile(
    "6ff3",
    0.79,
    0.36,
    -0.45,
    0.34,
    0.545,
    -0.51,
    0.59,
    0.31,
    0.14,
    1.12,
    2.14,
    "feather",
    0.89,
    [2, 0],
    0.041,
  ),
  profile(
    "9abf",
    0.63,
    0.29,
    -0.334,
    0.27,
    0.445,
    -0.32,
    0.56,
    0.3,
    0.103,
    1.01,
    1.98,
    "plush",
    0.84,
    [0],
    0.038,
  ),
  profile(
    "9abf",
    0.72,
    0.31,
    -0.36,
    0.29,
    0.49,
    -0.35,
    0.625,
    0.34,
    0.088,
    1.22,
    2.28,
    "smooth",
    0.72,
    [0],
    0.062,
  ),
  profile(
    "9abf",
    0.47,
    0.407,
    -0.473,
    0.38,
    0.6,
    -0.45,
    0.394,
    0.205,
    0.127,
    0.7,
    1.4,
    "breeches",
    0.81,
    [0],
    0.042,
  ),
  profile(
    "6ff3",
    0.48,
    0.325,
    -0.39,
    0.32,
    0.49,
    -0.45,
    0.61,
    0.325,
    0.121,
    1.1,
    2.14,
    "curl",
    0.94,
    [2, 0],
    0.055,
  ),
  profile(
    "9abf",
    0.74,
    0.314,
    -0.36,
    0.29,
    0.495,
    -0.36,
    0.589,
    0.321,
    0.101,
    1.15,
    2.24,
    "ruff",
    0.9,
    [0],
    0.06,
  ),
  profile(
    "9abf",
    0.8,
    0.307,
    -0.354,
    0.29,
    0.48,
    -0.34,
    0.58,
    0.31,
    0.115,
    1.13,
    2.17,
    "dense",
    0.9,
    [0],
    0.049,
  ),
  profile(
    "6ff3",
    0.795,
    0.36,
    -0.433,
    0.345,
    0.54,
    -0.5,
    0.58,
    0.31,
    0.15,
    1.07,
    2.05,
    "otter",
    0.66,
    [2, 0],
    0.036,
  ),
  profile(
    "0ab14",
    0.36,
    0.414,
    -0.425,
    0.36,
    0.59,
    -0.43,
    0.56,
    0.292,
    0.076,
    1.15,
    2.34,
    "tabby",
    0.83,
    [1, 0],
    0.116,
  ),
];
export const smooth = (x, a, b) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bell = (t, c, r) => Math.exp(-(((t - c) / r) ** 2));
function feline(part, X, Y, Z) {
  if (!part) {
    const dx = X - 3.699,
      dz = Z - 2.06;
    const x = ((0.433 * dx - 0.901 * dz) * 96) / 481;
    const lateral = (Math.abs(x) - 0.058) * 0.75;
    return [
      Math.sign(x) * (0.063 + lateral),
      0.815 + (Y - 4.291) * 0.135,
      0.783 + (0.901 * dx + 0.433 * dz) * 0.153 - 0.49 * lateral,
    ];
  }
  const x = (0.433 * X - 0.901 * (Z + 15) - 9.2) / 481,
    y = (15.21 - Y) / 481,
    z = (-0.901 * X - 0.433 * (Z + 15)) / 481;
  const scapula = bell(z, 0.29, 0.13) * bell(y, 0.61, 0.136),
    tail = smooth(-z, 0.49, 1.04);
  return [
    x * (1 + 0.09 * scapula - 0.1 * bell(z, 0, 0.21)) + 0.147 * tail * tail,
    y + 0.025 * scapula + 0.156 * tail ** 3,
    z + 0.05 * tail ** 2,
  ];
}
// Bend each cross section along a circular arc, including rotation of its
// normal plane. Keep the connection to the pelvis independent of tail pose.
function spitz(i, part, X, Y, Z, tailWeight) {
  const x = X / 83,
    y = Y / 83,
    z = (Z + 0.1) / 83,
    a = Math.abs(x),
    ear = smooth(y, 0.87, 0.997) * smooth(a, 0.041, 0.1);
  const muzzle = smooth(z, 0.55, 0.74),
    cheek = bell(z, 0.51, 0.12) * bell(y, 0.765, 0.11);
  const leg = smooth(y, 0, 0.36),
    rib = bell(z, 0.16, 0.23) * bell(y, 0.51, 0.19),
    haunch = bell(z, -0.22, 0.146) * bell(y, 0.51, 0.21);
  const [stretch, rise, edge, bend, len, diameter] = {
    1: [1, 0, 0.012, 4.96, 0.632, 0.97],
    2: [1.075, 0.073, 0.049, 0.66, 0.57, 0.47],
    3: [1.42, -0.143, 0.08, 0.51, 0.221, 0.98],
    5: [1.08, 0.037, -0.008, -0.78, 0.64, 1.02],
    6: [1.06, 0.021, 0.014, 0.92, 0.57, 1.17],
  }[i];
  let width = 1,
    along = z * stretch,
    up = y + rise * leg + edge * ear;
  switch (i) {
    case 1:
      width += 0.146 * cheek - 0.13 * muzzle + 0.054 * rib;
      up += 0.018 * cheek;
      break;
    case 2:
      width =
        0.85 - 0.17 * bell(z, -0.044, 0.16) * leg + 0.08 * rib - 0.12 * muzzle;
      along += 0.066 * muzzle;
      up +=
        0.063 * bell(z, -0.071, 0.18) * bell(y, 0.348, 0.168) - 0.032 * muzzle;
      break;
    case 3:
      width = 1.21 + 0.233 * haunch + 0.19 * ear + 0.11 * rib;
      up += 0.141 * smooth(y, 0.42, 0.89) + 0.042 * haunch;
      along -= 0.113 * muzzle + 0.063 * haunch;
      break;
    case 5:
      width = 0.94 + 0.18 * rib + 0.11 * haunch + 0.23 * ear - 0.13 * cheek;
      // Fold just the upper third of the ear forwards, keep the helix wide.
      along += 0.087 * muzzle + 0.063 * ear + 0.067 * smooth(y, 0.924, 0.984);
      up -= 0.022 * smooth(y, 0.941, 0.984);
      width += -0.099 * ear;
      up += 0.018 * ear - 0.045 * bell(z, 0.305, 0.11) * bell(y, 0.437, 0.11);
      break;
    case 6:
      width = 1.015 + 0.156 * rib + 0.117 * cheek - 0.098 * muzzle;
      up += 0.035 * bell(z, 0.17, 0.18) * leg - 0.018 * muzzle;
      up -=
        0.024 *
        smooth(y, 0.73, 0.77) *
        smooth(z, 0.63, 0.555) *
        smooth(z, 0.468, 0.551) *
        smooth(y, 0.84, 0.785);
      width += 0.075 * bell(y, 0.87, 0.06) * smooth(z, 0.376, 0.565);
      along += 0.088 * muzzle;
      break;
  }
  const q = tailWeight * smooth(-z, 0.3, 0.392);
  const t = Math.max(0, (-z - 0.309) / 0.326),
    phi = bend * t,
    offset = (y - (0.672 - 0.055 * smooth(t, 0, 0.57))) * diameter;
  return [
    x * ((1 - q) * width + q * diameter) + (i === 1 ? 0.077 : 0) * q * t,
    up +
      q *
        (0.68 +
          rise +
          (len * (1 - Math.cos(phi))) / bend +
          offset * Math.cos(phi) -
          up),
    along +
      q *
        (-0.309 * stretch -
          (len * Math.sin(phi)) / bend +
          offset * Math.sin(phi) -
          along),
  ];
}
function dropEar(i, part, X, Y, Z) {
  // Shorten the source whisker tips without dragging the muzzle pads.
  const whisker =
    smooth(Math.abs(X), 2.36, 4.25) *
    smooth(-Y, 21.9, 23.2) *
    smooth(Z, 24.4, 22.8);
  X += (Math.sign(X) * 2.3 - X) * whisker * 0.65;
  Y += (-23.6 - Y) * whisker * 0.7;
  Z += (22.65 - Z) * whisker * 0.81;
  let x = X / 33,
    y = Z / 33,
    z = (4.4 - Y) / 33;
  const gold = i === 0,
    curl = i === 4,
    head = smooth(z, 0.324, 0.6) * smooth(y, 0.437, 0.642),
    a = Math.abs(x);
  const ear = smooth(a, 0.134, 0.222) * head,
    leg = smooth(y, 0, 0.34),
    muzzle = smooth(z, 0.67, 0.924);
  const muscle = bell(z, 0.221, 0.24) * bell(y, 0.51, 0.18),
    rump = bell(z, -0.32, 0.21) * bell(y, 0.54, 0.18);
  const crest = smooth(y, 0.84, 1),
    t = smooth(-z, 0.52, 0.906);
  if (part === 0) {
    x = (x - Math.sign(x) * 0.086) * 0.76 + Math.sign(x) * 0.086;
    y = (y - 0.82) * 0.76 + 0.82;
    z -= 0.019;
  }
  const width = curl
    ? 0.736 +
      0.24 * ear +
      0.175 * crest +
      0.098 * bell(y, 0.14, 0.075) -
      0.098 * muzzle
    : gold
      ? 0.864 - 0.097 * head + 0.12 * ear + 0.06 * muscle - 0.046 * muzzle
      : 0.955 + 0.13 * muscle + 0.068 * rump + 0.066 * head + 0.07 * muzzle;
  const rise = curl ? 0.061 : gold ? 0.037 : 0.018;
  return [
    x * (width + (curl ? 0.55 : 0.26) * t),
    y +
      rise * leg -
      (gold ? 0.123 : curl ? 0.109 : 0.069) * ear +
      (curl ? 0.085 : -0.043) * crest -
      (0.058 * muscle + 0.034 * rump) * (i === 7 ? 1 : 0.42) +
      t * (curl ? 0.31 : gold ? -0.227 : -0.131),
    z * (curl ? 0.855 : gold ? 1 : 0.971) +
      head * (z - 0.581) * (curl ? 0.22 : gold ? 0.11 : -0.095) -
      t * (curl ? -0.137 : gold ? 0.17 : 0.115),
  ];
}
export const sculpt = [
  dropEar,
  spitz,
  spitz,
  spitz,
  dropEar,
  spitz,
  spitz,
  dropEar,
  (_, ...args) => feline(...args),
];
