import { Application, Container, FederatedPointerEvent, Graphics } from "pixi.js";
import {
  BezierShape,
  CircleShape,
  Crop,
  LineShape,
  Point,
  QuadShape,
  RectShape,
  Shape,
} from "../types";
import { boundingBox } from "./shapes";
import { isShiftHeld, onShiftChange } from "./shiftKeyTracker";
import { localToWorld, shapeCenter, withPivot, worldToLocal } from "./transform";

const HANDLE_RADIUS = 7;
const CORNER_COLOR = 0x5b8def;
const MIDPOINT_COLOR = 0xf2c14e;
const PAN_COLOR = 0xef4444;
const ROTATE_COLOR = 0x22c55e;
const SCALE_COLOR = 0xa855f7;
const MIN_GIZMO_RADIUS = 70;
const GIZMO_MARGIN = 40;

/**
 * Handles live in untransformed shape space but must appear where the rotated
 * and scaled shape actually is, so every position goes out through `toWorld`
 * and every pointer position comes back through `toLocal`.
 */
interface HandleContext {
  app: Application;
  layer: Container;
  center: Point;
  toWorld: (p: Point) => Point;
  toLocal: (p: Point) => Point;
}

function drawHandle(color: number): Graphics {
  return new Graphics()
    .circle(0, 0, HANDLE_RADIUS)
    .fill({ color: 0xffffff, alpha: 0.9 })
    .stroke({ width: 2, color });
}

function placeAt(handle: Graphics, local: Point, ctx: HandleContext): Graphics {
  const world = ctx.toWorld(local);
  handle.position.set(world.x, world.y);
  return handle;
}

function onDragWorld(
  handle: Graphics,
  ctx: HandleContext,
  onDrag: (world: Point) => void,
  onDoubleClick?: () => void,
) {
  handle.eventMode = "static";
  handle.cursor = "grab";

  function onMove(event: FederatedPointerEvent) {
    onDrag(event.getLocalPosition(ctx.layer));
  }

  function onUp() {
    ctx.app.stage.off("pointermove", onMove);
    ctx.app.stage.off("pointerup", onUp);
    ctx.app.stage.off("pointerupoutside", onUp);
  }

  handle.on("pointerdown", (event: FederatedPointerEvent) => {
    event.stopPropagation();
    ctx.app.stage.on("pointermove", onMove);
    ctx.app.stage.on("pointerup", onUp);
    ctx.app.stage.on("pointerupoutside", onUp);
  });

  if (onDoubleClick) {
    handle.on("dblclick", (event: FederatedPointerEvent) => {
      event.stopPropagation();
      onDoubleClick();
    });
  }
}

/** Drags a handle in the shape's own untransformed coordinates. */
function makeDraggable(
  handle: Graphics,
  ctx: HandleContext,
  onDrag: (local: Point) => void,
  onDoubleClick?: () => void,
) {
  onDragWorld(handle, ctx, (world) => onDrag(ctx.toLocal(world)), onDoubleClick);
}

/** Move handle: drag to translate the shape; hold Shift (turns red) to pan the media crop instead. */
function buildMoveHandle(
  local: Point,
  canPan: boolean,
  ctx: HandleContext,
  shape: Shape,
  onUpdate: (patch: Partial<Shape>) => void,
  geometryPatch: (delta: Point) => Partial<Shape>,
  cropPatch?: (delta: Point) => Partial<Shape>,
): Graphics {
  // A frozen pivot travels with the shape, otherwise moving a rotated shape
  // would swing it around a point left behind.
  function onTranslate(delta: Point) {
    const pivot = shape.transform.pivot;
    onUpdate({
      ...geometryPatch(delta),
      ...(pivot
        ? { transform: { ...shape.transform, pivot: { x: pivot.x + delta.x, y: pivot.y + delta.y } } }
        : {}),
    });
  }

  function onPan(delta: Point) {
    if (cropPatch) onUpdate(cropPatch(delta));
  }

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
  placeAt(handle, local, ctx);
  handle.eventMode = "static";
  handle.cursor = "move";

  const unsubscribe = onShiftChange(redraw);
  handle.once("destroyed", unsubscribe);

  // Delta is measured from the drag's start position and applied to the
  // (frozen-at-build-time) base shape, because the handle is rebuilt with a
  // fresh closure on every store update mid-drag while these listeners keep
  // running from the original pointerdown closure.
  let startLocal: Point | null = null;

  function onMove(event: FederatedPointerEvent) {
    if (!startLocal) return;
    const current = ctx.toLocal(event.getLocalPosition(ctx.layer));
    const delta = { x: current.x - startLocal.x, y: current.y - startLocal.y };
    if (canPan && isShiftHeld() && onPan) onPan(delta);
    else onTranslate(delta);
  }

  function onUp() {
    startLocal = null;
    ctx.app.stage.off("pointermove", onMove);
    ctx.app.stage.off("pointerup", onUp);
    ctx.app.stage.off("pointerupoutside", onUp);
  }

  handle.on("pointerdown", (event: FederatedPointerEvent) => {
    event.stopPropagation();
    startLocal = ctx.toLocal(event.getLocalPosition(ctx.layer));
    ctx.app.stage.on("pointermove", onMove);
    ctx.app.stage.on("pointerup", onUp);
    ctx.app.stage.on("pointerupoutside", onUp);
  });

  return handle;
}

