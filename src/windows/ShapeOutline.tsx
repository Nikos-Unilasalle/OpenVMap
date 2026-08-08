import { BezierShape, CircleShape, RectShape } from "../shared/types";
import { ColorField } from "./ColorField";

type OutlinedShape = RectShape | CircleShape | BezierShape;

interface ShapeOutlineProps {
  shape: OutlinedShape;
  onUpdate: (patch: Partial<OutlinedShape>) => void;
}

export function ShapeOutline({ shape, onUpdate }: ShapeOutlineProps) {
  return (
    <div className="shape-outline">
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={shape.strokeEnabled}
          onChange={(e) => onUpdate({ strokeEnabled: e.target.checked })}
        />
        Outline
      </label>
      {shape.strokeEnabled && (
        <>
          <ColorField label="Outline color" value={shape.strokeColor} onChange={(strokeColor) => onUpdate({ strokeColor })} />
          <label className="field-label">
            Outline width ({shape.strokeWidth}px)
            <input
              type="range"
              min={1}
              max={20}
              step={1}
              value={shape.strokeWidth}
              onChange={(e) => onUpdate({ strokeWidth: Number(e.target.value) })}
            />
          </label>
        </>
      )}
    </div>
  );
}
