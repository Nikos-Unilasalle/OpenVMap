import { DragEvent, useState } from "react";
import { Scene, Shape } from "../shared/types";

const TYPE_LABEL: Record<Shape["type"], string> = {
  rect: "Rect",
  circle: "Circle",
  bezier: "Bezier",
  line: "Line",
};

const SHAPE_DRAG_MIME = "application/x-openvmap-shape-id";

interface ShapeListProps {
  scene: Scene;
  selectedShapeId: string | null;
  onSelectShape: (id: string | null) => void;
  onReorder: (orderedShapeIds: string[]) => void;
}

/**
 * Layer list, drawn front-most first. `scene.shapes` is stored in paint order
 * (index 0 at the back), so the list is the reverse of it in both directions.
 */
export function ShapeList({ scene, selectedShapeId, onSelectShape, onReorder }: ShapeListProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const frontToBack = [...scene.shapes].reverse();

  function handleDragStart(e: DragEvent<HTMLLIElement>, shapeId: string) {
    // Safari only begins a drag once data is set, and without it the matching
    // dragover/drop events never fire.
    e.dataTransfer.setData(SHAPE_DRAG_MIME, shapeId);
    e.dataTransfer.effectAllowed = "move";
    setDraggingId(shapeId);
  }

  function handleDragOver(e: DragEvent<HTMLLIElement>, overId: string) {
    if (!draggingId || overId === draggingId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDropTargetId(overId);
  }

  function handleDrop(e: DragEvent<HTMLLIElement>, overId: string) {
    e.preventDefault();
    const movingId = draggingId;
    resetDrag();
    if (!movingId || movingId === overId) return;

    const moving = frontToBack.find((shape) => shape.id === movingId);
    if (!moving) return;

    const remaining = frontToBack.filter((shape) => shape.id !== movingId);
    const insertAt = remaining.findIndex((shape) => shape.id === overId);
    if (insertAt === -1) return;

    const nextFrontToBack = [...remaining];
    nextFrontToBack.splice(insertAt, 0, moving);

    // The store keeps paint order, which is the reverse of what is displayed.
    onReorder(nextFrontToBack.map((shape) => shape.id).reverse());
  }

  function resetDrag() {
    setDraggingId(null);
    setDropTargetId(null);
  }

  if (scene.shapes.length === 0) return <p className="placeholder">No shapes yet</p>;

  return (
    <ul className="shape-list">
      {frontToBack.map((shape) => (
        <li
          key={shape.id}
          draggable
          onDragStart={(e) => handleDragStart(e, shape.id)}
          onDragEnd={resetDrag}
          onDragOver={(e) => handleDragOver(e, shape.id)}
          onDragLeave={() => setDropTargetId((current) => (current === shape.id ? null : current))}
          onDrop={(e) => handleDrop(e, shape.id)}
          onClick={() => onSelectShape(shape.id)}
          className={[
            "shape-row",
            shape.id === selectedShapeId ? "active" : "",
            shape.id === draggingId ? "dragging" : "",
            shape.id === dropTargetId ? "drop-target" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <span className="shape-grip" aria-hidden="true">
            ⠿
          </span>
          <span className="shape-row-label">
            {TYPE_LABEL[shape.type]} — {shape.name}
          </span>
        </li>
      ))}
    </ul>
  );
}
