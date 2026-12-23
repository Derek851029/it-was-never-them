import { NodeIO } from "@gltf-transform/core";
import { prune, dedup, cloneDocument } from "@gltf-transform/functions";
import sharp from "sharp";
import { validateRig } from "./imports.mjs";
const io = new NodeIO();
export const source = ["f465", "8ec8f8", "0cb49"];
const bone = (n) => n.getName().replace(/_\d+$/, "");
export async function people() {
  const library = await Promise.all(
    source.map((id) => io.read("assets/source/" + id + ".glb")),
  );
  for (let i = 0; i < 4; i++) {
    const senior = i % 2 === 1;
    const doc = cloneDocument(library[Number(senior)]),
      r = doc.getRoot(),
      buffer = r.listBuffers()[0];
    const targets = new Map(
      r
        .listSkins()[0]
        .listJoints()
        .map((n) => [bone(n), n]),
    );
    for (const anim of r.listAnimations()) anim.dispose();
    for (const [index, name] of ["Walk", "Idle", "Talk"].entries()) {
      const clip = doc.createAnimation(name);
      const relaxed = index === 1 && !senior;
      const src = library[relaxed ? 2 : index].getRoot().listAnimations()[0];
      for (const c of src.listChannels()) {
        const key = bone(c.getTargetNode()),
          target = targets.get(key);
        if (!target) continue;
        const path = c.getTargetPath();
        if (path === "translation" && key !== "mixamorig:Hips") continue;
        const base = c.getSampler(),
          input = base.getInput(),
          output = base.getOutput();
        const copy = (a, array) =>
          doc
            .createAccessor()
            .setBuffer(buffer)
            .setType(a.getType())
            .setArray(array);
        const samples = output.getArray().slice();
        if (path === "translation") {
          // Original walk covers 1.62 m. Remove forward displacement and lateral
          // drift. AI owns world translation. Preserve vertical weight transfer.
          const rise =
            target.getTranslation()[1] / c.getTargetNode().getTranslation()[1];
          for (let j = 0; j < samples.length; j += 3) {
            const t = j / (samples.length - 3);
            if (!index) {
              samples[j] -= t * (samples[samples.length - 3] - samples[0]);
              samples[j + 2] = target.getTranslation()[2];
            }
            samples[j + 1] *= rise;
          }
        }
        if (relaxed) {
          // Retain the standing weight shift and reduce the conversational gesture.
          const size = output.getElementSize();
          for (let k = size; k < samples.length; k++)
            samples[k] =
              samples[k % size] + (samples[k] - samples[k % size]) * 0.16;
          if (path === "rotation")
            for (let j = 0; j < samples.length; j += 4) {
              const length = Math.hypot(...samples.subarray(j, j + 4));
              for (let k = 0; k < 4; k++) samples[j + k] /= length;
            }
        }
        const hold = input.getCount() === 1;
        const sampler = doc
          .createAnimationSampler()
          .setInput(
            copy(
              input,
              hold
                ? new Float32Array([
                    0,
                    src.listSamplers()[0].getInput().getMax([])[0],
                  ])
                : input.getArray(),
            ),
          )
          .setOutput(
            copy(
              output,
              hold ? new Float32Array([...samples, ...samples]) : samples,
            ),
          );
        clip
          .addSampler(sampler)
          .addChannel(
            doc
              .createAnimationChannel()
              .setSampler(sampler)
              .setTargetNode(target)
              .setTargetPath(path),
          );
      }
    }
    for (const tex of r.listTextures()) {
      const img = sharp(tex.getImage()).resize({
        width: 1024,
        height: 1024,
        fit: "inside",
        withoutEnlargement: true,
      });
      tex
        .setImage(await img.jpeg({ quality: 90 }).toBuffer())
        .setMimeType("image/jpeg");
    }
    for (const [part, m] of r.listMeshes().entries())
      for (const p of m.listPrimitives()) {
        const pos = p.getAttribute("POSITION");
        const colors = new Float32Array(pos.getCount() * 3).fill(1);
        for (let k = 0; k < pos.getCount(); k++) {
          const [x, y] = pos.getElement(k, []);
          if (i === 2 && y > 12 && y < 127 && !(Math.abs(x) > 22 && y < 95))
            colors.set(y < 86 ? [0.21, 0.24, 0.32] : [0.34, 0.57, 0.53], 3 * k);
          if (i === 3 && part === 0) colors.set([1, 0.51, 0.37], 3 * k);
        }
        p.setAttribute(
          "COLOR_0",
          doc
            .createAccessor()
            .setBuffer(buffer)
            .setType("VEC3")
            .setArray(colors),
        );
      }
    await doc.transform(prune(), dedup());
    await io.write("assets/processed/resident" + i + ".glb", doc);
  }
}
export async function validatePeople() {
  for (let i = 0; i < 4; i++) {
    const root = (
      await io.read("assets/processed/resident" + i + ".glb")
    ).getRoot();
    validateRig(
      root,
      { head: i % 2 ? "mixamorig:Head_00" : "mixamorig:Head_06" },
      ["Walk", "Idle", "Talk"],
    );
  }
}
