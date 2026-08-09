import { Container, Graphics, MeshSimple, Sprite, Texture } from "pixi.js";
import { Crop, Point, Shape } from "../types";
import { buildCornerPinMesh, buildWarpedPerimeter } from "./warp";

/** Traces a shape's outline onto a Graphics, without filling or stroking it. */
type PathTracer = (g: Graphics) => void;

export function boundingBox(points: Point[]) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

function polylineTracer(points: Point[], closed: boolean): PathTracer {
  return (g) => {
    const [first, ...rest] = points;
    if (!first) return;
    g.moveTo(first.x, first.y);
    for (const p of rest) g.lineTo(p.x, p.y);
    if (closed) g.closePath();
  };
}

/**
 * Builds the shape's body: the media clipped to its outline, or — when no media
 * is bound — that same outline filled with the shape's solid colour, so the
 * coloured area always matches the stroke exactly.
 */
function buildBody(
  texture: Texture | null,
  bounds: { x: number; y: number; width: number; height: number },
  crop: Crop,
  tracePath: PathTracer,
  fillColor: string,
): Container {
  const container = new Container();

  if (!texture) {
    const solid = new Graphics();
    tracePath(solid);
    solid.fill(fillColor);
    container.addChild(solid);
    return container;
  }

  const mask = new Graphics();
  tracePath(mask);
  mask.fill(0xffffff);

  const sprite = new Sprite(texture);
  sprite.x = bounds.x - crop.x * bounds.width * (1 / crop.width);
  sprite.y = bounds.y - crop.y * bounds.height * (1 / crop.height);
  sprite.width = bounds.width / crop.width;
  sprite.height = bounds.height / crop.height;

  container.addChild(sprite);
  container.addChild(mask);
  container.mask = mask;
  return container;
}

function addOutline(outer: Container, tracePath: PathTracer, width: number, color: string): void {
  const outline = new Graphics();
  tracePath(outline);
  outline.stroke({ width, color });
  outer.addChild(outline);
}

function buildRect(shape: Extract<Shape, { type: "rect" }>, texture: Texture | null): Container {
  const outer = new Container();
  // The perimeter follows the warped edges, so both the solid fill and the
  // outline match the mesh rather than the shape's bounding box.
  const tracePath = polylineTracer(buildWarpedPerimeter(shape.corners, shape.edgeMidpoints), true);

  if (texture) {
    const { positions, uvs, indices } = buildCornerPinMesh(shape.corners, shape.edgeMidpoints, shape.crop);
    outer.addChild(new MeshSimple({ texture, vertices: positions, uvs, indices }));
  } else {
    const solid = new Graphics();
    tracePath(solid);
    solid.fill(shape.fillColor);
    outer.addChild(solid);
  }

  if (shape.strokeEnabled) addOutline(outer, tracePath, shape.strokeWidth, shape.strokeColor);
  return outer;
}

function buildCircle(shape: Extract<Shape, { type: "circle" }>, texture: Texture | null): Container {
  const outer = new Container();
  const bounds = {
    x: shape.center.x - shape.radiusX,
    y: shape.center.y - shape.radiusY,
    width: shape.radiusX * 2,
    height: shape.radiusY * 2,
  };
  const tracePath: PathTracer = (g) =>
    void g.ellipse(shape.center.x, shape.center.y, shape.radiusX, shape.radiusY);

  outer.addChild(buildBody(texture, bounds, shape.crop, tracePath, shape.fillColor));
  if (shape.strokeEnabled) addOutline(outer, tracePath, shape.strokeWidth, shape.strokeColor);
  return outer;
}

function buildBezier(shape: Extract<Shape, { type: "bezier" }>, texture: Texture | null): Container {
  const outer = new Container();
  const tracePath = polylineTracer(shape.points, shape.closed);

  outer.addChild(buildBody(texture, boundingBox(shape.points), shape.crop, tracePath, shape.fillColor));
  if (shape.strokeEnabled) addOutline(outer, tracePath, shape.strokeWidth, shape.strokeColor);
  return outer;
}

function buildLine(shape: Extract<Shape, { type: "line" }>): Container {
  const g = new Graphics();
  polylineTracer(shape.points, false)(g);
  g.stroke({ width: shape.strokeWidth, color: shape.color });
  return g;
}

export function buildShapeDisplay(
  shape: Shape,
  texture: Texture | null,
  onSelect?: (shapeId: string) => void,
): Container {
  let display: Container;
  switch (shape.type) {
    case "rect":
      display = buildRect(shape, texture);
      break;
    case "circle":
      display = buildCircle(shape, texture);
      break;
    case "bezier":
      display = buildBezier(shape, texture);
      break;
    case "line":
      display = buildLine(shape);
      break;
  }
  display.alpha = shape.opacity;
  display.visible = shape.visible;
  display.blendMode = shape.blendMode;

  if (onSelect) {
    display.eventMode = "static";
    display.cursor = "pointer";
    display.on("pointerdown", (event) => {
      event.stopPropagation();
      onSelect(shape.id);
    });
  }

  return display;
}
