import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, Group, Mesh, type Material } from "three";
import type { PlatePlan } from "../project/types";
import { isNeutralPlateViewSettings } from "../project/plateViewSettings";
import { projectViewMaterial, reconcileViewTransparency } from "./plateViewMaterial";

/** Shared by single-object and whole-plate representations, including late GLBs. */
export default function PlateViewAppearance({ view, children }: {
  view: NonNullable<PlatePlan["viewSettings"]>;
  children: ReactNode;
}) {
  const group = useRef<Group>(null);
  const tint = useMemo(() => new Color(view.color), [view.color]);
  const currentView = useRef({ color: tint, opacity: view.opacity });
  currentView.current = { color: tint, opacity: view.opacity };
  const neutral = useRef(isNeutralPlateViewSettings(view));
  neutral.current = isNeutralPlateViewSettings(view);
  const installed = useRef(new Map<Mesh, () => void>());
  const transparency = useRef(new Map<Material, () => void>());
  const presentMaterials = useRef(new Set<Material>());
  const invalidate = useThree(s => s.invalidate);
  useEffect(() => { invalidate(); }, [view.color, view.opacity, invalidate]);
  useFrame(() => {
    presentMaterials.current.clear();
    if (neutral.current) {
      reconcileViewTransparency(transparency.current, presentMaterials.current);
      installed.current.forEach(remove => remove());
      installed.current.clear();
      return;
    }
    group.current?.traverse(object => {
      if (!(object instanceof Mesh)) return;
      if (currentView.current.opacity < 1) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => {
          presentMaterials.current.add(material);
        });
      }
      if (installed.current.has(object)) return;
      const before = object.onBeforeRender;
      const after = object.onAfterRender;
      let restore: (() => void) | undefined;
      const projectedBefore: Mesh["onBeforeRender"] = function (this: Mesh, ...args) {
        before.apply(this, args);
        restore?.();
        restore = projectViewMaterial(args[4], currentView.current);
      };
      const projectedAfter: Mesh["onAfterRender"] = function (this: Mesh, ...args) {
        restore?.();
        restore = undefined;
        after.apply(this, args);
      };
      object.onBeforeRender = projectedBefore;
      object.onAfterRender = projectedAfter;
      installed.current.set(object, () => {
        restore?.();
        if (object.onBeforeRender === projectedBefore) object.onBeforeRender = before;
        if (object.onAfterRender === projectedAfter) object.onAfterRender = after;
      });
    });
    // Prepare once before render-list construction. Stable materials retain their
    // transparent shader across frames; removed/replaced materials are restored.
    reconcileViewTransparency(transparency.current, presentMaterials.current);
    for (const [object, remove] of installed.current) {
      let parent = object.parent;
      while (parent && parent !== group.current) parent = parent.parent;
      if (!parent) { remove(); installed.current.delete(object); }
    }
  });
  useEffect(() => {
    const callbacks = installed.current;
    const materials = transparency.current;
    return () => {
      callbacks.forEach(remove => remove()); callbacks.clear();
      materials.forEach(restore => restore()); materials.clear();
    };
  }, []);
  return <group ref={group}>{children}</group>;
}
