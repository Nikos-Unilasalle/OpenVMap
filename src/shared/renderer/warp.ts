import { Point, RectShape } from "../types";

const GRID_SIZE = 16;

function lerp(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function quadraticBezier(p0: Point, control: Point, p2: Point, t: number): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * control.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * control.y + t * t * p2.y,
  };
}

/** Derives a bezier control point so the curve passes exactly through `mid` at t=0.5. */
function controlFromMidpoint(p0: Point, p2: Point, mid: Point): Point {
  return {
    x: 2 * mid.x - 0.5 * (p0.x + p2.x),
    y: 2 * mid.y - 0.5 * (p0.y + p2.y),
  };
}

function edgePoint(p0: Point, p2: Point, mid: Point | undefined, t: number): Point {
  if (!mid) return lerp(p0, p2, t);
  return quadraticBezier(p0, controlFromMidpoint(p0, p2, mid), p2, t);
}

export interface WarpMeshData {
  positions: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
}

/**
 * Coons patch: interpolates a grid across 4 corners, with each edge optionally
 * bowed through a user-dragged midpoint. Reduces to plain bilinear when no
 * midpoints are set.
 */
export function buildCornerPinMesh(
  corners: [Point, Point, Point, Point],
  edgeMidpoints: RectShape["edgeMidpoints"],
  crop: { x: number; y: number; width: number; height: number },
): WarpMeshData {
  const [tl, tr, br, bl] = corners;
  const cols = GRID_SIZE;
  const rows = GRID_SIZE;
  const positions = new Float32Array((cols + 1) * (rows + 1) * 2);
  const uvs = new Float32Array((cols + 1) * (rows + 1) * 2);
  const indices: number[] = [];

  let vi = 0;
  for (let row = 0; row <= rows; row++) {
    const v = row / rows;
    for (let col = 0; col <= cols; col++) {
      const u = col / cols;

      const top = edgePoint(tl, tr, edgeMidpoints.top, u);
      const bottom = edgePoint(bl, br, edgeMidpoints.bottom, u);
      const left = edgePoint(tl, bl, edgeMidpoints.left, v);
      const right = edgePoint(tr, br, edgeMidpoints.right, v);

      const bx =
        (1 - u) * (1 - v) * tl.x + u * (1 - v) * tr.x + (1 - u) * v * bl.x + u * v * br.x;
      const by =
        (1 - u) * (1 - v) * tl.y + u * (1 - v) * tr.y + (1 - u) * v * bl.y + u * v * br.y;

      const x = (1 - v) * top.x + v * bottom.x + (1 - u) * left.x + u * right.x - bx;
      const y = (1 - v) * top.y + v * bottom.y + (1 - u) * left.y + u * right.y - by;

      positions[vi * 2] = x;
      positions[vi * 2 + 1] = y;
      uvs[vi * 2] = crop.x + u * crop.width;
      uvs[vi * 2 + 1] = crop.y + v * crop.height;
      vi++;
    }
  }

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const a = row * (cols + 1) + col;
      const b = a + 1;
      const c = a + (cols + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  return { positions, uvs, indices: Uint32Array.from(indices) };
}

/** Traces the warped boundary (following curved edges) as a closed polygon, for drawing an outline. */
export function buildWarpedPerimeter(
  corners: [Point, Point, Point, Point],
  edgeMidpoints: RectShape["edgeMidpoints"],
  segments = GRID_SIZE,
): Point[] {
  const [tl, tr, br, bl] = corners;
  const points: Point[] = [];

  for (let i = 0; i <= segments; i++) points.push(edgePoint(tl, tr, edgeMidpoints.top, i / segments));
  for (let i = 1; i <= segments; i++) points.push(edgePoint(tr, br, edgeMidpoints.right, i / segments));
  for (let i = 1; i <= segments; i++)
    points.push(edgePoint(bl, br, edgeMidpoints.bottom, 1 - i / segments));
  for (let i = 1; i < segments; i++) points.push(edgePoint(tl, bl, edgeMidpoints.left, 1 - i / segments));

  return points;
}
