import { Application, Container, FederatedPointerEvent, Graphics } from "pixi.js";
import { BezierShape, CircleShape, Crop, LineShape, Point, RectShape, Shape } from "../types";
import { boundingBox } from "./shapes";
import { isShiftHeld, onShiftChange } from "./shiftKeyTracker";

const HANDLE_RADIUS = 7;
const CORNER_COLOR = 0x5b8def;
const MIDPOINT_COLOR = 0xf2c14e;
const PAN_COLOR = 0xef4444;

function drawHandle(color: number): Graphics {
  return new Graphics()
    .circle(0, 0, HANDLE_RADIUS)
    .fill({ color: 0xffffff, alpha: 0.9 })
    .stroke({ width: 2, color });
}

function makeDraggable(
  handle: Graphics,
  app: Application,
  layer: Container,
  onDrag: (local: Point) => void,
  onDoubleClick?: () => void,
) {
  handle.eventMode = "static";
  handle.cursor = "grab";

  function onMove(event: FederatedPointerEvent) {
    onDrag(event.getLocalPosition(layer));
  }

  function onUp() {
    app.stage.off("pointermove", onMove);
    app.stage.off("pointerup", onUp);
    app.stage.off("pointerupoutside", onUp);
  }

  handle.on("pointerdown", (event: FederatedPointerEvent) => {
    event.stopPropagation();
    app.stage.on("pointermove", onMove);
    app.stage.on("pointerup", onUp);
    app.stage.on("pointerupoutside", onUp);
  });

  if (onDoubleClick) {
    handle.on("dblclick", (event: FederatedPointerEvent) => {
      event.stopPropagation();
      onDoubleClick();
    });
  }
}

/** Move handle: drag to translate the shape; hold Shift (turns red) to pan the media crop instead. */
function buildMoveHandle(
  position: Point,
  canPan: boolean,
  app: Application,
  layer: Container,
  onTranslate: (delta: Point) => void,
  onPan?: (delta: Point) => void,
): Graphics {
  const handle = new Graphics();

  function redraw() {
    const panMode = canPan && isShiftHeld();
    handle
      .clear()
      .circle(0, 0, HANDLE_RADIUS + 2)
      .fill({ color: 0xffffff, alpha: 0.9 })
      .stroke({ width: 3, color: panMode ? PAN_COLOR : CORNER_COLOR });
  }

  redraw();
  handle.position.set(position.x, position.y);
  handle.eventMode = "static";
  handle.cursor = "move";

  const unsubscribe = onShiftChange(redraw);
  handle.once("destroyed", unsubscribe);

  // Delta is always measured from the drag's start position and applied to the
  // (stale, frozen-at-build-time) base shape — not accumulated tick-to-tick —
  // because the handle is rebuilt with a fresh closure on every store update
  // mid-drag, while these listeners (registered on the stable `app.stage`)
  // keep running from the original pointerdown closure.
  let startLocal: Point | null = null;

  function onMove(event: FederatedPointerEvent) {
    if (!startLocal) return;
    const local = event.getLocalPosition(layer);
    const delta = { x: local.x - startLocal.x, y: local.y - startLocal.y };
    if (canPan && isShiftHeld() && onPan) onPan(delta);
    else onTranslate(delta);
  }

  function onUp() {
    startLocal = null;
    app.stage.off("pointermove", onMove);
    app.stage.off("pointerup", onUp);
    app.stage.off("pointerupoutside", onUp);
  }

  handle.on("pointerdown", (event: FederatedPointerEvent) => {
    event.stopPropagation();
    startLocal = event.getLocalPosition(layer);
    app.stage.on("pointermove", onMove);
    app.stage.on("pointerup", onUp);
    app.stage.on("pointerupoutside", onUp);
  });

  return handle;
}

