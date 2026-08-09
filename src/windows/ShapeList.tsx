import { DragEvent, useState } from "react";
import { Scene, Shape } from "../shared/types";

const TYPE_LABEL: Record<Shape["type"], string> = {
  rect: "Rect",
  circle: "Circle",
  bezier: "Bezier",
  line: "Line",
};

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
  const [dropBeforeId, setDropBeforeId] = useState<string | null>(null);

  const frontToBack = [...scene.shapes].reverse();

  function handleDragOver(e: DragEvent<HTMLLIElement>, overId: string) {
    if (!draggingId) return;
    e.preventDefault();
    setDropBeforeId(overId);
  }

  function handleDrop(e: DragEvent<HTMLLIElement>) {
    if (!draggingId || !dropBeforeId) return;
    e.preventDefault();

    const withoutDragged = frontToBack.filter((shape) => shape.id !== draggingId);
    const insertAt = withoutDragged.findIndex((shape) => shape.id === dropBeforeId);
    const nextFrontToBack = [
      ...withoutDragged.slice(0, insertAt === -1 ? withoutDragged.length : insertAt),
      ...frontToBack.filter((shape) => shape.id === draggingId),
      ...withoutDragged.slice(insertAt === -1 ? withoutDragged.length : insertAt),
    ];

    onReorder(nextFrontToBack.map((shape) => shape.id).reverse());
    setDraggingId(null);
    setDropBeforeId(null);
  }

  function resetDrag() {
    setDraggingId(null);
    setDropBeforeId(null);
  }

  return (
    <ul className="shape-list">
      {frontToBack.map((shape) => (
        <li
          key={shape.id}
          draggable
          onDragStart={() => setDraggingId(shape.id)}
          onDragEnd={resetDrag}
          onDragOver={(e) => handleDragOver(e, shape.id)}
          onDrop={handleDrop}
          className={[
            shape.id === draggingId ? "dragging" : "",
            shape.id === dropBeforeId && draggingId && shape.id !== draggingId ? "drop-target" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <button
            className={shape.id === selectedShapeId ? "active" : ""}
            onClick={() => onSelectShape(shape.id)}
          >
            <span className="shape-grip" aria-hidden="true">
              ⠿
            </span>
            {TYPE_LABEL[shape.type]} — {shape.name}
          </button>
        </li>
      ))}
      {scene.shapes.length === 0 && <p className="placeholder">No shapes yet</p>}
    </ul>
  );
}
