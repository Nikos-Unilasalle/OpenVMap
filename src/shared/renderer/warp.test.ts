import { describe, expect, test } from "vitest";
import { buildCornerPinMesh, buildWarpedPerimeter } from "./warp";
import { Point } from "../types";

const SQUARE: [Point, Point, Point, Point] = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
];
const FULL_CROP = { x: 0, y: 0, width: 1, height: 1 };

function vertexAt(positions: Float32Array, index: number): Point {
  return { x: positions[index * 2], y: positions[index * 2 + 1] };
}

describe("buildCornerPinMesh", () => {
  test("pins the mesh corners to the shape corners", () => {
    const { positions } = buildCornerPinMesh(SQUARE, {}, FULL_CROP);
    const cols = 16;
    const lastRowStart = cols * (cols + 1);

    expect(vertexAt(positions, 0)).toEqual({ x: 0, y: 0 });
    expect(vertexAt(positions, cols)).toEqual({ x: 100, y: 0 });
    expect(vertexAt(positions, lastRowStart)).toEqual({ x: 0, y: 100 });
    expect(vertexAt(positions, lastRowStart + cols)).toEqual({ x: 100, y: 100 });
  });

  test("produces a flat bilinear grid when no midpoints are set", () => {
    const { positions } = buildCornerPinMesh(SQUARE, {}, FULL_CROP);
    const cols = 16;
    const centreIndex = (cols / 2) * (cols + 1) + cols / 2;

    expect(vertexAt(positions, centreIndex).x).toBeCloseTo(50);
    expect(vertexAt(positions, centreIndex).y).toBeCloseTo(50);
  });

  test("bows the surface when an edge midpoint is dragged", () => {
    const bowed = buildCornerPinMesh(SQUARE, { top: { x: 50, y: -40 } }, FULL_CROP);
    const cols = 16;
    const topMiddle = vertexAt(bowed.positions, cols / 2);

    expect(topMiddle.y).toBeCloseTo(-40);
  });

  test("emits uvs spanning the crop rectangle", () => {
    const crop = { x: 0.25, y: 0.5, width: 0.5, height: 0.25 };
    const { uvs } = buildCornerPinMesh(SQUARE, {}, crop);
    const cols = 16;
    const lastIndex = cols * (cols + 1) + cols;

    expect(uvs[0]).toBeCloseTo(0.25);
    expect(uvs[1]).toBeCloseTo(0.5);
    expect(uvs[lastIndex * 2]).toBeCloseTo(0.75);
    expect(uvs[lastIndex * 2 + 1]).toBeCloseTo(0.75);
  });

  test("indices stay within the vertex range", () => {
    const { positions, indices } = buildCornerPinMesh(SQUARE, {}, FULL_CROP);
    const vertexCount = positions.length / 2;

    expect(indices.length % 3).toBe(0);
    expect(Math.max(...indices)).toBeLessThan(vertexCount);
  });
});

describe("buildWarpedPerimeter", () => {
  test("traces a closed loop that starts at the top-left corner", () => {
    const perimeter = buildWarpedPerimeter(SQUARE, {}, 4);

    expect(perimeter[0]).toEqual({ x: 0, y: 0 });
    expect(perimeter).toHaveLength(4 * 4);
  });

  test("follows a dragged midpoint instead of the straight edge", () => {
    const perimeter = buildWarpedPerimeter(SQUARE, { top: { x: 50, y: -30 } }, 4);
    const topMiddle = perimeter[2];

    expect(topMiddle.y).toBeCloseTo(-30);
  });
});
