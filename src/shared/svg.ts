export function isSvgPath(path: string): boolean {
  return path.toLowerCase().endsWith(".svg");
}

/** Length attributes are only usable when they are plain user units or pixels. */
function parseLength(raw: string | undefined): number | null {
  if (!raw) return null;
  const match = /^\s*([0-9]*\.?[0-9]+)\s*(px)?\s*$/i.exec(raw);
  if (!match) return null;
  const value = Number(match[1]);
  return value > 0 ? value : null;
}

function attribute(svgText: string, name: string): string | undefined {
  return new RegExp(`<svg\\b[^>]*?\\s${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(svgText)?.[1];
}

/**
 * Width/height ratio of an SVG, read from its own markup.
 *
 * An `<img>` cannot be trusted for this: an SVG carrying only a `viewBox`
 * reports the CSS default 300×150, which would size a dropped shape wrongly.
 * Returns null when the markup says nothing usable.
 */
export function parseSvgAspectRatio(svgText: string): number | null {
  const width = parseLength(attribute(svgText, "width"));
  const height = parseLength(attribute(svgText, "height"));
  if (width && height) return width / height;

  const viewBox = attribute(svgText, "viewBox");
  if (!viewBox) return null;

  const parts = viewBox.trim().split(/[\s,]+/).map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;

  const [, , boxWidth, boxHeight] = parts;
  return boxWidth > 0 && boxHeight > 0 ? boxWidth / boxHeight : null;
}

/**
 * Longest side to rasterise an SVG to. Vector source has no natural pixel
 * size, and this tool projects onto large surfaces — an SVG loaded at a small
 * intrinsic size (or the browser's 300×150 default for viewBox-only files)
 * would go visibly blurry once scaled up on the canvas.
 */
const SVG_RASTER_TARGET_PX = 2048;

export function resolveSvgRasterSize(svgText: string): { width: number; height: number } {
  const ratio = parseSvgAspectRatio(svgText) ?? 1;
  return ratio >= 1
    ? { width: SVG_RASTER_TARGET_PX, height: Math.round(SVG_RASTER_TARGET_PX / ratio) }
    : { width: Math.round(SVG_RASTER_TARGET_PX * ratio), height: SVG_RASTER_TARGET_PX };
}
