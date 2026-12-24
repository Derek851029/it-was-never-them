import {
  PBRMaterial,
  type StandardMaterial,
  Scene,
  Texture,
  HDRCubeTexture,
} from "./babylon";

// The glTF loader raises every scene material's light limit on each
// import. Use the full sky, sun, interior, torch and pulse budget before
// the first draw. This avoids recompiling unchanged streets mid-walk.
export function worldMaterial<T extends PBRMaterial | StandardMaterial>(m: T) {
  m.maxSimultaneousLights = 5;
  return m;
}

export function environment(scene: Scene) {
  const map = new HDRCubeTexture(
    "/urban_alley_01_hdri.hdr",
    scene,
    128,
    false,
    true,
    false,
    false,
    () => {
      if (!scene.isDisposed) scene.environmentTexture = map;
    },
    (message) => console.warn(message),
  );
  const config = scene.imageProcessingConfiguration;
  config.toneMappingEnabled = true;
  config.exposure = 1.24;
  config.contrast = 1.12;
}

export function finish(
  scene: Scene,
  id: string,
  u: number,
  v: number,
  albedo = id + "_Diffuse",
) {
  const mat = worldMaterial(new PBRMaterial("district/" + id, scene));
  function map(name: string, color = false) {
    const tex = new Texture("/" + name + ".jpg", scene);
    tex.gammaSpace = color;
    tex.uScale = u;
    tex.vScale = v;
    tex.anisotropicFilteringLevel = 4;
    return tex;
  }
  mat.albedoTexture = map(albedo, true);
  mat.bumpTexture = map(id + "_nor_gl");
  mat.bumpTexture.level = 0.65;
  mat.invertNormalMapY = true;
  mat.metallicTexture = map(id + "_arm");
  mat.useAmbientOcclusionFromMetallicTextureRed = true;
  mat.useRoughnessFromMetallicTextureAlpha = false;
  mat.useRoughnessFromMetallicTextureGreen = true;
  mat.useMetallnessFromMetallicTextureBlue = true;
  mat.roughness = 1;
  mat.metallic = 0;
  return mat;
}
