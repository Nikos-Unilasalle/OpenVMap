import { useProjectStore } from "../shared/store";
import { MediaAsset, Scene, isMediaBound } from "../shared/types";
import {
  addPointTo,
  createBezier,
  createCircle,
  createLine,
  createRect,
  createText,
} from "../shared/shapeFactory";
import { ShapeMediaBinding } from "./ShapeMediaBinding";
import { ShapeAppearance } from "./ShapeAppearance";
import { ShapeOutline } from "./ShapeOutline";
import { ShapeGlow } from "./ShapeGlow";
import { ShapeAnimationControls } from "./ShapeAnimationControls";
import { ColorField } from "./ColorField";
import { ShapeList } from "./ShapeList";
import { CollapsibleSection } from "./CollapsibleSection";
import { ShapeTransformControls } from "./ShapeTransformControls";
import { TextControls } from "./TextControls";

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
  const duplicateShape = useProjectStore((s) => s.duplicateShape);
  const updateShape = useProjectStore((s) => s.updateShape);
  const reorderShapes = useProjectStore((s) => s.reorderShapes);

  const ctx = { canvasWidth, canvasHeight, existingCount: scene.shapes.length };
  const selectedShape = scene.shapes.find((s) => s.id === selectedShapeId) ?? null;

  function handleAdd(kind: "rect" | "circle" | "bezier" | "line" | "text") {
    const factories = {
      rect: createRect,
      circle: createCircle,
      bezier: createBezier,
      line: createLine,
      text: createText,
    };
    const shape = factories[kind](ctx);
    addShape(scene.id, shape);
    onSelectShape(shape.id);
  }

  function handleAddPoint() {
    if (!selectedShape || (selectedShape.type !== "bezier" && selectedShape.type !== "line")) return;
    updateShape(scene.id, selectedShape.id, { points: addPointTo(selectedShape) });
  }

  function handleDuplicate() {
    if (!selectedShape) return;
    const copyId = duplicateShape(scene.id, selectedShape.id);
    if (copyId) onSelectShape(copyId);
  }

  function handleDelete() {
    if (!selectedShape) return;
    removeShape(scene.id, selectedShape.id);
    onSelectShape(null);
  }

  const patchSelected = (patch: Parameters<typeof updateShape>[2]) => {
    if (selectedShape) updateShape(scene.id, selectedShape.id, patch);
  };

  return (
    <>
      <CollapsibleSection id="shapes" title="Shapes">
        <div className="shape-toolbar-add">
          <button onClick={() => handleAdd("rect")}>+ Rect</button>
          <button onClick={() => handleAdd("circle")}>+ Circle</button>
          <button onClick={() => handleAdd("bezier")}>+ Bezier</button>
          <button onClick={() => handleAdd("line")}>+ Line</button>
          <button onClick={() => handleAdd("text")}>+ Text</button>
        </div>

        <ShapeList
          scene={scene}
          selectedShapeId={selectedShapeId}
          onSelectShape={onSelectShape}
          onReorder={(orderedShapeIds) => reorderShapes(scene.id, orderedShapeIds)}
        />

        {selectedShape && (
          <div className="shape-toolbar-selected-actions">
            {(selectedShape.type === "bezier" || selectedShape.type === "line") && (
              <button onClick={handleAddPoint}>+ Point</button>
            )}
            <button onClick={handleDuplicate}>Duplicate</button>
            <button onClick={handleDelete}>Delete</button>
          </div>
        )}
      </CollapsibleSection>

      {selectedShape && (
        <>
          <CollapsibleSection id="appearance" title={`Appearance — ${selectedShape.name}`}>
            <ShapeAppearance shape={selectedShape} onUpdate={patchSelected} />
            {selectedShape.type === "line" && (
              <ColorField
                label="Colour"
                value={selectedShape.color}
                onChange={(color) => patchSelected({ color })}
              />
            )}
            {selectedShape.type === "text" && (
              <TextControls shape={selectedShape} onUpdate={patchSelected} />
            )}
            {isMediaBound(selectedShape) && (
              <ShapeMediaBinding shape={selectedShape} media={media} onUpdate={patchSelected} />
            )}
          </CollapsibleSection>

          <CollapsibleSection id="transform" title="Transform" defaultOpen={false}>
            <ShapeTransformControls transform={selectedShape.transform} onUpdate={patchSelected} />
          </CollapsibleSection>

          {isMediaBound(selectedShape) && (
            <CollapsibleSection id="outline" title="Outline" defaultOpen={false}>
              <ShapeOutline shape={selectedShape} onUpdate={patchSelected} />
            </CollapsibleSection>
          )}

          <CollapsibleSection id="glow" title="Glow" defaultOpen={false}>
            <ShapeGlow glow={selectedShape.glow} onUpdate={patchSelected} />
          </CollapsibleSection>

          <CollapsibleSection id="animation" title="Animation" defaultOpen={false}>
            <ShapeAnimationControls
              animations={selectedShape.animations}
              hasMedia={isMediaBound(selectedShape)}
              onUpdate={patchSelected}
            />
          </CollapsibleSection>
        </>
      )}
    </>
  );
}
