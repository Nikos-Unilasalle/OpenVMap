import { Application, Container, FederatedPointerEvent, Graphics } from "pixi.js";
import { BezierShape, CircleShape, LineShape, Point, RectShape, Shape } from "../types";

const HANDLE_RADIUS = 7;
const CORNER_COLOR = 0x5b8def;
const MIDPOINT_COLOR = 0xf2c14e;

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

function midpointOf(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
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

  return container;
}

function buildCircleHandles(
  shape: CircleShape,
  app: Application,
  layer: Container,
  onUpdate: (patch: Partial<CircleShape>) => void,
): Container {
  const container = new Container();

  const center = drawHandle(CORNER_COLOR);
  center.position.set(shape.center.x, shape.center.y);
  makeDraggable(center, app, layer, (local) => onUpdate({ center: local }));
  container.addChild(center);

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

function buildPointListHandles(
  shape: BezierShape | LineShape,
  app: Application,
  layer: Container,
  onUpdate: (patch: Partial<BezierShape | LineShape>) => void,
): Container {
  const container = new Container();

  shape.points.forEach((point, i) => {
    const handle = drawHandle(CORNER_COLOR);
    handle.position.set(point.x, point.y);
    makeDraggable(handle, app, layer, (local) => {
      const points = [...shape.points];
      points[i] = local;
      onUpdate({ points });
    });
    container.addChild(handle);
  });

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
    case "line":
      return buildPointListHandles(shape, app, layer, onUpdate);
  }
}
