import {
  Container,
  Graphics,
  MeshSimple,
  Renderer,
  Sprite,
  Texture,
  TilingSprite,
} from "pixi.js";
import { GlowFilter } from "pixi-filters";
import { Crop, PanAxis, Point, Shape } from "../types";
import { buildCornerPinMesh, buildWarpedPerimeter } from "./warp";
import { isIdentity, shapeCenter } from "./transform";
import { acquireTextTexture, textTextureKey } from "./textTextures";
import {
  affects,
  colorSlideTurns,
  hexToTint,
  isStrobeOn,
  panOffset,
  pingPongScale,
  rotationSpin,
  shiftHue,
} from "./animation";

const GLOW_MAX_DISTANCE = 40;
const GLOW_MAX_STRENGTH = 4;
/** Saturated starting hue for colourising media, which has no colour of its own. */
const COLORIZE_BASE = "#ff0000";
const FULL_CROP: Crop = { x: 0, y: 0, width: 1, height: 1 };

/** Traces a shape's outline onto a Graphics, without filling or stroking it. */
type PathTracer = (g: Graphics) => void;

/** Applies the current frame of a shape's animations. Time is in seconds. */
export type ShapeAnimator = (elapsedSeconds: number) => void;

/** Scrolls a shape's media by a normalised offset; supplied by whichever media path was built. */
type PanUpdater = (offset: number, axis: PanAxis) => void;

export function boundingBox(points: Point[]) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

function polylineTracer(points: Point[], closed: boolean): PathTracer {
  return (g) => {
    const [first, ...rest] = points;
    if (!first) return;
    g.moveTo(first.x, first.y);
    for (const p of rest) g.lineTo(p.x, p.y);
    if (closed) g.closePath();
  };
}

/**
 * Fills and strokes are drawn in white and coloured via `tint`, so the colour
 * slide animation is a per-frame tint assignment rather than a redraw.
 */
function buildBody(
  texture: Texture | null,
  bounds: { x: number; y: number; width: number; height: number },
  crop: Crop,
  tracePath: PathTracer,
  fillColor: string,
  wrapMedia: boolean,
): { container: Container; tinted: Container; panUpdater: PanUpdater | null } {
  const container = new Container();

  if (!texture) {
    const solid = new Graphics();
    tracePath(solid);
    solid.fill(0xffffff);
    solid.tint = hexToTint(fillColor);
    container.addChild(solid);
    return { container, tinted: solid, panUpdater: null };
  }

  const mask = new Graphics();
  tracePath(mask);
  mask.fill(0xffffff);

  const width = bounds.width / crop.width;
  const height = bounds.height / crop.height;
  const x = bounds.x - crop.x * width;
  const y = bounds.y - crop.y * height;

  // A TilingSprite repeats its texture, which is what lets a pan wrap the media
  // on itself instead of scrolling empty space into view.
  const media = wrapMedia
    ? new TilingSprite({ texture, width, height, x, y })
    : new Sprite(texture);

  if (media instanceof TilingSprite) {
    media.tileScale.set(width / texture.width, height / texture.height);
  } else {
    media.x = x;
    media.y = y;
    media.width = width;
    media.height = height;
  }

  container.addChild(media);
  container.addChild(mask);
  container.mask = mask;

  const panUpdater =
    media instanceof TilingSprite
      ? (offset: number, axis: PanAxis) => {
          if (axis === "horizontal") media.tilePosition.x = -offset * width;
          else media.tilePosition.y = -offset * height;
        }
      : null;

  return { container, tinted: media, panUpdater };
}

/**
 * Scrolls a warped rect's texture by shifting its UVs, so the corner-pin warp
 * survives the pan. `repeat` addressing makes the media wrap on itself.
 */
function buildMeshPanUpdater(mesh: MeshSimple, texture: Texture, baseUvs: Float32Array): PanUpdater {
  texture.source.addressMode = "repeat";
  const buffer = mesh.geometry.getBuffer("aUV");

  return (offset, axis) => {
    const data = buffer.data;
    const dx = axis === "horizontal" ? offset : 0;
    const dy = axis === "vertical" ? offset : 0;
    for (let i = 0; i < baseUvs.length; i += 2) {
      data[i] = baseUvs[i] + dx;
      data[i + 1] = baseUvs[i + 1] + dy;
    }
    buffer.update();
  };
}

