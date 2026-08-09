import { describe, expect, test } from "vitest";
import {
  IDENTITY_TRANSFORM,
  degreesToRadians,
  isIdentity,
  localToWorld,
  radiansToDegrees,
  shapeCenter,
  worldToLocal,
} from "./transform";
import { createCircle, createLine, createRect, createText } from "../shapeFactory";
import { ShapeTransform } from "../types";

const CTX = { canvasWidth: 1920, canvasHeight: 1080, existingCount: 0 };
const CENTER = { x: 100, y: 100 };

describe("isIdentity", () => {
  test("recognises an untouched transform", () => {
    expect(isIdentity(IDENTITY_TRANSFORM)).toBe(true);
  });

  test("rejects any rotation or scale", () => {
    expect(isIdentity({ rotation: 0.1, scaleX: 1, scaleY: 1 })).toBe(false);
    expect(isIdentity({ rotation: 0, scaleX: 2, scaleY: 1 })).toBe(false);
    expect(isIdentity({ rotation: 0, scaleX: 1, scaleY: 0.5 })).toBe(false);
  });
});

describe("localToWorld", () => {
  test("leaves points untouched under the identity transform", () => {
    const point = { x: 150, y: 20 };

    expect(localToWorld(point, IDENTITY_TRANSFORM, CENTER)).toEqual(point);
  });

  test("keeps the centre fixed however the shape is transformed", () => {
    const t: ShapeTransform = { rotation: 1.2, scaleX: 3, scaleY: 0.4 };
    const result = localToWorld(CENTER, t, CENTER);

    expect(result.x).toBeCloseTo(CENTER.x);
    expect(result.y).toBeCloseTo(CENTER.y);
  });

  test("a quarter turn sends +X to +Y", () => {
    const t: ShapeTransform = { rotation: Math.PI / 2, scaleX: 1, scaleY: 1 };
    const result = localToWorld({ x: 200, y: 100 }, t, CENTER);

    expect(result.x).toBeCloseTo(100);
    expect(result.y).toBeCloseTo(200);
  });

  test("scales distance from the centre", () => {
    const t: ShapeTransform = { rotation: 0, scaleX: 2, scaleY: 3 };
    const result = localToWorld({ x: 110, y: 110 }, t, CENTER);

    expect(result.x).toBeCloseTo(120);
    expect(result.y).toBeCloseTo(130);
  });
});

describe("worldToLocal", () => {
  test("round-trips every combination back to the original point", () => {
    const transforms: ShapeTransform[] = [
      { rotation: 0, scaleX: 1, scaleY: 1 },
      { rotation: Math.PI / 3, scaleX: 1, scaleY: 1 },
      { rotation: 0, scaleX: 2.5, scaleY: 0.4 },
      { rotation: -2.1, scaleX: 1.7, scaleY: 3.2 },
    ];
    const point = { x: 321, y: -45 };

    for (const t of transforms) {
      const roundTripped = worldToLocal(localToWorld(point, t, CENTER), t, CENTER);
      expect(roundTripped.x).toBeCloseTo(point.x);
      expect(roundTripped.y).toBeCloseTo(point.y);
    }
  });

  test("survives a zero scale instead of dividing by zero", () => {
    const t: ShapeTransform = { rotation: 0, scaleX: 0, scaleY: 0 };
    const result = worldToLocal({ x: 150, y: 150 }, t, CENTER);

    expect(Number.isFinite(result.x)).toBe(true);
    expect(Number.isFinite(result.y)).toBe(true);
  });
});

describe("shapeCenter", () => {
  test("a rect centres on its corners", () => {
    const rect = createRect(CTX);

    expect(shapeCenter(rect).x).toBeCloseTo(960);
    expect(shapeCenter(rect).y).toBeCloseTo(540);
  });

  test("a circle centres on its own centre", () => {
    const circle = createCircle(CTX);

    expect(shapeCenter(circle)).toEqual(circle.center);
  });

  test("a line centres between its points", () => {
    const line = createLine(CTX);

    expect(shapeCenter(line).x).toBeCloseTo(960);
  });

  test("text centres on its position", () => {
    const text = createText(CTX);

    expect(shapeCenter(text)).toEqual(text.position);
  });
});

describe("angle conversion", () => {
  test("round-trips degrees through radians", () => {
    for (const degrees of [0, 45, -90, 179]) {
      expect(radiansToDegrees(degreesToRadians(degrees))).toBeCloseTo(degrees);
    }
  });

  test("half a turn is pi radians", () => {
    expect(degreesToRadians(180)).toBeCloseTo(Math.PI);
  });
});