function midpointOf(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function shiftPoint(p: Point, delta: Point): Point {
  return { x: p.x + delta.x, y: p.y + delta.y };
}

function centroid(points: Point[]): Point {
  const n = points.length;
  return {
    x: points.reduce((sum, p) => sum + p.x, 0) / n,
    y: points.reduce((sum, p) => sum + p.y, 0) / n,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function panCrop(crop: Crop, delta: Point, refWidth: number, refHeight: number): Crop {
  return {
    ...crop,
    x: clamp(crop.x - (delta.x / refWidth) * crop.width, 0, 1 - crop.width),
    y: clamp(crop.y - (delta.y / refHeight) * crop.height, 0, 1 - crop.height),
  };
}

function buildRectHandles(
  shape: RectShape,
  app: Application,
  layer: Container,
  onUpdate: (patch: Partial<RectShape>) => void,
): Container {
  const container = new Container();
  const [tl, tr, br, bl] = shape.corners;

  shape.corners.forEach((corner, i) => {
    const handle = drawHandle(CORNER_COLOR);
    handle.position.set(corner.x, corner.y);
    makeDraggable(handle, app, layer, (local) => {
      const corners = [...shape.corners] as RectShape["corners"];
      corners[i] = local;
      onUpdate({ corners });
    });
    container.addChild(handle);
  });

  const edges: { key: "top" | "right" | "bottom" | "left"; a: Point; b: Point }[] = [
    { key: "top", a: tl, b: tr },
    { key: "right", a: tr, b: br },
    { key: "bottom", a: bl, b: br },
    { key: "left", a: tl, b: bl },
  ];

  for (const edge of edges) {
    const pos = shape.edgeMidpoints[edge.key] ?? midpointOf(edge.a, edge.b);
    const handle = drawHandle(MIDPOINT_COLOR);
    handle.position.set(pos.x, pos.y);
    makeDraggable(
      handle,
      app,
      layer,
      (local) => {
        onUpdate({ edgeMidpoints: { ...shape.edgeMidpoints, [edge.key]: local } });
      },
      () => {
        const next = { ...shape.edgeMidpoints };
        delete next[edge.key];
        onUpdate({ edgeMidpoints: next });
      },
    );
    container.addChild(handle);
  }

  const box = boundingBox(shape.corners);
  const move = buildMoveHandle(
    centroid(shape.corners),
    true,
    app,
    layer,
    (delta) => {
      const corners = shape.corners.map((c) => shiftPoint(c, delta)) as RectShape["corners"];
      const edgeMidpoints = Object.fromEntries(
        Object.entries(shape.edgeMidpoints).map(([key, p]) => [key, shiftPoint(p as Point, delta)]),
      );
      onUpdate({ corners, edgeMidpoints });
    },
    (delta) => onUpdate({ crop: panCrop(shape.crop, delta, box.width, box.height) }),
  );
  container.addChild(move);

  return container;
}

function buildCircleHandles(
  shape: CircleShape,
  app: Application,
  layer: Container,
  onUpdate: (patch: Partial<CircleShape>) => void,
): Container {
  const container = new Container();

  const move = buildMoveHandle(
    shape.center,
    true,
    app,
    layer,
    (delta) => onUpdate({ center: shiftPoint(shape.center, delta) }),
    (delta) => onUpdate({ crop: panCrop(shape.crop, delta, shape.radiusX * 2, shape.radiusY * 2) }),
  );
  container.addChild(move);

  const rx = drawHandle(MIDPOINT_COLOR);
  rx.position.set(shape.center.x + shape.radiusX, shape.center.y);
  makeDraggable(rx, app, layer, (local) =>
    onUpdate({ radiusX: Math.max(1, Math.abs(local.x - shape.center.x)) }),
  );
  container.addChild(rx);

  const ry = drawHandle(MIDPOINT_COLOR);
  ry.position.set(shape.center.x, shape.center.y + shape.radiusY);
  makeDraggable(ry, app, layer, (local) =>
    onUpdate({ radiusY: Math.max(1, Math.abs(local.y - shape.center.y)) }),
  );
  container.addChild(ry);

  return container;
}

function buildPointHandles(
  points: Point[],
  app: Application,
  layer: Container,
  onPoints: (points: Point[]) => void,
): Graphics[] {
  return points.map((point, i) => {
    const handle = drawHandle(CORNER_COLOR);
    handle.position.set(point.x, point.y);
    makeDraggable(handle, app, layer, (local) => {
      const next = [...points];
      next[i] = local;
      onPoints(next);
    });
    return handle;
  });
}

function buildBezierHandles(
  shape: BezierShape,
  app: Application,
  layer: Container,
  onUpdate: (patch: Partial<BezierShape>) => void,
): Container {
  const container = new Container();
  for (const handle of buildPointHandles(shape.points, app, layer, (points) => onUpdate({ points }))) {
    container.addChild(handle);
  }

  const box = boundingBox(shape.points);
  const move = buildMoveHandle(
    centroid(shape.points),
    true,
    app,
    layer,
    (delta) => onUpdate({ points: shape.points.map((p) => shiftPoint(p, delta)) }),
    (delta) => onUpdate({ crop: panCrop(shape.crop, delta, box.width, box.height) }),
  );
  container.addChild(move);

  return container;
}

function buildLineHandles(
  shape: LineShape,
  app: Application,
  layer: Container,
  onUpdate: (patch: Partial<LineShape>) => void,
): Container {
  const container = new Container();
  for (const handle of buildPointHandles(shape.points, app, layer, (points) => onUpdate({ points }))) {
    container.addChild(handle);
  }

  const move = buildMoveHandle(centroid(shape.points), false, app, layer, (delta) =>
    onUpdate({ points: shape.points.map((p) => shiftPoint(p, delta)) }),
  );
  container.addChild(move);

  return container;
}

export function buildHandles(
  shape: Shape,
  app: Application,
  layer: Container,
  onUpdate: (patch: Partial<Shape>) => void,
): Container {
  switch (shape.type) {
    case "rect":
      return buildRectHandles(shape, app, layer, onUpdate as (patch: Partial<RectShape>) => void);
    case "circle":
      return buildCircleHandles(shape, app, layer, onUpdate as (patch: Partial<CircleShape>) => void);
    case "bezier":
      return buildBezierHandles(shape, app, layer, onUpdate as (patch: Partial<BezierShape>) => void);
    case "line":
      return buildLineHandles(shape, app, layer, onUpdate as (patch: Partial<LineShape>) => void);
  }
}
