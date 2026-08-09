import { describe, expect, test } from "vitest";
import { textTextureKey } from "./textTextures";
import { createText } from "../shapeFactory";
import { TextShape } from "../types";

const CTX = { canvasWidth: 1920, canvasHeight: 1080, existingCount: 0 };

function textShape(overrides: Partial<TextShape> = {}): TextShape {
  return { ...createText(CTX), ...overrides };
}

describe("textTextureKey", () => {
  test("is stable when only the geometry changes", () => {
    const base = textShape();
    const dragged = textShape({
      corners: [
        { x: 0, y: 0 },
        { x: 50, y: 3 },
        { x: 40, y: 90 },
        { x: -5, y: 80 },
      ],
      edgeMidpoints: { top: { x: 25, y: -20 } },
    });

    // A corner drag must reuse the texture, otherwise every pointer move
    // re-rasterises and frees the texture the renderer is still drawing.
    expect(textTextureKey(dragged)).toBe(textTextureKey(base));
  });

  test("is stable when only the colour changes, since the mesh tints it", () => {
    expect(textTextureKey(textShape({ color: "#ff0000" }))).toBe(
      textTextureKey(textShape({ color: "#00ff00" })),
    );
  });

  test("is stable across transform changes", () => {
    const rotated = textShape({ transform: { rotation: 1.2, scaleX: 2, scaleY: 2, pivot: null } });

    expect(textTextureKey(rotated)).toBe(textTextureKey(textShape()));
  });

  test("changes when the wording changes", () => {
    expect(textTextureKey(textShape({ text: "one" }))).not.toBe(textTextureKey(textShape({ text: "two" })));
  });

  test("changes when the font, size or alignment changes", () => {
    const base = textTextureKey(textShape());

    expect(textTextureKey(textShape({ fontFamily: "Georgia" }))).not.toBe(base);
    expect(textTextureKey(textShape({ fontSize: 12 }))).not.toBe(base);
    expect(textTextureKey(textShape({ align: "left" }))).not.toBe(base);
  });

  test("distinguishes wordings that would otherwise concatenate alike", () => {
    expect(textTextureKey(textShape({ text: "a", fontFamily: "b" }))).not.toBe(
      textTextureKey(textShape({ text: "a b" })),
    );
  });
});
