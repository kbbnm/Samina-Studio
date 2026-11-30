import { useState } from "react";
import { useStore } from "zustand";
import { workstationInputClass } from "../components/ui/panelPrimitives";
import { useI18n } from "../i18n/context";
import { resolvePlateViewSettings } from "../project/plateViewSettings";
import { getProjectWorkspace } from "../project/workspace";

export default function PlateViewSettings() {
  const { t } = useI18n();
  const workspace = getProjectWorkspace();
  const view = useStore(workspace.project, s => resolvePlateViewSettings(s.document.plate));
  const busy = useStore(workspace.ui, s => s.busy);
  const [colorDraft, setColorDraft] = useState<string | null>(null);
  const [opacityDraft, setOpacityDraft] = useState<string | null>(null);
  return <section className="studio-transform-panel space-y-3" aria-label={t("inspector_view_settings")}>
    <strong className="block text-sm font-medium">{t("inspector_view_settings")}</strong>
    <div className="studio-transform-grid">
    <label className="studio-transform-field"><span>{t("inspector_view_color")}</span>
      <input data-testid="plate-view-color" className={workstationInputClass} type="color"
        value={colorDraft ?? view.color} disabled={busy}
        onChange={e => setColorDraft(e.target.value)}
        onBlur={() => {
          if (colorDraft !== null && colorDraft !== view.color) void workspace.setInspectorViewSetting("color", colorDraft);
          setColorDraft(null);
        }} />
    </label>
    <label className="studio-transform-field"><span>{t("inspector_view_opacity")} (%)</span>
      <input data-testid="plate-view-opacity" className={workstationInputClass} type="number" min="0" max="100" step="1"
        value={opacityDraft ?? view.opacity * 100} disabled={busy}
        onChange={e => setOpacityDraft(e.target.value)}
        onKeyDown={e => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setOpacityDraft(null);
        }}
        onBlur={e => {
          const value = Number(opacityDraft);
          if (opacityDraft !== null && opacityDraft.trim() !== "" && e.currentTarget.validity.valid && Number.isFinite(value) && value / 100 !== view.opacity) {
            void workspace.setInspectorViewSetting("opacity", value / 100);
          }
          setOpacityDraft(null);
        }} />
    </label>
    </div>
    <p className="studio-muted">{t("inspector_view_help")}</p>
  </section>;
}
