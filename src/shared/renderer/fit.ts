interface Point {
  x: number;
  y: number;
}

export interface CanvasFit {
  scale: number;
  offsetX: number;
  offsetY: number;
}

/** Scale-to-fit + center a fixed-size canvas within an arbitrarily sized host. */
export function computeCanvasFit(
  hostWidth: number,
  hostHeight: number,
  canvasWidth: number,
  canvasHeight: number,
): CanvasFit {
  const scale = Math.min(hostWidth / canvasWidth, hostHeight / canvasHeight);
  return {
    scale,
    offsetX: (hostWidth - canvasWidth * scale) / 2,
    offsetY: (hostHeight - canvasHeight * scale) / 2,
  };
}

/** Converts a viewport-relative client point (e.g. from a drop event) into scene-space coordinates. */
export function clientToSceneCoords(
  clientX: number,
  clientY: number,
  hostRect: { left: number; top: number; width: number; height: number },
  canvasWidth: number,
  canvasHeight: number,
): Point {
  const { scale, offsetX, offsetY } = computeCanvasFit(hostRect.width, hostRect.height, canvasWidth, canvasHeight);
  return {
    x: (clientX - hostRect.left - offsetX) / scale,
    y: (clientY - hostRect.top - offsetY) / scale,
  };
}
