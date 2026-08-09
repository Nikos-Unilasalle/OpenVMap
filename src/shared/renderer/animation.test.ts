import { describe, expect, test } from "vitest";
import {
  affects,
  colorSlideTurns,
  hexToTint,
  isStrobeOn,
  panOffset,
  sawtooth,
  shiftHue,
  triangle,
} from "./animation";

describe("sawtooth", () => {
  test("rises from 0 towards 1 across a cycle then resets", () => {
    expect(sawtooth(0, 1)).toBeCloseTo(0);
    expect(sawtooth(0.25, 1)).toBeCloseTo(0.25);
    expect(sawtooth(0.999, 1)).toBeCloseTo(0.999);
    expect(sawtooth(1, 1)).toBeCloseTo(0);
  });

  test("stays within [0,1) for large elapsed times", () => {
    for (const t of [12.3, 999.7, 84000]) {
      const value = sawtooth(t, 0.37);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe("triangle", () => {
  test("rises to 1 at the half cycle and returns to 0", () => {
    expect(triangle(0, 1)).toBeCloseTo(0);
    expect(triangle(1, 1)).toBeCloseTo(1);
    expect(triangle(2, 1)).toBeCloseTo(0);
  });

  test("never leaves [0,1]", () => {
    for (let t = 0; t < 10; t += 0.13) {
      const value = triangle(t, 0.8);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });
});

describe("isStrobeOn", () => {
  const strobe = { enabled: true, frequency: 2, target: "both" as const };

  test("alternates on and off within a cycle", () => {
    expect(isStrobeOn(0, strobe)).toBe(true);
    expect(isStrobeOn(0.3, strobe)).toBe(false);
    expect(isStrobeOn(0.5, strobe)).toBe(true);
  });

  test("stays on when disabled", () => {
    expect(isStrobeOn(0.3, { ...strobe, enabled: false })).toBe(true);
  });

  test("stays on rather than dividing by zero at zero frequency", () => {
    expect(isStrobeOn(1.7, { ...strobe, frequency: 0 })).toBe(true);
  });
});

describe("colorSlideTurns", () => {
  const slide = { enabled: true, speed: 1, pingPong: false, target: "both" as const };

  test("returns no shift when disabled", () => {
    expect(colorSlideTurns(5, { ...slide, enabled: false })).toBe(0);
  });

  test("wraps continuously when not ping-ponging", () => {
    expect(colorSlideTurns(0.5, slide)).toBeCloseTo(0.5);
    expect(colorSlideTurns(1, slide)).toBeCloseTo(0);
  });

  test("reverses at the top when ping-ponging", () => {
    const pingPong = { ...slide, pingPong: true };

    expect(colorSlideTurns(1, pingPong)).toBeCloseTo(1);
    expect(colorSlideTurns(2, pingPong)).toBeCloseTo(0);
  });
});

describe("panOffset", () => {
  test("returns no offset when disabled", () => {
    expect(panOffset(3, { enabled: false, axis: "horizontal", speed: 1 })).toBe(0);
  });

  test("advances and wraps within [0,1)", () => {
    const pan = { enabled: true, axis: "horizontal" as const, speed: 1 };

    expect(panOffset(0.25, pan)).toBeCloseTo(0.25);
    expect(panOffset(1.25, pan)).toBeCloseTo(0.25);
  });

  test("runs backwards for a negative speed", () => {
    const pan = { enabled: true, axis: "horizontal" as const, speed: -1 };

    expect(panOffset(0.25, pan)).toBeCloseTo(0.75);
  });
});

describe("colour helpers", () => {
  test("packs hex into a Pixi tint", () => {
    expect(hexToTint("#ff8000")).toBe(0xff8000);
    expect(hexToTint("#000000")).toBe(0x000000);
  });

  test("a full turn returns the original colour", () => {
    expect(shiftHue("#ff0000", 1)).toBe(0xff0000);
  });

  test("a third of a turn walks red towards green", () => {
    expect(shiftHue("#ff0000", 1 / 3)).toBe(0x00ff00);
  });

  test("greys have no hue to rotate", () => {
    expect(shiftHue("#808080", 0.5)).toBe(0x808080);
  });
});

describe("affects", () => {
  test("both covers each part", () => {
    expect(affects({ target: "both" }, "media")).toBe(true);
    expect(affects({ target: "both" }, "stroke")).toBe(true);
  });

  test("a specific target excludes the other part", () => {
    expect(affects({ target: "media" }, "stroke")).toBe(false);
    expect(affects({ target: "stroke" }, "media")).toBe(false);
  });
});
