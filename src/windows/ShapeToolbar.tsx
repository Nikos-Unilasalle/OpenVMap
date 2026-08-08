import { useProjectStore } from "../shared/store";
import { MediaAsset, Scene } from "../shared/types";
import { addPointTo, createBezier, createCircle, createLine, createRect } from "../shared/shapeFactory";
import { ShapeMediaBinding } from "./ShapeMediaBinding";
import { ShapeAppearance } from "./ShapeAppearance";
import { ShapeOutline } from "./ShapeOutline";
import { ColorField } from "./ColorField";

const TYPE_LABEL: Record<string, string> = {
  rect: "Rect",
  circle: "Circle",
  bezier: "Bezier",
  line: "Line",
};

interface ShapeToolbarProps {
  scene: Scene;
  media: MediaAsset[];
  canvasWidth: number;
  canvasHeight: number;
  selectedShapeId: string | null;
  onSelectShape: (id: string | null) => void;
}

export function ShapeToolbar({
  scene,
  media,
  canvasWidth,
  canvasHeight,
  selectedShapeId,
  onSelectShape,
}: ShapeToolbarProps) {
  const addShape = useProjectStore((s) => s.addShape);
  const removeShape = useProjectStore((s) => s.removeShape);
  const updateShape = useProjectStore((s) => s.updateShape);

  const ctx = { canvasWidth, canvasHeight, existingCount: scene.shapes.length };
  const selectedShape = scene.shapes.find((s) => s.id === selectedShapeId) ?? null;

  function handleAdd(kind: "rect" | "circle" | "bezier" | "line") {
    const shape =
      kind === "rect"
        ? createRect(ctx)
        : kind === "circle"
          ? createCircle(ctx)
          : kind === "bezier"
            ? createBezier(ctx)
            : createLine(ctx);
    addShape(scene.id, shape);
    onSelectShape(shape.id);
  }

  function handleAddPoint() {
    if (!selectedShape || (selectedShape.type !== "bezier" && selectedShape.type !== "line")) return;
    updateShape(scene.id, selectedShape.id, { points: addPointTo(selectedShape) });
  }

  function handleDelete() {
    if (!selectedShape) return;
    removeShape(scene.id, selectedShape.id);
    onSelectShape(null);
  }

  return (
    <div className="shape-toolbar">
      <div className="shape-toolbar-add">
        <button onClick={() => handleAdd("rect")}>+ Rect</button>
        <button onClick={() => handleAdd("circle")}>+ Circle</button>
        <button onClick={() => handleAdd("bezier")}>+ Bezier</button>
        <button onClick={() => handleAdd("line")}>+ Line</button>
      </div>

      <ul className="shape-list">
        {scene.shapes.map((shape) => (
          <li key={shape.id}>
            <button
              className={shape.id === selectedShapeId ? "active" : ""}
              onClick={() => onSelectShape(shape.id)}
            >
              {TYPE_LABEL[shape.type]} — {shape.name}
            </button>
          </li>
        ))}
      </ul>

      {selectedShape && (
        <div className="shape-toolbar-selected">
          <ShapeAppearance
            shape={selectedShape}
            onUpdate={(patch) => updateShape(scene.id, selectedShape.id, patch)}
          />
          {selectedShape.type === "line" ? (
            <ColorField
              label="Color"
              value={selectedShape.color}
              onChange={(color) => updateShape(scene.id, selectedShape.id, { color })}
            />
          ) : (
            <>
              <ShapeMediaBinding
                shape={selectedShape}
                media={media}
                onUpdate={(patch) => updateShape(scene.id, selectedShape.id, patch)}
              />
              <ShapeOutline
                shape={selectedShape}
                onUpdate={(patch) => updateShape(scene.id, selectedShape.id, patch)}
              />
            </>
          )}
          <div className="shape-toolbar-selected-actions">
            {(selectedShape.type === "bezier" || selectedShape.type === "line") && (
              <button onClick={handleAddPoint}>+ Point</button>
            )}
            <button onClick={handleDelete}>Delete</button>
          </div>
        </div>
      )}
    </div>
  );
}
