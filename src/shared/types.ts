export interface Point {
  x: number;
  y: number;
}

export type BlendMode = "normal" | "add" | "multiply";

export interface Crop {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Which part of a shape an animation drives. */
export type AnimationTarget = "media" | "stroke" | "both";

export type PanAxis = "horizontal" | "vertical";

export interface Glow {
  enabled: boolean;
  intensity: number;
  color: string;
}

export interface StrobeAnimation {
  enabled: boolean;
  /** Blinks per second. */
  frequency: number;
  target: AnimationTarget;
}

export interface ColorSlideAnimation {
  enabled: boolean;
  /** Full hue revolutions per second. */
  speed: number;
  pingPong: boolean;
  target: AnimationTarget;
}

export interface PanAnimation {
  enabled: boolean;
  axis: PanAxis;
  /** Media widths (or heights) travelled per second; the media wraps on itself. */
  speed: number;
}

export interface ShapeAnimations {
  strobe: StrobeAnimation;
  colorSlide: ColorSlideAnimation;
  pan: PanAnimation;
}

/** Rotation and scale applied about a shape's centre, leaving its geometry untouched. */
export interface ShapeTransform {
  /** Radians. */
  rotation: number;
  scaleX: number;
  scaleY: number;
}

interface ShapeCommon {
  id: string;
  name: string;
  opacity: number;
  blendMode: BlendMode;
  visible: boolean;
  glow: Glow;
  animations: ShapeAnimations;
  transform: ShapeTransform;
}

interface MediaBinding {
  mediaId: string | null;
  crop: Crop;
  /** Solid fill used when no media is bound. */
  fillColor: string;
}

interface Outline {
  strokeEnabled: boolean;
  strokeColor: string;
  strokeWidth: number;
}

export interface RectShape extends ShapeCommon, MediaBinding, Outline {
  type: "rect";
  corners: [Point, Point, Point, Point];
  edgeMidpoints: Partial<Record<"top" | "right" | "bottom" | "left", Point>>;
}

export interface CircleShape extends ShapeCommon, MediaBinding, Outline {
  type: "circle";
  center: Point;
  radiusX: number;
  radiusY: number;
}

export interface BezierShape extends ShapeCommon, MediaBinding, Outline {
  type: "bezier";
  points: Point[];
  closed: boolean;
}

/** Lines are vector strokes only — no media mapping, just a color. */
export interface LineShape extends ShapeCommon {
  type: "line";
  points: Point[];
  strokeWidth: number;
  color: string;
}

export type TextAlign = "left" | "center" | "right";

/** Text is a vector object: it carries a colour and font, not a media binding. */
export interface TextShape extends ShapeCommon {
  type: "text";
  /** Centre of the text block, so rotation and scale pivot naturally. */
  position: Point;
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  align: TextAlign;
}

export type Shape = RectShape | CircleShape | BezierShape | LineShape | TextShape;

/** Shapes that can carry a media source, a crop and an outline. */
export type MediaBoundShape = RectShape | CircleShape | BezierShape;

export function isMediaBound(shape: Shape): shape is MediaBoundShape {
  return shape.type === "rect" || shape.type === "circle" || shape.type === "bezier";
}

export type MediaType = "image" | "video" | "audio" | "cable";

export interface MediaAsset {
  id: string;
  name: string;
  type: MediaType;
  filePath: string;
  thumbnailPath?: string;
  duration?: number;
}

export type TransitionEasing = "linear" | "easeInOut";

export interface AudioTrack {
  id: string;
  mediaId: string;
  volume: number;
  muted: boolean;
}

export interface Scene {
  id: string;
  name: string;
  shapes: Shape[];
  audioTracks: AudioTrack[];
  transitionDuration: number;
  transitionEasing: TransitionEasing;
}

export interface Project {
  version: 1;
  name: string;
  canvasWidth: number;
  canvasHeight: number;
  scenes: Scene[];
  media: MediaAsset[];
  activeSceneId: string | null;
}

export const DEFAULT_CANVAS_WIDTH = 1920;
export const DEFAULT_CANVAS_HEIGHT = 1080;

export interface TransitionState {
  fromSceneId: string | null;
  toSceneId: string | null;
  startedAt: number | null;
  durationMs: number;
  easing: TransitionEasing;
}

export function createEmptyProject(name: string): Project {
  return {
    version: 1,
    name,
    canvasWidth: DEFAULT_CANVAS_WIDTH,
    canvasHeight: DEFAULT_CANVAS_HEIGHT,
    scenes: [],
    media: [],
    activeSceneId: null,
  };
}
