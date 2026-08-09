import { Glow, Shape } from "../shared/types";
import { ColorField } from "./ColorField";

interface ShapeGlowProps {
  glow: Glow;
  onUpdate: (patch: Partial<Shape>) => void;
}

export function ShapeGlow({ glow, onUpdate }: ShapeGlowProps) {
  function patchGlow(patch: Partial<Glow>) {
    onUpdate({ glow: { ...glow, ...patch } });
  }

  return (
    <div className="param-group">
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={glow.enabled}
          onChange={(e) => patchGlow({ enabled: e.target.checked })}
        />
        Glow
      </label>

      {glow.enabled && (
        <>
          <div className="field-label">
            <span>Intensity ({Math.round(glow.intensity * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={glow.intensity}
              onChange={(e) => patchGlow({ intensity: Number(e.target.value) })}
            />
          </div>
          <ColorField label="Glow colour" value={glow.color} onChange={(color) => patchGlow({ color })} />
        </>
      )}
    </div>
  );
}
