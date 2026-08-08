import { create } from "zustand";
import { v4 as uuid } from "uuid";
import {
  BlendMode,
  MediaAsset,
  Project,
  Scene,
  Shape,
  TransitionState,
  createEmptyProject,
} from "./types";

interface ProjectStore {
  project: Project;
  selectedShapeId: string | null;
  transition: TransitionState;

  setProject: (project: Project) => void;

  addMedia: (media: MediaAsset) => void;
  removeMedia: (mediaId: string) => void;

  addScene: (name: string) => string;
  removeScene: (sceneId: string) => void;
  updateScene: (sceneId: string, patch: Partial<Pick<Scene, "name" | "transitionDuration" | "transitionEasing">>) => void;
  setActiveScene: (sceneId: string) => void;
  goLive: (sceneId: string) => void;

  addShape: (sceneId: string, shape: Shape) => void;
  updateShape: (sceneId: string, shapeId: string, patch: Partial<Shape>) => void;
  removeShape: (sceneId: string, shapeId: string) => void;
  selectShape: (shapeId: string | null) => void;

  setShapeOpacity: (sceneId: string, shapeId: string, opacity: number) => void;
  setShapeBlendMode: (sceneId: string, shapeId: string, blendMode: BlendMode) => void;

  setTransition: (transition: TransitionState) => void;
  clearTransition: () => void;
}

const emptyTransition: TransitionState = {
  fromSceneId: null,
  toSceneId: null,
  startedAt: null,
  durationMs: 0,
  easing: "easeInOut",
};

export const useProjectStore = create<ProjectStore>((set, get) => ({
  project: createEmptyProject("Untitled"),
  selectedShapeId: null,
  transition: emptyTransition,

  setProject: (project) => set({ project }),

  addMedia: (media) =>
    set((state) => ({
      project: { ...state.project, media: [...state.project.media, media] },
    })),

  removeMedia: (mediaId) =>
    set((state) => ({
      project: {
        ...state.project,
        media: state.project.media.filter((m) => m.id !== mediaId),
      },
    })),

  addScene: (name) => {
    const id = uuid();
    set((state) => {
      const scene: Scene = {
        id,
        name,
        shapes: [],
        audioTrackIds: [],
        transitionDuration: 1,
        transitionEasing: "easeInOut",
      };
      return {
        project: {
          ...state.project,
          scenes: [...state.project.scenes, scene],
          activeSceneId: state.project.activeSceneId ?? id,
        },
      };
    });
    return id;
  },

  removeScene: (sceneId) =>
    set((state) => ({
      project: {
        ...state.project,
        scenes: state.project.scenes.filter((s) => s.id !== sceneId),
        activeSceneId:
          state.project.activeSceneId === sceneId ? null : state.project.activeSceneId,
      },
    })),

  updateScene: (sceneId, patch) =>
    set((state) => ({
      project: {
        ...state.project,
        scenes: state.project.scenes.map((scene) =>
          scene.id === sceneId ? { ...scene, ...patch } : scene,
        ),
      },
    })),

  setActiveScene: (sceneId) =>
    set((state) => ({
      project: { ...state.project, activeSceneId: sceneId },
    })),

  goLive: (sceneId) => {
    const state = get();
    const fromSceneId = state.project.activeSceneId;

    if (!fromSceneId || fromSceneId === sceneId) {
      set({ project: { ...state.project, activeSceneId: sceneId }, transition: emptyTransition });
      return;
    }

    const toScene = state.project.scenes.find((s) => s.id === sceneId);
    const durationMs = Math.max(0, (toScene?.transitionDuration ?? 1) * 1000);
    const easing = toScene?.transitionEasing ?? "easeInOut";

    set({
      project: { ...state.project, activeSceneId: sceneId },
      transition: { fromSceneId, toSceneId: sceneId, startedAt: Date.now(), durationMs, easing },
    });

    if (durationMs > 0) {
      setTimeout(() => {
        if (get().transition.toSceneId === sceneId) set({ transition: emptyTransition });
      }, durationMs);
    } else {
      set({ transition: emptyTransition });
    }
  },

  addShape: (sceneId, shape) =>
    set((state) => ({
      project: {
        ...state.project,
        scenes: state.project.scenes.map((scene) =>
          scene.id === sceneId ? { ...scene, shapes: [...scene.shapes, shape] } : scene,
        ),
      },
    })),

  updateShape: (sceneId, shapeId, patch) =>
    set((state) => ({
      project: {
        ...state.project,
        scenes: state.project.scenes.map((scene) =>
          scene.id !== sceneId
            ? scene
            : {
                ...scene,
                shapes: scene.shapes.map((shape) =>
                  shape.id === shapeId ? ({ ...shape, ...patch } as Shape) : shape,
                ),
              },
        ),
      },
    })),

  removeShape: (sceneId, shapeId) =>
    set((state) => ({
      project: {
        ...state.project,
        scenes: state.project.scenes.map((scene) =>
          scene.id !== sceneId
            ? scene
            : { ...scene, shapes: scene.shapes.filter((s) => s.id !== shapeId) },
        ),
      },
    })),

  selectShape: (shapeId) => set({ selectedShapeId: shapeId }),

  setShapeOpacity: (sceneId, shapeId, opacity) =>
    set((state) => ({
      project: {
        ...state.project,
        scenes: state.project.scenes.map((scene) =>
          scene.id !== sceneId
            ? scene
            : {
                ...scene,
                shapes: scene.shapes.map((shape) =>
                  shape.id === shapeId ? { ...shape, opacity } : shape,
                ),
              },
        ),
      },
    })),

  setShapeBlendMode: (sceneId, shapeId, blendMode) =>
    set((state) => ({
      project: {
        ...state.project,
        scenes: state.project.scenes.map((scene) =>
          scene.id !== sceneId
            ? scene
            : {
                ...scene,
                shapes: scene.shapes.map((shape) =>
                  shape.id === shapeId ? { ...shape, blendMode } : shape,
                ),
              },
        ),
      },
    })),

  setTransition: (transition) => set({ transition }),
  clearTransition: () => set({ transition: emptyTransition }),
}));
