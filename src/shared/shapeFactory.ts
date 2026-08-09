import { v4 as uuid } from "uuid";
import {
  BezierShape,
  CircleShape,
  Glow,
  LineShape,
  Point,
  RectShape,
  ShapeAnimations,
  TextShape,
} from "./types";
import { IDENTITY_TRANSFORM } from "./renderer/transform";

const DEFAULT_CROP = { x: 0, y: 0, width: 1, height: 1 };
export const DEFAULT_FILL_COLOR = "#3d4452";

interface FactoryContext {
  canvasWidth: number;
  canvasHeight: number;
  existingCount: number;
}

export const DEFAULT_GLOW: Glow = { enabled: false, intensity: 0.5, color: "#ffffff" };

export const DEFAULT_ANIMATIONS: ShapeAnimations = {
  strobe: { enabled: false, frequency: 4, target: "both" },
  colorSlide: { enabled: false, speed: 0.2, pingPong: false, target: "both" },
  pan: { enabled: false, axis: "horizontal", speed: 0.2 },
  rotation: { enabled: false, speed: 0.25 },
  scalePingPong: { enabled: false, startScale: 1, endScale: 1.3, speed: 0.5 },
};

function commonFields(name: string, ctx: FactoryContext) {
  return {
    id: uuid(),
    name: `${name} ${ctx.existingCount + 1}`,
    opacity: 1,
    blendMode: "normal" as const,
    visible: true,
    glow: DEFAULT_GLOW,
    animations: DEFAULT_ANIMATIONS,
    transform: IDENTITY_TRANSFORM,
  };
}

function mediaBoundFields(name: string, ctx: FactoryContext) {
  return {
    ...commonFields(name, ctx),
    mediaId: null,
    crop: DEFAULT_CROP,
    fillColor: DEFAULT_FILL_COLOR,
    strokeEnabled: false,
    strokeColor: "#ffffff",
    strokeWidth: 3,
  };
}

export function createRect(ctx: FactoryContext): RectShape {
  const w = ctx.canvasWidth * 0.3;
  const h = ctx.canvasHeight * 0.3;
  const cx = ctx.canvasWidth / 2;
  const cy = ctx.canvasHeight / 2;
  return {
    ...mediaBoundFields("Rect", ctx),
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
    ...mediaBoundFields("Circle", ctx),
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
    ...mediaBoundFields("Bezier", ctx),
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
    ...commonFields("Line", ctx),
    type: "line",
    strokeWidth: 6,
    color: "#f2c14e",
    points: [
      { x: cx - len / 2, y: cy },
      { x: cx + len / 2, y: cy },
    ],
  };
}

/** Sizes a new rect to a media's aspect ratio, centered at a drop position. */
export function createRectForMedia(
  ctx: FactoryContext,
  mediaId: string,
  aspectRatio: number,
  center: Point,
): RectShape {
  const maxWidth = ctx.canvasWidth * 0.4;
  const maxHeight = ctx.canvasHeight * 0.4;
  let w = maxWidth;
  let h = w / aspectRatio;
  if (h > maxHeight) {
    h = maxHeight;
    w = h * aspectRatio;
  }
  return {
    ...mediaBoundFields("Rect", ctx),
    mediaId,
    type: "rect",
    corners: [
      { x: center.x - w / 2, y: center.y - h / 2 },
      { x: center.x + w / 2, y: center.y - h / 2 },
      { x: center.x + w / 2, y: center.y + h / 2 },
      { x: center.x - w / 2, y: center.y + h / 2 },
    ],
    edgeMidpoints: {},
  };
}

export const FONT_FAMILIES = [
  "Roboto",
  "Helvetica",
  "Arial",
  "Georgia",
  "Times New Roman",
  "Courier New",
  "Impact",
  "Verdana",
];

export function createText(ctx: FactoryContext): TextShape {
  const w = ctx.canvasWidth * 0.4;
  const h = ctx.canvasHeight * 0.15;
  const cx = ctx.canvasWidth / 2;
  const cy = ctx.canvasHeight / 2;
  return {
    ...commonFields("Text", ctx),
    type: "text",
    corners: [
      { x: cx - w / 2, y: cy - h / 2 },
      { x: cx + w / 2, y: cy - h / 2 },
      { x: cx + w / 2, y: cy + h / 2 },
      { x: cx - w / 2, y: cy + h / 2 },
    ],
    edgeMidpoints: {},
    text: "Text",
    fontFamily: FONT_FAMILIES[0],
    fontSize: Math.round(ctx.canvasHeight * 0.12),
    color: "#ffffff",
    align: "center",
  };
}

export function addPointTo(shape: BezierShape | LineShape): Point[] {
  const last = shape.points[shape.points.length - 1];
  const prev = shape.points[shape.points.length - 2] ?? last;
  const dx = last.x - prev.x;
  const dy = last.y - prev.y;
  return [...shape.points, { x: last.x + (dx || 20), y: last.y + (dy || 0) }];
}
