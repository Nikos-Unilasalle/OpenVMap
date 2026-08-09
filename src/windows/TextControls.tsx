import { Shape, TextAlign, TextShape } from "../shared/types";
import { FONT_FAMILIES } from "../shared/shapeFactory";
import { ColorField } from "./ColorField";

interface TextControlsProps {
  shape: TextShape;
  onUpdate: (patch: Partial<Shape>) => void;
}

export function TextControls({ shape, onUpdate }: TextControlsProps) {
  return (
    <div className="param-group">
      <div className="field-label">
        <span>Text</span>
        <textarea
          className="text-input"
          rows={2}
          value={shape.text}
          onChange={(e) => onUpdate({ text: e.target.value })}
        />
      </div>

      <div className="field-label">
        <span>Font</span>
        <select
          value={shape.fontFamily}
          onChange={(e) => onUpdate({ fontFamily: e.target.value })}
          style={{ fontFamily: shape.fontFamily }}
        >
          {FONT_FAMILIES.map((font) => (
            <option key={font} value={font} style={{ fontFamily: font }}>
              {font}
            </option>
          ))}
        </select>
      </div>

      <div className="field-label">
        <span>Size ({shape.fontSize}px)</span>
        <input
          type="range"
          min={8}
          max={400}
          step={1}
          value={shape.fontSize}
          onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
        />
      </div>

      <div className="field-label">
        <span>Align</span>
        <select value={shape.align} onChange={(e) => onUpdate({ align: e.target.value as TextAlign })}>
          <option value="left">Left</option>
          <option value="center">Center</option>
          <option value="right">Right</option>
        </select>
      </div>

      <ColorField label="Colour" value={shape.color} onChange={(color) => onUpdate({ color })} />
    </div>
  );
}
