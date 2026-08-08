import { v4 as uuid } from "uuid";
import { BezierShape, CircleShape, LineShape, Point, RectShape } from "./types";

const DEFAULT_CROP = { x: 0, y: 0, width: 1, height: 1 };

interface FactoryContext {
  canvasWidth: number;
  canvasHeight: number;
  existingCount: number;
}

function baseFields(name: string, ctx: FactoryContext) {
  return {
    id: uuid(),
    name: `${name} ${ctx.existingCount + 1}`,
    mediaId: null,
    opacity: 1,
    blendMode: "normal" as const,
    visible: true,
    crop: DEFAULT_CROP,
  };
}

export function createRect(ctx: FactoryContext): RectShape {
  const w = ctx.canvasWidth * 0.3;
  const h = ctx.canvasHeight * 0.3;
  const cx = ctx.canvasWidth / 2;
  const cy = ctx.canvasHeight / 2;
  return {
    ...baseFields("Rect", ctx),
    type: "rect",
    corners: [
      { x: cx - w / 2, y: cy - h / 2 },
      { x: cx + w / 2, y: cy - h / 2 },
      { x: cx + w / 2, y: cy + h / 2 },
      { x: cx - w / 2, y: cy + h / 2 },
    ],
    edgeMidpoints: {},
  };
}

export function createCircle(ctx: FactoryContext): CircleShape {
  return {
    ...baseFields("Circle", ctx),
    type: "circle",
    center: { x: ctx.canvasWidth / 2, y: ctx.canvasHeight / 2 },
    radiusX: ctx.canvasWidth * 0.15,
    radiusY: ctx.canvasWidth * 0.15,
  };
}

export function createBezier(ctx: FactoryContext): BezierShape {
  const cx = ctx.canvasWidth / 2;
  const cy = ctx.canvasHeight / 2;
  const r = ctx.canvasWidth * 0.15;
  return {
    ...baseFields("Bezier", ctx),
    type: "bezier",
    closed: true,
    points: [
      { x: cx, y: cy - r },
      { x: cx + r, y: cy },
      { x: cx, y: cy + r },
      { x: cx - r, y: cy },
    ],
  };
}

export function createLine(ctx: FactoryContext): LineShape {
  const cx = ctx.canvasWidth / 2;
  const cy = ctx.canvasHeight / 2;
  const len = ctx.canvasWidth * 0.2;
  return {
    ...baseFields("Line", ctx),
    type: "line",
    strokeWidth: 6,
    points: [
      { x: cx - len / 2, y: cy },
      { x: cx + len / 2, y: cy },
    ],
  };
}

export function addPointTo(shape: BezierShape | LineShape): Point[] {
  const last = shape.points[shape.points.length - 1];
  const prev = shape.points[shape.points.length - 2] ?? last;
  const dx = last.x - prev.x;
  const dy = last.y - prev.y;
  return [...shape.points, { x: last.x + (dx || 20), y: last.y + (dy || 0) }];
}
