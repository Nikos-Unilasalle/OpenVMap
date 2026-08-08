import { BlendMode, Shape } from "../shared/types";

interface ShapeAppearanceProps {
  shape: Shape;
  onUpdate: (patch: Partial<Shape>) => void;
}

export function ShapeAppearance({ shape, onUpdate }: ShapeAppearanceProps) {
  return (
    <div className="shape-appearance">
      <label className="field-label">
        Opacity ({Math.round(shape.opacity * 100)}%)
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={shape.opacity}
          onChange={(e) => onUpdate({ opacity: Number(e.target.value) })}
        />
      </label>
      <label className="field-label">
        Blend
        <select
          value={shape.blendMode}
          onChange={(e) => onUpdate({ blendMode: e.target.value as BlendMode })}
        >
          <option value="normal">Normal</option>
          <option value="add">Add</option>
          <option value="multiply">Multiply</option>
        </select>
      </label>
    </div>
  );
}
