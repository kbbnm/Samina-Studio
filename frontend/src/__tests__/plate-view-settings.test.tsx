import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Color, MeshStandardMaterial } from "three";
import { I18nProvider } from "../i18n/context";
import { getProjectWorkspace } from "../project/workspace";
import { createProject } from "../project/document";
import { isNeutralPlateViewSettings, resolvePlateViewSettings } from "../project/plateViewSettings";
import { prepareViewTransparency, projectViewMaterial, reconcileViewTransparency } from "../components/plateViewMaterial";
import PlateViewSettings from "../studio/PlateViewSettings";

const plate = { widthMm: 256, heightMm: 256, materialSlots: [], recipeLibraryVersion: null,
  zBoundariesUm: [], stackingDirection: "bottom-to-top" as const, presets: { device: null, material: null, process: null } };

describe("plate view appearance", () => {
  beforeEach(() => {
    const workspace = getProjectWorkspace();
    workspace.project.getState().replace(createProject("view-project", "View", plate));
    workspace.ui.setState({ busy: false });
  });
  afterEach(cleanup);

  it("keeps legacy projects neutral and fully opaque", () => {
    expect(resolvePlateViewSettings(createProject("legacy", "Legacy", plate).plate)).toEqual({ color: "#ffffff", opacity: 1 });
    expect(isNeutralPlateViewSettings({ color: "#FFFFFF", opacity: 1 })).toBe(true);
    expect(isNeutralPlateViewSettings({ color: "#ffffff", opacity: .5 })).toBe(false);
    expect(isNeutralPlateViewSettings({ color: "#fffffe", opacity: 1 })).toBe(false);
  });

  it("edits plate appearance without a selected object and supports undo", async () => {
    render(<I18nProvider><PlateViewSettings /></I18nProvider>);
    const workspace = getProjectWorkspace();
    await act(async () => {
      fireEvent.change(screen.getByTestId("plate-view-color"), { target: { value: "#4488cc" } });
      fireEvent.blur(screen.getByTestId("plate-view-color"));
    });
    expect(workspace.project.getState().document.plate.viewSettings).toEqual({ color: "#4488cc", opacity: 1 });
    const opacity = screen.getByTestId("plate-view-opacity");
    await act(async () => {
      fireEvent.focus(opacity);
      fireEvent.change(opacity, { target: { value: "35" } });
      fireEvent.blur(opacity);
    });
    expect(workspace.project.getState().document.plate.viewSettings?.opacity).toBe(.35);
    act(() => workspace.project.getState().undo());
    expect(workspace.project.getState().document.plate.viewSettings?.opacity).toBe(1);
  });

  it("tints existing colors and alpha for a draw, then restores source material", () => {
    const material = new MeshStandardMaterial({ color: "#aaccff", opacity: .6, transparent: true });
    const original = material.color.clone();
    const restore = projectViewMaterial(material, { color: "#4488cc", opacity: .5 });
    expect(material.color.equals(original.clone().multiply(new Color("#4488cc")))).toBe(true);
    expect(material.opacity).toBe(.3);
    expect(material.depthWrite).toBe(true);
    restore();
    expect(material.color.equals(original)).toBe(true);
    expect(material.opacity).toBe(.6);
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(true);
  });

  it("places opaque source materials in the transparent render pass and restores flags", () => {
    const material = new MeshStandardMaterial();
    const initialVersion = material.version;
    const restore = prepareViewTransparency(material);
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.version).toBe(initialVersion + 1);
    restore();
    expect(material.transparent).toBe(false);
    expect(material.depthWrite).toBe(true);
    expect(material.version).toBe(initialVersion + 2);
  });

  it("retains shader preparation across frames, reconciles replaced materials and restores on opaque view", () => {
    const first = new MeshStandardMaterial();
    const replacement = new MeshStandardMaterial();
    const prepared = new Map();
    reconcileViewTransparency(prepared, new Set([first]));
    expect(first.version).toBe(1);
    reconcileViewTransparency(prepared, new Set([first]));
    expect(first.version).toBe(1);
    reconcileViewTransparency(prepared, new Set([replacement]));
    expect(first.transparent).toBe(false);
    expect(first.version).toBe(2);
    expect(replacement.version).toBe(1);
    reconcileViewTransparency(prepared, new Set());
    expect(replacement.transparent).toBe(false);
    expect(replacement.version).toBe(2);
    expect(prepared.size).toBe(0);
  });

  it("preserves an already transparent material without requesting redundant shader updates", () => {
    const material = new MeshStandardMaterial({ transparent: true });
    const initialVersion = material.version;
    const restore = prepareViewTransparency(material);
    expect(material.version).toBe(initialVersion);
    expect(material.depthWrite).toBe(false);
    restore();
    restore();
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(true);
    expect(material.version).toBe(initialVersion);
  });

  it("keeps draw projection independent of transparency preparation", () => {
    const material = new MeshStandardMaterial();
    const restore = projectViewMaterial(material, { color: "#ffffff", opacity: .25 });
    expect(material.opacity).toBe(.25);
    expect(material.transparent).toBe(false);
    expect(material.depthWrite).toBe(true);
    expect(material.version).toBe(0);
    restore();
    expect(material.opacity).toBe(1);
  });

  it("rejects opacity outside its range and disables controls while busy", () => {
    render(<I18nProvider><PlateViewSettings /></I18nProvider>);
    const workspace = getProjectWorkspace();
    const opacity = screen.getByTestId("plate-view-opacity");
    fireEvent.change(opacity, { target: { value: "150" } });
    fireEvent.blur(opacity);
    expect(workspace.project.getState().document.plate.viewSettings).toBeUndefined();
    act(() => workspace.ui.setState({ busy: true }));
    expect(opacity).toBeDisabled();
    expect(screen.getByTestId("plate-view-color")).toBeDisabled();
  });
});
