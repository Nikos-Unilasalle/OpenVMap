import { Renderer, Text, TextStyle, Texture } from "pixi.js";
import { TextShape } from "../types";

/** Supersampling so warped text stays crisp when enlarged. */
const RESOLUTION = 2;

interface Entry {
  texture: Texture;
  refs: number;
}

const cache = new Map<string, Entry>();

/**
 * Identifies a rasterised text image. Deliberately excludes geometry and
 * colour: dragging a corner or sliding the hue must not invalidate the texture,
 * because the mesh warps it and the tint colours it.
 */
export function textTextureKey(shape: TextShape): string {
  // NUL-separated: the wording is free-form, so a printable separator could
  // let it run into the next field and collide with a different appearance.
  return [shape.text, shape.fontFamily, shape.fontSize, shape.align].join("\u0000");
}

/**
 * Returns the texture for a text shape, rendering it only the first time a
 * given appearance is needed. Shapes sharing an appearance share the texture.
 */
export function acquireTextTexture(shape: TextShape, renderer: Renderer): Texture {
  const key = textTextureKey(shape);
  const existing = cache.get(key);
  if (existing) {
    existing.refs++;
    return existing.texture;
  }

  const label = new Text({
    // An empty string would rasterise to a zero-sized texture.
    text: shape.text || " ",
    style: new TextStyle({
      fontFamily: shape.fontFamily,
      fontSize: shape.fontSize,
      // Drawn white so the mesh's tint carries the colour, which keeps the
      // colour-slide animation a per-frame tint change rather than a re-render.
      fill: 0xffffff,
      align: shape.align,
    }),
  });

  const texture = renderer.generateTexture({ target: label, resolution: RESOLUTION });
  label.destroy();
  cache.set(key, { texture, refs: 1 });
  return texture;
}

/**
 * Drops a reference. The texture is freed on the next frame rather than
 * immediately: destroying one while the renderer still has it bound corrupts
 * its state and takes down the whole render loop.
 */
export function releaseTextTexture(key: string): void {
  const entry = cache.get(key);
  if (!entry) return;

  entry.refs--;
  if (entry.refs > 0) return;

  cache.delete(key);
  requestAnimationFrame(() => entry.texture.destroy(true));
}
