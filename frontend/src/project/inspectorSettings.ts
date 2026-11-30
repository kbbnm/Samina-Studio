import type { ObjectConverterSettings } from "./converterSettings";
import type { ObjectDocument, PlatePlan } from "./types";

const COLOR_DEFAULTS = {
  enable_cleanup: true,
  use_lut_constrained: false,
  auto_dynamic_range: false,
};

export type ColorSettingKey = keyof typeof COLOR_DEFAULTS;
export type ColorSettings = Record<ColorSettingKey, boolean>;
export const COLOR_SETTING_KEYS = Object.keys(COLOR_DEFAULTS) as ColorSettingKey[];

export function getColorOverrides(object?: ObjectDocument): Partial<ColorSettings> {
  const settings = object?.converterSettings;
  if (!settings) return {};
  if (settings.colorOverrides !== undefined) return { ...settings.colorOverrides };
  const overrides = { ...COLOR_DEFAULTS };
  for (const key of COLOR_SETTING_KEYS) {
    const value = settings.base[key];
    if (value !== undefined) overrides[key] = value;
  }
  return overrides;
}

export function resolveColorSettings(plate: PlatePlan, object?: ObjectDocument): ColorSettings {
  return { ...COLOR_DEFAULTS, ...plate.colorDefaults, ...getColorOverrides(object) };
}

export function withColorOverrides<T extends Pick<ObjectConverterSettings, "base" | "colorOverrides">>(
  settings: T,
  overrides: Partial<ColorSettings>,
): T {
  const base = { ...settings.base };
  for (const key of COLOR_SETTING_KEYS) delete base[key];
  return { ...settings, base, colorOverrides: overrides };
}

/** A confirmed capture sees the effective recipe; unchanged inherited fields stay inherited. */
export function captureObjectColorSettings<T extends Pick<ObjectConverterSettings, "base" | "colorOverrides">>(
  captured: T,
  plate: PlatePlan,
  object: ObjectDocument,
): T {
  if (object.converterSettings?.colorOverrides === undefined) return captured;
  const previous = resolveColorSettings(plate, object);
  const overrides = getColorOverrides(object);
  for (const key of COLOR_SETTING_KEYS) {
    const value = captured.base[key];
    if (value !== undefined && value !== previous[key]) overrides[key] = value;
  }
  return withColorOverrides(captured, overrides);
}

export function validateColorSettings(settings: Partial<ColorSettings> | undefined): void {
  if (settings === undefined) return;
  if (!settings || typeof settings !== "object" || Array.isArray(settings) ||
      Object.entries(settings).some(([key, value]) => !Object.hasOwn(COLOR_DEFAULTS, key) || typeof value !== "boolean")) {
    throw new Error("Invalid inspector color settings");
  }
}
