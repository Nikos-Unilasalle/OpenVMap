import { Point } from "../types";

const GRID_SIZE = 16;

function lerp(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function bilinear(tl: Point, tr: Point, br: Point, bl: Point, u: number, v: number): Point {
  const top = lerp(tl, tr, u);
  const bottom = lerp(bl, br, u);
  return lerp(top, bottom, v);
}

export interface WarpMeshData {
  positions: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
}

/**
 * Builds a subdivided grid mesh warped by bilinear interpolation of 4 corners.
 * Approximates perspective corner-pin without a true homography.
 */
export function buildCornerPinMesh(
  corners: [Point, Point, Point, Point],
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
      const p = bilinear(tl, tr, br, bl, u, v);
      positions[vi * 2] = p.x;
      positions[vi * 2 + 1] = p.y;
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
