import { Scene, TransitionEasing } from "../shared/types";

interface SceneSettingsProps {
  scene: Scene;
  onUpdate: (patch: Partial<Pick<Scene, "name" | "transitionDuration" | "transitionEasing">>) => void;
}

export function SceneSettings({ scene, onUpdate }: SceneSettingsProps) {
  return (
    <div className="scene-settings">
      <label className="field-label">
        Scene name
        <input type="text" value={scene.name} onChange={(e) => onUpdate({ name: e.target.value })} />
      </label>
      <label className="field-label">
        Fade in duration ({scene.transitionDuration.toFixed(1)}s)
        <input
          type="range"
          min={0}
          max={5}
          step={0.1}
          value={scene.transitionDuration}
          onChange={(e) => onUpdate({ transitionDuration: Number(e.target.value) })}
        />
      </label>
      <label className="field-label">
        Easing
        <select
          value={scene.transitionEasing}
          onChange={(e) => onUpdate({ transitionEasing: e.target.value as TransitionEasing })}
        >
          <option value="linear">Linear</option>
          <option value="easeInOut">Ease in/out</option>
        </select>
      </label>
    </div>
  );
}