/** Radius at which the rotate and scale gizmos sit, in untransformed space. */
function gizmoRadius(shape: Shape): number {
  const box = shapeBounds(shape);
  const half = Math.max(box.width, box.height) / 2;
  return Math.max(MIN_GIZMO_RADIUS, half + GIZMO_MARGIN);
}

function shapeBounds(shape: Shape): { width: number; height: number } {
  switch (shape.type) {
    case "rect":
      return boundingBox(shape.corners);
    case "circle":
      return { width: shape.radiusX * 2, height: shape.radiusY * 2 };
    case "bezier":
    case "line":
      return boundingBox(shape.points);
    case "text":
      return { width: shape.text.length * shape.fontSize * 0.6, height: shape.fontSize };
  }
}

function buildTransformGizmos(
  shape: Shape,
  ctx: HandleContext,
  onUpdate: (patch: Partial<Shape>) => void,
): Graphics[] {
  const radius = gizmoRadius(shape);
  const { center } = ctx;

  const rotate = placeAt(drawHandle(ROTATE_COLOR), { x: center.x, y: center.y - radius }, ctx);
  rotate.cursor = "crosshair";
  onDragWorld(
    rotate,
    ctx,
    (world) => {
      // The knob starts directly above the centre, which is -90° in atan2 terms.
      const angle = Math.atan2(world.y - center.y, world.x - center.x) + Math.PI / 2;
      onUpdate({ transform: withPivot(shape, { rotation: angle }) });
    },
    () => onUpdate({ transform: withPivot(shape, { rotation: 0 }) }),
  );

  const scaleLocal = { x: center.x + radius, y: center.y + radius };
  const scale = placeAt(drawHandle(SCALE_COLOR), scaleLocal, ctx);
  scale.cursor = "nwse-resize";
  const baseDistance = Math.hypot(radius, radius);
  onDragWorld(
    scale,
    ctx,
    (world) => {
      const factor = Math.hypot(world.x - center.x, world.y - center.y) / baseDistance;
      const next = Math.max(0.05, factor);
      onUpdate({ transform: withPivot(shape, { scaleX: next, scaleY: next }) });
    },
    () => onUpdate({ transform: withPivot(shape, { scaleX: 1, scaleY: 1 }) }),
  );

  return [rotate, scale];
}

