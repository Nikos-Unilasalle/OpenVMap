import { describe, expect, test } from "vitest";
import { clientToSceneCoords, computeCanvasFit } from "./fit";

describe("computeCanvasFit", () => {
  test("letterboxes vertically when the host is wider than the canvas", () => {
    const fit = computeCanvasFit(2000, 1080, 1920, 1080);

    expect(fit.scale).toBe(1);
    expect(fit.offsetX).toBe(40);
    expect(fit.offsetY).toBe(0);
  });

  test("letterboxes horizontally when the host is taller than the canvas", () => {
    const fit = computeCanvasFit(1920, 1200, 1920, 1080);

    expect(fit.scale).toBe(1);
    expect(fit.offsetX).toBe(0);
    expect(fit.offsetY).toBe(60);
  });

  test("scales down to the limiting axis", () => {
    const fit = computeCanvasFit(960, 1080, 1920, 1080);

    expect(fit.scale).toBe(0.5);
  });
});

describe("clientToSceneCoords", () => {
  const hostRect = { left: 100, top: 50, width: 960, height: 540 };

  test("maps the host centre to the canvas centre", () => {
    const point = clientToSceneCoords(100 + 480, 50 + 270, hostRect, 1920, 1080);

    expect(point.x).toBeCloseTo(960);
    expect(point.y).toBeCloseTo(540);
  });

  test("maps the host origin to the canvas origin", () => {
    const point = clientToSceneCoords(100, 50, hostRect, 1920, 1080);

    expect(point.x).toBeCloseTo(0);
    expect(point.y).toBeCloseTo(0);
  });

  test("accounts for letterbox offset when aspect ratios differ", () => {
    // 1000x540 host showing a 1920x1080 canvas => scale 0.5, 20px bars left/right.
    const wideRect = { left: 0, top: 0, width: 1000, height: 540 };
    const point = clientToSceneCoords(20, 0, wideRect, 1920, 1080);

    expect(point.x).toBeCloseTo(0);
  });
});
