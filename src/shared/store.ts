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
  setActiveScene: (sceneId: string) => void;

  addShape: (sceneId: string, shape: Shape) => void;
  updateShape: (sceneId: string, shapeId: string, patch: Partial<Shape>) => void;
  removeShape: (sceneId: string, shapeId: string) => void;
  selectShape: (shapeId: string | null) => void;

  setShapeOpacity: (sceneId: string, shapeId: string, opacity: number) => void;
  setShapeBlendMode: (sceneId: string, shapeId: string, blendMode: BlendMode) => void;

  setTransition: (transition: TransitionState) => void;
}

const emptyTransition: TransitionState = {
  fromSceneId: null,
  toSceneId: null,
  progress: 0,
  startedAt: null,
};

export const useProjectStore = create<ProjectStore>((set) => ({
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

  setActiveScene: (sceneId) =>
    set((state) => ({
      project: { ...state.project, activeSceneId: sceneId },
    })),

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
}));
