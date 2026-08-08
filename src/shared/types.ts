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

interface BaseShape {
  id: string;
  name: string;
  mediaId: string | null;
  opacity: number;
  blendMode: BlendMode;
  crop: Crop;
  visible: boolean;
}

export interface RectShape extends BaseShape {
  type: "rect";
  corners: [Point, Point, Point, Point];
  edgeMidpoints: Partial<Record<"top" | "right" | "bottom" | "left", Point>>;
}

export interface CircleShape extends BaseShape {
  type: "circle";
  center: Point;
  radiusX: number;
  radiusY: number;
}

export interface BezierShape extends BaseShape {
  type: "bezier";
  points: Point[];
  closed: boolean;
}

export interface LineShape extends BaseShape {
  type: "line";
  points: Point[];
  strokeWidth: number;
}

export type Shape = RectShape | CircleShape | BezierShape | LineShape;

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

export interface Scene {
  id: string;
  name: string;
  shapes: Shape[];
  audioTrackIds: string[];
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
  progress: number;
  startedAt: number | null;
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
