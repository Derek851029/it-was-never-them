import fs from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
// Edits only. All PCM originates in the eight Sound masters.
const cuts = {
  dog: { bark: [0.08, 0.8], bark2: [1.18, 1.86], whimper: [2.65, 3.5] },
  cat: { meow: [0, 0.98], meow2: [1.1, 2.05] },
  foley: {
    pant: [2.02, 3.92],
    crunch: [6.4, 7.83],
    wood: [9.94, 10.4],
    wood2: [10.46, 10.93],
    latch: [11.97, 12.49],
    door: [14.03, 14.88],
  },
  steps: {
    street: [0.18, 0.78],
    street2: [0.87, 1.38],
    tile: [3.96, 4.4],
    tile2: [4.49, 4.88],
  },
  interior: {
    hinge: [0, 1.72],
    knock: [2.02, 3.25],
    chair: [4.02, 4.77],
    scrape: [5.01, 6],
  },
  creature: { change: [0, 3.08], hunt: [3.04, 5.14] },
  weather: { traffic: [1.65, 8], rain: [10.7, 17.4] },
  wind: { wind: [0.1, 7.88] },
};
const bank = "assets/processed/foley.wav",
  index = "packages/content/foley.json",
  hz = 24000;
const hash = (b) => createHash("sha256").update(b).digest("hex");
function edit() {
  let length = 0;
  const samples = [],
    clips = {},
    sources = {};
  for (const [file, sections] of Object.entries(cuts)) {
    const wave = fs.readFileSync("assets/source/phase7/" + file + ".wav");
    sources[file] = hash(wave);
    assert.equal(wave.readUInt32LE(24), 48000);
    assert.equal(wave.readUInt16LE(22), 2);
    assert.equal(wave.readUInt16LE(34), 16);
    const offset = wave.indexOf("data") + 8;
    assert(offset >= 44);
    for (const [name, [start, end]] of Object.entries(sections)) {
      const pcm = Float32Array.from(
        { length: Math.round((end - start) * hz) },
        (_, i) => {
          const p = offset + (Math.round(start * hz) + i) * 8;
          return (
            (wave.readInt16LE(p) +
              wave.readInt16LE(p + 2) +
              wave.readInt16LE(p + 4) +
              wave.readInt16LE(p + 6)) /
            4
          );
        },
      );
      const loop = file === "weather" || file === "wind",
        fade = loop ? 3600 : 210,
        n = pcm.length - (loop ? fade : 0);
      for (let i = 0; i < fade; i++) {
        if (loop) pcm[i] = (pcm[i] * i) / fade + pcm[n + i] * (1 - i / fade);
        else {
          pcm[i] *= i / fade;
          pcm[n - 1 - i] *= i / fade;
        }
      }
      const peak = pcm.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
      assert(peak > 1);
      clips[name] = [length / hz, n / hz];
      const chunk = Buffer.alloc(n * 2);
      for (let i = 0; i < n; i++)
        chunk.writeInt16LE(Math.round((pcm[i] * 24000) / peak), 2 * i);
      samples.push(chunk);
      length += n;
    }
  }
  const header = Buffer.alloc(44);
  header.write("RIFF");
  header.writeUInt32LE(36 + length * 2, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(hz, 24);
  header.writeUInt32LE(hz * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(length * 2, 40);
  const wav = Buffer.concat([header, ...samples]);
  fs.writeFileSync(bank, wav);
  fs.writeFileSync(
    index,
    JSON.stringify({ sources, clips, sha256: hash(wav) }, null, 2) + "\n",
  );
}
export function checkFoley() {
  const wav = fs.readFileSync(bank),
    manifest = JSON.parse(fs.readFileSync(index));
  assert.equal(manifest.sha256, hash(wav));
  assert.equal(wav.readUInt32LE(24), hz);
  let pos = 0;
  for (const key of Object.values(cuts).flatMap((c) => Object.keys(c))) {
    const [at, duration] = manifest.clips[key];
    assert.equal(Math.round(at * hz), pos);
    const frames = Math.round(duration * hz);
    assert(frames > 5000);
    assert(wav.subarray(44 + pos * 2, 44 + (pos + frames) * 2).some((x) => x));
    pos += frames;
  }
  assert.equal(44 + pos * 2, wav.length);
}
if (process.argv[2] === "edit-foley") {
  edit();
  checkFoley();
}
