import type { PlatePlan } from "./types";

/** sRGB #RRGGBB tint; unit opacity. White is a neutral multiplier. */
export const DEFAULT_PLATE_VIEW_SETTINGS = Object.freeze({ color: "#ffffff", opacity: 1 });

export function resolvePlateViewSettings(plate: PlatePlan) {
  return plate.viewSettings ?? DEFAULT_PLATE_VIEW_SETTINGS;
}

export function isNeutralPlateViewSettings(view: NonNullable<PlatePlan["viewSettings"]>): boolean {
  return view.opacity === 1 && view.color.toLowerCase() === "#ffffff";
}
