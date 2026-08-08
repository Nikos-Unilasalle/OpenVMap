import { Container, Graphics, MeshSimple, Sprite, Texture } from "pixi.js";
import { Shape } from "../types";
import { buildCornerPinMesh } from "./warp";

const PLACEHOLDER_COLOR = 0x333333;

function boundingBox(points: { x: number; y: number }[]) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

function texturedSpriteWithMask(
  texture: Texture | null,
  bounds: { x: number; y: number; width: number; height: number },
  crop: Shape["crop"],
  mask: Graphics,
): Container {
  const container = new Container();
  if (texture) {
    const sprite = new Sprite(texture);
    sprite.x = bounds.x - crop.x * bounds.width * (1 / crop.width);
    sprite.y = bounds.y - crop.y * bounds.height * (1 / crop.height);
    sprite.width = bounds.width / crop.width;
    sprite.height = bounds.height / crop.height;
    container.addChild(sprite);
  } else {
    const placeholder = new Graphics()
      .rect(bounds.x, bounds.y, bounds.width, bounds.height)
      .fill(PLACEHOLDER_COLOR);
    container.addChild(placeholder);
  }
  container.addChild(mask);
  container.mask = mask;
  return container;
}

function buildRect(shape: Extract<Shape, { type: "rect" }>, texture: Texture | null): Container {
  if (!texture) {
    const box = boundingBox(shape.corners);
    return new Graphics().rect(box.x, box.y, box.width, box.height).fill(PLACEHOLDER_COLOR);
  }
  const { positions, uvs, indices } = buildCornerPinMesh(shape.corners, shape.edgeMidpoints, shape.crop);
  return new MeshSimple({ texture, vertices: positions, uvs, indices });
}

function buildCircle(shape: Extract<Shape, { type: "circle" }>, texture: Texture | null): Container {
  const bounds = {
    x: shape.center.x - shape.radiusX,
    y: shape.center.y - shape.radiusY,
    width: shape.radiusX * 2,
    height: shape.radiusY * 2,
  };
  const mask = new Graphics()
    .ellipse(shape.center.x, shape.center.y, shape.radiusX, shape.radiusY)
    .fill(0xffffff);
  return texturedSpriteWithMask(texture, bounds, shape.crop, mask);
}

function buildBezier(shape: Extract<Shape, { type: "bezier" }>, texture: Texture | null): Container {
  const bounds = boundingBox(shape.points);
  const mask = new Graphics();
  const [first, ...rest] = shape.points;
  mask.moveTo(first.x, first.y);
  for (const p of rest) mask.lineTo(p.x, p.y);
  if (shape.closed) mask.closePath();
  mask.fill(0xffffff);
  return texturedSpriteWithMask(texture, bounds, shape.crop, mask);
}

function buildLine(shape: Extract<Shape, { type: "line" }>): Container {
  const g = new Graphics();
  const [first, ...rest] = shape.points;
  if (!first) return g;
  g.moveTo(first.x, first.y);
  for (const p of rest) g.lineTo(p.x, p.y);
  g.stroke({ width: shape.strokeWidth, color: PLACEHOLDER_COLOR });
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
