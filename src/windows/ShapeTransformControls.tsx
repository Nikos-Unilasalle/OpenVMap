import { Shape, ShapeTransform } from "../shared/types";
import { degreesToRadians, radiansToDegrees } from "../shared/renderer/transform";

interface ShapeTransformControlsProps {
  transform: ShapeTransform;
  onUpdate: (patch: Partial<Shape>) => void;
}

export function ShapeTransformControls({ transform, onUpdate }: ShapeTransformControlsProps) {
  function patch(part: Partial<ShapeTransform>) {
    onUpdate({ transform: { ...transform, ...part } });
  }

  const degrees = Math.round(radiansToDegrees(transform.rotation));

  return (
    <div className="param-group">
      <div className="field-label">
        <span>Rotation ({degrees}°)</span>
        <input
          type="range"
          min={-180}
          max={180}
          step={1}
          value={((degrees + 180) % 360) - 180}
          onChange={(e) => patch({ rotation: degreesToRadians(Number(e.target.value)) })}
        />
      </div>

      <div className="field-label">
        <span>Scale X ({transform.scaleX.toFixed(2)}×)</span>
        <input
          type="range"
          min={0.05}
          max={4}
          step={0.01}
          value={transform.scaleX}
          onChange={(e) => patch({ scaleX: Number(e.target.value) })}
        />
      </div>

      <div className="field-label">
        <span>Scale Y ({transform.scaleY.toFixed(2)}×)</span>
        <input
          type="range"
          min={0.05}
          max={4}
          step={0.01}
          value={transform.scaleY}
          onChange={(e) => patch({ scaleY: Number(e.target.value) })}
        />
      </div>

      <button onClick={() => patch({ rotation: 0, scaleX: 1, scaleY: 1 })}>Reset transform</button>
    </div>
  );
}
