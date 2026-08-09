import { BezierShape, CircleShape, Crop, MediaAsset, RectShape } from "../shared/types";
import { ColorField } from "./ColorField";

const DEFAULT_CROP: Crop = { x: 0, y: 0, width: 1, height: 1 };

type MediaBoundShape = RectShape | CircleShape | BezierShape;

interface ShapeMediaBindingProps {
  shape: MediaBoundShape;
  media: MediaAsset[];
  onUpdate: (patch: Partial<MediaBoundShape>) => void;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function ShapeMediaBinding({ shape, media, onUpdate }: ShapeMediaBindingProps) {
  function handleCropChange(key: keyof Crop, value: number) {
    onUpdate({ crop: { ...shape.crop, [key]: clamp01(value) } });
  }

  return (
    <div className="shape-media-binding">
      <label className="field-label">
        Media
        <select
          value={shape.mediaId ?? ""}
          onChange={(e) => onUpdate({ mediaId: e.target.value || null })}
        >
          <option value="">None</option>
          {media.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>

      {!shape.mediaId && (
        <ColorField
          label="Fill colour"
          value={shape.fillColor}
          onChange={(fillColor) => onUpdate({ fillColor })}
        />
      )}

      {shape.mediaId && (
        <div className="crop-editor">
          <div className="crop-editor-header">
            <span>Crop</span>
            <button onClick={() => onUpdate({ crop: DEFAULT_CROP })}>Reset</button>
          </div>
          {(["x", "y", "width", "height"] as const).map((key) => (
            <label className="crop-slider" key={key}>
              <span>{key}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={shape.crop[key]}
                onChange={(e) => handleCropChange(key, Number(e.target.value))}
              />
              <span className="crop-value">{shape.crop[key].toFixed(2)}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
