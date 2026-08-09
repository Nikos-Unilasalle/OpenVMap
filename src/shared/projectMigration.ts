import { v4 as uuid } from "uuid";
import {
  AnimationTarget,
  AudioTrack,
  BlendMode,
  Crop,
  Glow,
  ShapeAnimations,
  DEFAULT_CANVAS_HEIGHT,
  DEFAULT_CANVAS_WIDTH,
  MediaAsset,
  Point,
  Project,
  Scene,
  Shape,
  ShapeTransform,
  TransitionEasing,
} from "./types";
import {
  DEFAULT_ANIMATIONS,
  DEFAULT_FILL_COLOR,
  DEFAULT_GLOW,
  FONT_FAMILIES,
} from "./shapeFactory";
import { IDENTITY_TRANSFORM } from "./renderer/transform";

type Raw = Record<string, unknown>;

const BLEND_MODES: BlendMode[] = ["normal", "add", "multiply"];
const EASINGS: TransitionEasing[] = ["linear", "easeInOut"];
const DEFAULT_CROP: Crop = { x: 0, y: 0, width: 1, height: 1 };

function asRecord(value: unknown): Raw | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : null;
}

function num(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function str(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function point(value: unknown, fallback: Point): Point {
  const raw = asRecord(value);
  return raw ? { x: num(raw.x, fallback.x), y: num(raw.y, fallback.y) } : fallback;
}

function crop(value: unknown): Crop {
  const raw = asRecord(value);
  if (!raw) return DEFAULT_CROP;
  return {
    x: num(raw.x, 0),
    y: num(raw.y, 0),
    width: num(raw.width, 1),
    height: num(raw.height, 1),
  };
}

function pointList(value: unknown, fallback: Point[]): Point[] {
  if (!Array.isArray(value) || value.length === 0) return fallback;
  return value.map((p) => point(p, { x: 0, y: 0 }));
}

function animationTarget(value: unknown): AnimationTarget {
  return value === "media" || value === "stroke" || value === "both" ? value : "both";
}

function glow(value: unknown): Glow {
  const raw = asRecord(value);
  if (!raw) return DEFAULT_GLOW;
  return {
    enabled: bool(raw.enabled, false),
    intensity: num(raw.intensity, DEFAULT_GLOW.intensity),
    color: str(raw.color, DEFAULT_GLOW.color),
  };
}

function animations(value: unknown): ShapeAnimations {
  const raw = asRecord(value);
  if (!raw) return DEFAULT_ANIMATIONS;
  const strobe = asRecord(raw.strobe) ?? {};
  const colorSlide = asRecord(raw.colorSlide) ?? {};
  const pan = asRecord(raw.pan) ?? {};
  const rotation = asRecord(raw.rotation) ?? {};
  const scalePingPong = asRecord(raw.scalePingPong) ?? {};

  return {
    strobe: {
      enabled: bool(strobe.enabled, false),
      frequency: num(strobe.frequency, DEFAULT_ANIMATIONS.strobe.frequency),
      target: animationTarget(strobe.target),
    },
    colorSlide: {
      enabled: bool(colorSlide.enabled, false),
      speed: num(colorSlide.speed, DEFAULT_ANIMATIONS.colorSlide.speed),
      pingPong: bool(colorSlide.pingPong, false),
      target: animationTarget(colorSlide.target),
    },
    pan: {
      enabled: bool(pan.enabled, false),
      axis: pan.axis === "vertical" ? "vertical" : "horizontal",
      speed: num(pan.speed, DEFAULT_ANIMATIONS.pan.speed),
    },
    rotation: {
      enabled: bool(rotation.enabled, false),
      speed: num(rotation.speed, DEFAULT_ANIMATIONS.rotation.speed),
    },
    scalePingPong: {
      enabled: bool(scalePingPong.enabled, false),
      startScale: num(scalePingPong.startScale, DEFAULT_ANIMATIONS.scalePingPong.startScale) || 1,
      endScale: num(scalePingPong.endScale, DEFAULT_ANIMATIONS.scalePingPong.endScale) || 1,
      speed: num(scalePingPong.speed, DEFAULT_ANIMATIONS.scalePingPong.speed),
    },
  };
}

function shapeCommon(raw: Raw, defaultName: string) {
  return {
    id: str(raw.id, uuid()),
    name: str(raw.name, defaultName),
    opacity: num(raw.opacity, 1),
    blendMode: BLEND_MODES.includes(raw.blendMode as BlendMode) ? (raw.blendMode as BlendMode) : "normal",
    visible: bool(raw.visible, true),
    glow: glow(raw.glow),
    animations: animations(raw.animations),
    transform: transform(raw.transform),
  };
}

function transform(value: unknown): ShapeTransform {
  const raw = asRecord(value);
  if (!raw) return IDENTITY_TRANSFORM;
  return {
    rotation: num(raw.rotation, 0),
    // A zero scale would collapse the shape and make it undraggable.
    scaleX: num(raw.scaleX, 1) || 1,
    scaleY: num(raw.scaleY, 1) || 1,
    pivot: asRecord(raw.pivot) ? point(raw.pivot, { x: 0, y: 0 }) : null,
  };
}

function mediaBinding(raw: Raw) {
  return {
    mediaId: typeof raw.mediaId === "string" ? raw.mediaId : null,
    crop: crop(raw.crop),
    fillColor: str(raw.fillColor, DEFAULT_FILL_COLOR),
    strokeEnabled: bool(raw.strokeEnabled, false),
    strokeColor: str(raw.strokeColor, "#ffffff"),
    strokeWidth: num(raw.strokeWidth, 3),
  };
}

/** Corner-pinned quad geometry, shared by rect and text shapes. */
function quadGeometry(raw: Raw, cx: number, cy: number) {
  const corners = pointList(raw.corners, []);
  const fallback: [Point, Point, Point, Point] = [
    { x: cx - 100, y: cy - 100 },
    { x: cx + 100, y: cy - 100 },
    { x: cx + 100, y: cy + 100 },
    { x: cx - 100, y: cy + 100 },
  ];

  const midRaw = asRecord(raw.edgeMidpoints) ?? {};
  const edgeMidpoints: Record<string, Point> = {};
  for (const key of ["top", "right", "bottom", "left"] as const) {
    if (midRaw[key]) edgeMidpoints[key] = point(midRaw[key], { x: 0, y: 0 });
  }

  return {
    corners: corners.length === 4 ? (corners as [Point, Point, Point, Point]) : fallback,
    edgeMidpoints,
  };
}

function normalizeShape(value: unknown, canvasWidth: number, canvasHeight: number): Shape | null {
  const raw = asRecord(value);
  if (!raw) return null;

  const cx = canvasWidth / 2;
  const cy = canvasHeight / 2;

  switch (raw.type) {
    case "rect":
      return {
        ...shapeCommon(raw, "Rect"),
        ...mediaBinding(raw),
        ...quadGeometry(raw, cx, cy),
        type: "rect",
      };
    case "circle":
      return {
        ...shapeCommon(raw, "Circle"),
        ...mediaBinding(raw),
        type: "circle",
        center: point(raw.center, { x: cx, y: cy }),
        radiusX: num(raw.radiusX, canvasWidth * 0.15),
        radiusY: num(raw.radiusY, canvasWidth * 0.15),
      };
    case "bezier":
      return {
        ...shapeCommon(raw, "Bezier"),
        ...mediaBinding(raw),
        type: "bezier",
        closed: bool(raw.closed, true),
        points: pointList(raw.points, [
          { x: cx, y: cy - 100 },
          { x: cx + 100, y: cy },
          { x: cx, y: cy + 100 },
        ]),
      };
    case "line":
      return {
        ...shapeCommon(raw, "Line"),
        type: "line",
        strokeWidth: num(raw.strokeWidth, 6),
        color: str(raw.color, "#f2c14e"),
        points: pointList(raw.points, [
          { x: cx - 100, y: cy },
          { x: cx + 100, y: cy },
        ]),
      };
    case "text":
      return {
        ...shapeCommon(raw, "Text"),
        ...quadGeometry(raw, cx, cy),
        type: "text",
        text: str(raw.text, "Text"),
        fontFamily: str(raw.fontFamily, FONT_FAMILIES[0]),
        fontSize: num(raw.fontSize, Math.round(canvasHeight * 0.12)),
        color: str(raw.color, "#ffffff"),
        align: raw.align === "left" || raw.align === "right" ? raw.align : "center",
      };
    default:
      return null;
  }
}

function normalizeAudioTrack(value: unknown): AudioTrack | null {
  // Pre-0.1 projects stored a bare media id array under `audioTrackIds`.
  if (typeof value === "string") {
    return { id: uuid(), mediaId: value, volume: 1, muted: false };
  }
  const raw = asRecord(value);
  if (!raw || typeof raw.mediaId !== "string") return null;
  return {
    id: str(raw.id, uuid()),
    mediaId: raw.mediaId,
    volume: num(raw.volume, 1),
    muted: bool(raw.muted, false),
  };
}

function normalizeScene(value: unknown, canvasWidth: number, canvasHeight: number): Scene | null {
  const raw = asRecord(value);
  if (!raw) return null;

  const rawTracks = Array.isArray(raw.audioTracks)
    ? raw.audioTracks
    : Array.isArray(raw.audioTrackIds)
      ? raw.audioTrackIds
      : [];

  return {
    id: str(raw.id, uuid()),
    name: str(raw.name, "Scene"),
    shapes: (Array.isArray(raw.shapes) ? raw.shapes : [])
      .map((s) => normalizeShape(s, canvasWidth, canvasHeight))
      .filter((s): s is Shape => s !== null),
    audioTracks: rawTracks.map(normalizeAudioTrack).filter((t): t is AudioTrack => t !== null),
    transitionDuration: num(raw.transitionDuration, 1),
    transitionEasing: EASINGS.includes(raw.transitionEasing as TransitionEasing)
      ? (raw.transitionEasing as TransitionEasing)
      : "easeInOut",
  };
}

function normalizeMedia(value: unknown): MediaAsset | null {
  const raw = asRecord(value);
  if (!raw || typeof raw.filePath !== "string") return null;
  const type = raw.type;
  if (type !== "image" && type !== "video" && type !== "audio" && type !== "cable") return null;
  return {
    id: str(raw.id, uuid()),
    name: str(raw.name, raw.filePath.split(/[/\\]/).pop() ?? "Media"),
    type,
    filePath: raw.filePath,
    thumbnailPath: typeof raw.thumbnailPath === "string" ? raw.thumbnailPath : undefined,
    duration: typeof raw.duration === "number" ? raw.duration : undefined,
  };
}

/**
 * Coerces a parsed .vmap into a fully-populated Project, filling in fields added
 * after the file was written. Returns null when the input is not a project at all.
 */
export function normalizeProject(value: unknown): Project | null {
  const raw = asRecord(value);
  if (!raw || !Array.isArray(raw.scenes) || !Array.isArray(raw.media)) return null;

  const canvasWidth = num(raw.canvasWidth, DEFAULT_CANVAS_WIDTH);
  const canvasHeight = num(raw.canvasHeight, DEFAULT_CANVAS_HEIGHT);

  const scenes = raw.scenes
    .map((s) => normalizeScene(s, canvasWidth, canvasHeight))
    .filter((s): s is Scene => s !== null);

  const activeSceneId =
    typeof raw.activeSceneId === "string" && scenes.some((s) => s.id === raw.activeSceneId)
      ? raw.activeSceneId
      : (scenes[0]?.id ?? null);

  return {
    version: 1,
    name: str(raw.name, "Untitled"),
    canvasWidth,
    canvasHeight,
    scenes,
    media: raw.media.map(normalizeMedia).filter((m): m is MediaAsset => m !== null),
    activeSceneId,
  };
}
