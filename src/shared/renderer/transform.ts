import { Point, Shape, ShapeTransform } from "../types";

export const IDENTITY_TRANSFORM: ShapeTransform = { rotation: 0, scaleX: 1, scaleY: 1 };

export function isIdentity(t: ShapeTransform): boolean {
  return t.rotation === 0 && t.scaleX === 1 && t.scaleY === 1;
}

function averagePoint(points: Point[]): Point {
  const n = points.length || 1;
  return {
    x: points.reduce((sum, p) => sum + p.x, 0) / n,
    y: points.reduce((sum, p) => sum + p.y, 0) / n,
  };
}

/**
 * The point a shape rotates and scales about. Geometry stays in untransformed
 * scene coordinates, so this is derived rather than stored.
 */
export function shapeCenter(shape: Shape): Point {
  switch (shape.type) {
    case "rect":
      return averagePoint(shape.corners);
    case "circle":
      return shape.center;
    case "bezier":
    case "line":
      return averagePoint(shape.points);
    case "text":
      return shape.position;
  }
}

/** Applies a shape's rotation and scale about its centre. */
export function localToWorld(point: Point, transform: ShapeTransform, center: Point): Point {
  const dx = (point.x - center.x) * transform.scaleX;
  const dy = (point.y - center.y) * transform.scaleY;
  const cos = Math.cos(transform.rotation);
  const sin = Math.sin(transform.rotation);
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

/**
 * Inverse of {@link localToWorld}: turns a pointer position back into the
 * untransformed coordinates the shape's geometry is stored in, so dragging a
 * handle on a rotated shape writes the right value.
 */
export function worldToLocal(point: Point, transform: ShapeTransform, center: Point): Point {
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  const cos = Math.cos(-transform.rotation);
  const sin = Math.sin(-transform.rotation);
  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  return {
    x: center.x + rx / (transform.scaleX || 1),
    y: center.y + ry / (transform.scaleY || 1),
  };
}

export function radiansToDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

export function degreesToRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}
