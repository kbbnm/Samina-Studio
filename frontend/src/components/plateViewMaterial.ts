import { Color, type Material } from "three";

/** Set before Three builds render lists, so translucent objects sort correctly. */
export function prepareViewTransparency(material: Material): () => void {
  const { transparent, depthWrite } = material;
  material.transparent = true;
  material.depthWrite = false;
  if (!transparent) material.needsUpdate = true;
  return () => {
    const shaderChanged = material.transparent !== transparent;
    material.transparent = transparent;
    material.depthWrite = depthWrite;
    if (shaderChanged) material.needsUpdate = true;
  };
}

/** Keep shader preparation stable until a material leaves the translucent view. */
export function reconcileViewTransparency(prepared: Map<Material, () => void>, present: ReadonlySet<Material>): void {
  for (const [material, restore] of prepared) {
    if (!present.has(material)) { restore(); prepared.delete(material); }
  }
  for (const material of present) {
    if (!prepared.has(material)) prepared.set(material, prepareViewTransparency(material));
  }
}

/** Apply only for this draw. Never persist a display tint in cached GLTF colors. */
export function projectViewMaterial(material: Material, view: { color: string | Color; opacity: number }): () => void {
  const colored = material as Material & { color?: Color };
  const originalColor = colored.color?.clone();
  const { opacity } = material;
  colored.color?.multiply(view.color instanceof Color ? view.color : new Color(view.color));
  material.opacity *= view.opacity;
  return () => {
    if (originalColor) colored.color?.copy(originalColor);
    material.opacity = opacity;
  };
}
