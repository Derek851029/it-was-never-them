// Compare reversible vertex/animation blocks, without rewriting shipped assets.
// Index topology, GLB framing and image payloads are outside this sample.
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import { NodeIO } from "@gltf-transform/core";
import { gzipSync } from "node:zlib";
import assert from "node:assert/strict";
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO();
for (const asset of ["pet0", "far0", "resident0", "bed"]) {
  const root = (await io.read("assets/processed/" + asset + ".glb")).getRoot();
  const buffers = [],
    packed = [];
  let decodeMs = 0;
  for (const a of root.listAccessors()) {
    const value = a.getArray();
    const stride = value.byteLength / a.getCount();
    if (stride % 4 || stride > 256 || a.getType() === "SCALAR") continue;
    const src = new Uint8Array(
      value.buffer,
      value.byteOffset,
      value.byteLength,
    );
    const compressed = MeshoptEncoder.encodeGltfBuffer(
      src,
      a.getCount(),
      stride,
      "ATTRIBUTES",
    );
    const out = new Uint8Array(src.length);
    const start = performance.now();
    MeshoptDecoder.decodeGltfBuffer(
      out,
      a.getCount(),
      stride,
      compressed,
      "ATTRIBUTES",
    );
    decodeMs += performance.now() - start;
    assert.deepEqual(src, out);
    buffers.push(src);
    packed.push(compressed);
  }
  const measure = (arrays) => {
    const bytes = Buffer.concat(arrays);
    return [bytes.length, gzipSync(bytes).length];
  };
  console.log(
    JSON.stringify({
      asset,
      count: buffers.length,
      raw: measure(buffers),
      meshopt: measure(packed),
      decodeMs,
    }),
  );
}
