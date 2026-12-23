import { crc32, deflateSync } from "node:zlib";
// Seamless fine guard hairs. Keep a single channel, tint with the mesh's breed mask.
export function coatTexture() {
  const size = 128,
    line = size + 1,
    raw = Buffer.alloc(size * line);
  let state = 887;
  const rand = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) raw[y * line + x + 1] = 227 + rand() * 26;
  for (let j = 0; j < 3900; j++) {
    const x = rand() * size,
      y = Math.floor(rand() * size),
      slope = rand() * 0.5 - 0.25,
      len = 4 + rand() * 13,
      tone = rand() > 0.43 ? 255 : 160 + rand() * 60;
    for (let k = 0; k < len; k++) {
      const index =
        ((y + k) % size) * line +
        1 +
        ((Math.floor(x + slope * k) + size) % size);
      raw[index] += (tone - raw[index]) * 0.78 * Math.sin((k * Math.PI) / len);
    }
  }
  function word(n) {
    const b = Buffer.alloc(4);
    b.writeUInt32BE(n);
    return b;
  }
  function chunk(name, data) {
    const b = Buffer.concat([Buffer.from(name), data]);
    return Buffer.concat([word(data.length), b, word(crc32(b))]);
  }
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk(
      "IHDR",
      Buffer.concat([word(size), word(size), Buffer.from([8, 0, 0, 0, 0])]),
    ),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
