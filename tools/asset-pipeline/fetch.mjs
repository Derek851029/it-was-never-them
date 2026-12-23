import fs from "node:fs";
import { createHash } from "node:crypto";
const url =
  "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_diff_1k.jpg";
const digest =
  "1aa5ce99f58a625c71d48cfc3e68b65ca85ccb00f39e045c0a928608a0ea25ed";
export async function road() {
  await texture("road", url, digest);
  for (const [name, hash] of Object.entries({
    concrete_wall_007:
      "1a5ff668a66e147d9fb795d8407ca67a144a1ca010779a5b8386137a4917a086",
    wood_floor_deck:
      "1f2c623e87b0ee905f6f4ec8664dd19b4b135207c96e86198ff2919770b47166",
  }))
    await texture(name, url.replaceAll("asphalt_02", name), hash);
}
async function texture(name, url, digest) {
  const local = "assets/source/" + name + ".jpg",
    target = "assets/processed/" + name + ".jpg";
  fs.mkdirSync("assets/source", { recursive: true });
  let data;
  if (fs.existsSync(local)) data = fs.readFileSync(local);
  else if (fs.existsSync(target)) data = fs.readFileSync(target);
  else {
    const response = await fetch(url, { redirect: "error" });
    if (!response.ok) throw Error(response.statusText);
    data = Buffer.from(await response.arrayBuffer());
  }
  if (
    data.readUInt16BE() !== 0xffd8 ||
    createHash("sha256").update(data).digest("hex") !== digest
  )
    throw Error("Invalid texture " + name);
  fs.writeFileSync(local, data);
  fs.writeFileSync(target, data);
}
