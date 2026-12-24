// Measure the baked skin in metres, independently of joint pivot height.
// Reports signed millimetres. Aerial phases are expected for Run.
import { NodeIO } from "@gltf-transform/core";
import { mat4 } from "gl-matrix";
import registry from "../../assets/processed/registry.json" with { type: "json" };
if (process.argv.includes("--live")) {
  await (await import("./contacts.mjs")).contacts();
} else {
  const io = new NodeIO();
  const rows = [];
  for (const item of registry)
    for (const file of [item.model, item.lod]) {
      const doc = await io.read("assets/processed" + file);
      const root = doc.getRoot(),
        skin = root.listSkins()[0],
        joints = skin.listJoints();
      const bind = joints.map((_, i) =>
        skin.getInverseBindMatrices().getElement(i, []),
      );
      const mesh = root
        .listNodes()
        .find((n) => n.getName() === "coat")
        .getMesh()
        .listPrimitives()[0];
      const [xyz, indices, weights] = ["POSITION", "JOINTS_0", "WEIGHTS_0"].map(
        (k) => {
          const a = mesh.getAttribute(k);
          if (!a.getNormalized()) return a.getArray();
          return Float32Array.from(
            { length: a.getCount() * 4 },
            (_, j) => a.getElement(Math.floor(j / 4), [])[j % 4],
          );
        },
      );
      const row = { file };
      for (const clip of root.listAnimations()) {
        const channels = clip.listChannels();
        const lows = [];
        const samples = channels[0].getSampler().getInput().getCount();
        for (let frame = 0; frame < samples; frame++) {
          for (const ch of channels) {
            const n = ch.getTargetNode(),
              v = ch.getSampler().getOutput().getElement(frame, []);
            if (ch.getTargetPath() === "translation") n.setTranslation(v);
            else n.setRotation(v);
          }
          const matrices = joints.map((joint, i) =>
            mat4.multiply([], joint.getWorldMatrix(), bind[i]),
          );
          let lowest = Infinity;
          for (let j = 0, base = 0; j < xyz.length; j += 3, base += 4) {
            let y = 0;
            for (let l = base; l < base + 4; l++) {
              if (!weights[l]) continue;
              const m = matrices[indices[l]];
              y +=
                weights[l] *
                (m[1] * xyz[j] + m[5] * xyz[j + 1] + m[9] * xyz[j + 2] + m[13]);
            }
            lowest = Math.min(lowest, y);
          }
          if (!Number.isFinite(lowest))
            throw Error(file + " " + clip.getName());
          lows.push(lowest * 1000);
        }
        row[clip.getName()] = [Math.min(...lows), Math.max(...lows)].map((v) =>
          Number(v.toFixed(1)),
        );
      }
      rows.push(row);
    }
  console.log(JSON.stringify(rows, null, 2));
}