function addOutline(outer: Container, tracePath: PathTracer, width: number, color: string): Graphics {
  const outline = new Graphics();
  tracePath(outline);
  outline.stroke({ width, color: 0xffffff });
  outline.tint = hexToTint(color);
  outer.addChild(outline);
  return outline;
}

/**
 * Wires the shape's animation parameters to the display objects they drive.
 * Returns null when nothing on this shape animates, so the ticker can skip it.
 */
function buildAnimator(
  shape: Shape,
  parts: {
    outer: Container;
    body: Container | null;
    outline: Graphics | null;
    panUpdater: PanUpdater | null;
  },
  baseMediaColor: string,
  baseStrokeColor: string,
): ShapeAnimator | null {
  const { strobe, colorSlide, pan, rotation: spin, scalePingPong } = shape.animations;
  const panActive = pan.enabled && parts.panUpdater !== null;
  if (!strobe.enabled && !colorSlide.enabled && !panActive && !spin.enabled && !scalePingPong.enabled) {
    return null;
  }

  const baseRotation = shape.transform.rotation;

  return (elapsedSeconds) => {
    if (strobe.enabled) {
      const on = isStrobeOn(elapsedSeconds, strobe);
      if (parts.body && affects(strobe, "media")) parts.body.visible = on;
      if (parts.outline && affects(strobe, "stroke")) parts.outline.visible = on;
    }

    if (colorSlide.enabled) {
      const turns = colorSlideTurns(elapsedSeconds, colorSlide);
      if (parts.body && affects(colorSlide, "media")) {
        parts.body.tint = shiftHue(baseMediaColor, turns);
      }
      if (parts.outline && affects(colorSlide, "stroke")) {
        parts.outline.tint = shiftHue(baseStrokeColor, turns);
      }
    }

    if (panActive) parts.panUpdater?.(panOffset(elapsedSeconds, pan), pan.axis);

    // Spin adds to the shape's own rotation, so a manually rotated shape keeps
    // spinning from wherever it was pointed rather than snapping to 0.
    if (spin.enabled) parts.outer.rotation = baseRotation + rotationSpin(elapsedSeconds, spin);

    // Scale ping-pong is two absolute sizes, not a modifier on the static
    // scale, so it replaces outer.scale outright while active.
    if (scalePingPong.enabled) {
      const s = pingPongScale(elapsedSeconds, scalePingPong);
      parts.outer.scale.set(s, s);
    }
  };
}

/**
 * Glows the stroke when the shape has one, so the outline itself lights up
 * rather than a halo being drawn around the whole silhouette. Shapes with no
 * stroke fall back to glowing their body.
 */
function applyGlow(shape: Shape, outline: Graphics | null, body: Container | null): void {
  if (!shape.glow.enabled) return;
  const target = outline ?? body;
  if (!target) return;

  const intensity = Math.max(0, Math.min(1, shape.glow.intensity));
  target.filters = [
    new GlowFilter({
      distance: Math.max(2, GLOW_MAX_DISTANCE * intensity),
      outerStrength: GLOW_MAX_STRENGTH * intensity,
      innerStrength: 0,
      color: hexToTint(shape.glow.color),
      quality: 0.3,
    }),
  ];
}

