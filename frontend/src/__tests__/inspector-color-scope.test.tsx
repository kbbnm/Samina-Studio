import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StructureMode, ColorMode } from "../api/types";
import AdvancedSettings from "../components/sections/AdvancedSettings";
import { useConverterStore } from "../stores/converter";

afterEach(cleanup);

describe("inspector scoped color fields", () => {
  it("renders effective field values, sources and restores only explicit overrides", () => {
    const onChange = vi.fn();
    useConverterStore.setState({ enable_cleanup: false, use_lut_constrained: false, separate_backing: true });
    render(<AdvancedSettings inspector={{ scope: "object", values: {enable_cleanup: true, use_lut_constrained: true, auto_dynamic_range: false}, overrides: {use_lut_constrained: true}, busy: false, onChange }} />);
    expect(screen.queryByRole("switch", { name: /分离底板/ })).toBeNull();
    expect(screen.queryByRole("combobox", { name: "背板输出" })).toBeNull();
    const cleanupField = screen.getByTestId("inspector-color-enable_cleanup");
    expect(within(cleanupField).getByRole("switch")).toBeChecked();
    expect(within(cleanupField).getByText("继承全局")).toBeInTheDocument();
    expect(within(cleanupField).queryByRole("button", {name: "恢复继承"})).toBeNull();
    const precise = screen.getByTestId("inspector-color-use_lut_constrained");
    expect(within(precise).getByText("对象覆盖")).toBeInTheDocument();
    fireEvent.click(within(precise).getByRole("button", {name: "恢复继承"}));
    expect(onChange).toHaveBeenCalledWith("use_lut_constrained", undefined);
    fireEvent.click(within(cleanupField).getByRole("switch"));
    expect(onChange).toHaveBeenCalledWith("enable_cleanup", false);
    expect(useConverterStore.getState().enable_cleanup).toBe(false);
  });

  it("shows the shared backing output selector only in global settings", () => {
    useConverterStore.setState({ separate_backing: true, structure_mode: StructureMode.SINGLE_SIDED,
      color_mode: ColorMode.FOUR_COLOR_CMYW, enable_relief: false, batchMode: false,
      puzzleEnabled: false, largeFormatEnabled: false, modelSurfaceEnabled: false });
    render(<AdvancedSettings inspector={{ scope: "global", values: {enable_cleanup: true, use_lut_constrained: false, auto_dynamic_range: false}, overrides: {}, busy: false, onChange: vi.fn() }} />);
    expect(screen.getByRole("switch", { name: /分离底板/ })).toBeChecked();
    expect(screen.getByRole("combobox", { name: "背板输出" })).toBeInTheDocument();
  });

  it("global color controls hide object-specific options and guard mutations while busy", () => {
    const onChange = vi.fn();
    render(<AdvancedSettings inspector={{ scope: "global", values: {enable_cleanup: true, use_lut_constrained: false, auto_dynamic_range: false}, overrides: {}, busy: true, onChange }} />);
    expect(screen.getByRole("switch", { name: /分离底板/ })).toBeDisabled();
    for (const toggle of screen.getAllByRole("switch")) {
      expect(toggle).toBeDisabled();
      fireEvent.click(toggle);
    }
    expect(onChange).not.toHaveBeenCalled();
  });
});