function midpointOf(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function shiftPoint(p: Point, delta: Point): Point {
  return { x: p.x + delta.x, y: p.y + delta.y };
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

/**
 * Corner and edge handles for a corner-pinned quad. Rect and text share these:
 * text is warped through the same mesh so it can be mapped onto a surface.
 */
function buildQuadHandles(
  shape: QuadShape,
  ctx: HandleContext,
  onUpdate: (patch: Partial<QuadShape>) => void,
): Graphics[] {
  const handles: Graphics[] = [];
  const [tl, tr, br, bl] = shape.corners;

  shape.corners.forEach((corner, i) => {
    const handle = placeAt(drawHandle(CORNER_COLOR), corner, ctx);
    makeDraggable(handle, ctx, (local) => {
      const corners = [...shape.corners] as RectShape["corners"];
      corners[i] = local;
      onUpdate({ corners });
    });
    handles.push(handle);
  });

  const edges: { key: "top" | "right" | "bottom" | "left"; a: Point; b: Point }[] = [
    { key: "top", a: tl, b: tr },
    { key: "right", a: tr, b: br },
    { key: "bottom", a: bl, b: br },
    { key: "left", a: tl, b: bl },
  ];

  for (const edge of edges) {
    const pos = shape.edgeMidpoints[edge.key] ?? midpointOf(edge.a, edge.b);
    const handle = placeAt(drawHandle(MIDPOINT_COLOR), pos, ctx);
    makeDraggable(
      handle,
      ctx,
      (local) => onUpdate({ edgeMidpoints: { ...shape.edgeMidpoints, [edge.key]: local } }),
      () => {
        const next = { ...shape.edgeMidpoints };
        delete next[edge.key];
        onUpdate({ edgeMidpoints: next });
      },
    );
    handles.push(handle);
  }

  const box = boundingBox(shape.corners);
  handles.push(
    buildMoveHandle(
      ctx.center,
      shape.type === "rect",
      ctx,
      shape,
      onUpdate as (patch: Partial<Shape>) => void,
      (delta) => ({
        corners: shape.corners.map((c) => shiftPoint(c, delta)) as RectShape["corners"],
        edgeMidpoints: Object.fromEntries(
          Object.entries(shape.edgeMidpoints).map(([key, p]) => [key, shiftPoint(p as Point, delta)]),
        ),
      }),
      // Text has no media to pan, so Shift-drag stays a plain move for it.
      shape.type === "rect"
        ? (delta) => ({ crop: panCrop(shape.crop, delta, box.width, box.height) })
        : undefined,
    ),
  );

  return handles;
}

function buildCircleHandles(
  shape: CircleShape,
  ctx: HandleContext,
  onUpdate: (patch: Partial<CircleShape>) => void,
): Graphics[] {
  const move = buildMoveHandle(
    shape.center,
    true,
    ctx,
    shape,
    onUpdate as (patch: Partial<Shape>) => void,
    (delta) => ({ center: shiftPoint(shape.center, delta) }),
    (delta) => ({ crop: panCrop(shape.crop, delta, shape.radiusX * 2, shape.radiusY * 2) }),
  );

  const rx = placeAt(drawHandle(MIDPOINT_COLOR), { x: shape.center.x + shape.radiusX, y: shape.center.y }, ctx);
  makeDraggable(rx, ctx, (local) =>
    onUpdate({ radiusX: Math.max(1, Math.abs(local.x - shape.center.x)) }),
  );

  const ry = placeAt(drawHandle(MIDPOINT_COLOR), { x: shape.center.x, y: shape.center.y + shape.radiusY }, ctx);
  makeDraggable(ry, ctx, (local) =>
    onUpdate({ radiusY: Math.max(1, Math.abs(local.y - shape.center.y)) }),
  );

  return [move, rx, ry];
}

function buildPointHandles(
  points: Point[],
  ctx: HandleContext,
  onPoints: (points: Point[]) => void,
): Graphics[] {
  return points.map((point, i) => {
    const handle = placeAt(drawHandle(CORNER_COLOR), point, ctx);
    makeDraggable(handle, ctx, (local) => {
      const next = [...points];
      next[i] = local;
      onPoints(next);
    });
    return handle;
  });
}

function buildBezierHandles(
  shape: BezierShape,
  ctx: HandleContext,
  onUpdate: (patch: Partial<BezierShape>) => void,
): Graphics[] {
  const box = boundingBox(shape.points);
  return [
    ...buildPointHandles(shape.points, ctx, (points) => onUpdate({ points })),
    buildMoveHandle(
      ctx.center,
      true,
      ctx,
      shape,
      onUpdate as (patch: Partial<Shape>) => void,
      (delta) => ({ points: shape.points.map((p) => shiftPoint(p, delta)) }),
      (delta) => ({ crop: panCrop(shape.crop, delta, box.width, box.height) }),
    ),
  ];
}

function buildLineHandles(
  shape: LineShape,
  ctx: HandleContext,
  onUpdate: (patch: Partial<LineShape>) => void,
): Graphics[] {
  return [
    ...buildPointHandles(shape.points, ctx, (points) => onUpdate({ points })),
    buildMoveHandle(
      ctx.center,
      false,
      ctx,
      shape,
      onUpdate as (patch: Partial<Shape>) => void,
      (delta) => ({ points: shape.points.map((p) => shiftPoint(p, delta)) }),
    ),
  ];
}

export function buildHandles(
  shape: Shape,
  app: Application,
  layer: Container,
  onUpdate: (patch: Partial<Shape>) => void,
): Container {
  const center = shapeCenter(shape);
  const ctx: HandleContext = {
    app,
    layer,
    center,
    toWorld: (p) => localToWorld(p, shape.transform, center),
    toLocal: (p) => worldToLocal(p, shape.transform, center),
  };

  const container = new Container();
  const handles =
    shape.type === "rect" || shape.type === "text"
      ? buildQuadHandles(shape, ctx, onUpdate as (patch: Partial<QuadShape>) => void)
      : shape.type === "circle"
        ? buildCircleHandles(shape, ctx, onUpdate as (patch: Partial<CircleShape>) => void)
        : shape.type === "bezier"
          ? buildBezierHandles(shape, ctx, onUpdate as (patch: Partial<BezierShape>) => void)
          : buildLineHandles(shape, ctx, onUpdate as (patch: Partial<LineShape>) => void);

  for (const handle of [...handles, ...buildTransformGizmos(shape, ctx, onUpdate)]) {
    container.addChild(handle);
  }
  return container;
}