export function buildShapeDisplay(
  shape: Shape,
  texture: Texture | null,
  onSelect?: (shapeId: string) => void,
  renderer?: Renderer,
): { display: Container; animate: ShapeAnimator | null; textTextureKeyUsed: string | null } {
  const outer = new Container();
  let body: Container | null = null;
  let outline: Graphics | null = null;
  let panUpdater: PanUpdater | null = null;
  let baseMediaColor = "#ffffff";
  let baseStrokeColor = "#ffffff";
  /** Cached text texture this display holds a reference to, if any. */
  let textTextureKeyUsed: string | null = null;

  if (shape.type === "line") {
    const stroke = new Graphics();
    polylineTracer(shape.points, false)(stroke);
    stroke.stroke({ width: shape.strokeWidth, color: 0xffffff });
    stroke.tint = hexToTint(shape.color);
    outer.addChild(stroke);
    outline = stroke;
    baseStrokeColor = shape.color;
  } else if (shape.type === "text") {
    baseMediaColor = shape.color;

    // Rendered to a texture so the corner-pin mesh can warp it: a Text object
    // cannot be deformed directly. The texture is cached by appearance, so
    // dragging a corner reuses it instead of re-rasterising every frame.
    if (renderer) {
      const textTexture = acquireTextTexture(shape, renderer);
      textTextureKeyUsed = textTextureKey(shape);
      const { positions, uvs, indices } = buildCornerPinMesh(shape.corners, shape.edgeMidpoints, FULL_CROP);
      const mesh = new MeshSimple({ texture: textTexture, vertices: positions, uvs, indices });
      mesh.tint = hexToTint(shape.color);
      outer.addChild(mesh);
      body = mesh;
    }
  } else {
    const wrapMedia = shape.animations.pan.enabled;
    // Media is tinted from a fully saturated base: rotating the hue of white
    // (saturation 0) would leave it white and the slide would do nothing.
    baseMediaColor = shape.mediaId ? COLORIZE_BASE : shape.fillColor;
    baseStrokeColor = shape.strokeColor;

    let tracePath: PathTracer;
    let bounds: { x: number; y: number; width: number; height: number };

    if (shape.type === "rect") {
      tracePath = polylineTracer(buildWarpedPerimeter(shape.corners, shape.edgeMidpoints), true);
      bounds = boundingBox(shape.corners);
    } else if (shape.type === "circle") {
      tracePath = (g) => void g.ellipse(shape.center.x, shape.center.y, shape.radiusX, shape.radiusY);
      bounds = {
        x: shape.center.x - shape.radiusX,
        y: shape.center.y - shape.radiusY,
        width: shape.radiusX * 2,
        height: shape.radiusY * 2,
      };
    } else {
      tracePath = polylineTracer(shape.points, shape.closed);
      bounds = boundingBox(shape.points);
    }

    // A textured rect always renders through the corner-pin mesh so the warp is
    // preserved; panning shifts its UVs rather than swapping in a tiling sprite.
    if (shape.type === "rect" && texture) {
      const { positions, uvs, indices } = buildCornerPinMesh(shape.corners, shape.edgeMidpoints, shape.crop);
      const mesh = new MeshSimple({ texture, vertices: positions, uvs, indices });
      outer.addChild(mesh);
      body = mesh;
      if (wrapMedia) panUpdater = buildMeshPanUpdater(mesh, texture, Float32Array.from(uvs));
    } else {
      const built = buildBody(texture, bounds, shape.crop, tracePath, shape.fillColor, wrapMedia);
      outer.addChild(built.container);
      body = built.tinted;
      panUpdater = built.panUpdater;
    }

    if (shape.strokeEnabled) {
      outline = addOutline(outer, tracePath, shape.strokeWidth, shape.strokeColor);
    }
  }

  // Rotation and scale are a display transform about the shape's centre, so the
  // stored geometry stays in plain scene coordinates. The pivot is needed not
  // just for a static transform but whenever rotation/scale animate too —
  // without it they would spin or grow around the canvas origin instead of the
  // shape's own centre.
  const { rotation: spin, scalePingPong } = shape.animations;
  if (!isIdentity(shape.transform) || spin.enabled || scalePingPong.enabled) {
    const center = shapeCenter(shape);
    outer.pivot.set(center.x, center.y);
    outer.position.set(center.x, center.y);
    outer.rotation = shape.transform.rotation;
    outer.scale.set(shape.transform.scaleX, shape.transform.scaleY);
  }

  outer.alpha = shape.opacity;
  outer.visible = shape.visible;
  outer.blendMode = shape.blendMode;
  applyGlow(shape, outline, body);

  if (onSelect) {
    outer.eventMode = "static";
    outer.cursor = "pointer";
    outer.on("pointerdown", (event) => {
      event.stopPropagation();
      onSelect(shape.id);
    });
  }

  return {
    display: outer,
    animate: buildAnimator(shape, { outer, body, outline, panUpdater }, baseMediaColor, baseStrokeColor),
    textTextureKeyUsed,
  };
}
