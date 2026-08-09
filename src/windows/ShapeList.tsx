import { PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from "react";
import { Scene, Shape } from "../shared/types";

const TYPE_LABEL: Record<Shape["type"], string> = {
  rect: "Rect",
  circle: "Circle",
  bezier: "Bezier",
  line: "Line",
  text: "Text",
};

/** Pointer travel before a press is treated as a drag rather than a click. */
const DRAG_THRESHOLD_PX = 4;

interface ShapeListProps {
  scene: Scene;
  selectedShapeId: string | null;
  onSelectShape: (id: string | null) => void;
  onReorder: (orderedShapeIds: string[]) => void;
}

/**
 * Layer list, drawn front-most first. `scene.shapes` is stored in paint order
 * (index 0 at the back), so the list is the reverse of it in both directions.
 *
 * Reordering uses raw pointer events rather than HTML5 drag and drop: Tauri's
 * native file-drop handler — which the media bin needs for Finder imports —
 * swallows the browser's dragover/drop events, so HTML5 DnD never fires here.
 */
export function ShapeList({ scene, selectedShapeId, onSelectShape, onReorder }: ShapeListProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  const dragStart = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);

  const frontToBack = [...scene.shapes].reverse();

  useEffect(() => {
    if (!draggingId) return;

    function rowUnder(clientY: number): string | null {
      for (const [id, row] of rowRefs.current) {
        const rect = row.getBoundingClientRect();
        if (clientY >= rect.top && clientY <= rect.bottom) return id;
      }
      return null;
    }

    function onMove(event: PointerEvent) {
      const over = rowUnder(event.clientY);
      setDropTargetId(over && over !== draggingId ? over : null);
    }

    function onUp() {
      const movingId = dragStart.current?.id ?? null;
      const overId = dropTargetId;
      dragStart.current = null;
      setDraggingId(null);
      setDropTargetId(null);
      if (movingId && overId && movingId !== overId) commitReorder(movingId, overId);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  });

  function commitReorder(movingId: string, overId: string) {
    const moving = frontToBack.find((shape) => shape.id === movingId);
    if (!moving) return;

    const remaining = frontToBack.filter((shape) => shape.id !== movingId);
    const insertAt = remaining.findIndex((shape) => shape.id === overId);
    if (insertAt === -1) return;

    const next = [...remaining];
    next.splice(insertAt, 0, moving);
    // The store keeps paint order, which is the reverse of what is displayed.
    onReorder(next.map((shape) => shape.id).reverse());
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLLIElement>, shapeId: string) {
    if (event.button !== 0) return;
    dragStart.current = { id: shapeId, x: event.clientX, y: event.clientY, moved: false };

    function onFirstMove(moveEvent: PointerEvent) {
      const start = dragStart.current;
      if (!start || start.moved) return;
      const travelled = Math.hypot(moveEvent.clientX - start.x, moveEvent.clientY - start.y);
      if (travelled < DRAG_THRESHOLD_PX) return;
      start.moved = true;
      setDraggingId(start.id);
      window.removeEventListener("pointermove", onFirstMove);
    }

    function onRelease() {
      // A press that never travelled is a plain click: select, do not reorder.
      if (dragStart.current && !dragStart.current.moved) {
        onSelectShape(dragStart.current.id);
        dragStart.current = null;
      }
      window.removeEventListener("pointermove", onFirstMove);
      window.removeEventListener("pointerup", onRelease);
    }

    window.addEventListener("pointermove", onFirstMove);
    window.addEventListener("pointerup", onRelease);
  }

  if (scene.shapes.length === 0) return <p className="placeholder">No shapes yet</p>;

  return (
    <ul className="shape-list">
      {frontToBack.map((shape) => (
        <li
          key={shape.id}
          ref={(el) => {
            if (el) rowRefs.current.set(shape.id, el);
            else rowRefs.current.delete(shape.id);
          }}
          onPointerDown={(e) => handlePointerDown(e, shape.id)}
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
