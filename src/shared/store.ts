import { create } from "zustand";
import { v4 as uuid } from "uuid";
import {
  AudioTrack,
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
  isPlaying: boolean;

  setProject: (project: Project) => void;

  addMedia: (media: MediaAsset) => void;
  removeMedia: (mediaId: string) => void;

  addScene: (name: string) => string;
  removeScene: (sceneId: string) => void;
  updateScene: (sceneId: string, patch: Partial<Pick<Scene, "name" | "transitionDuration" | "transitionEasing">>) => void;
  goLive: (sceneId: string) => void;

  addShape: (sceneId: string, shape: Shape) => void;
  updateShape: (sceneId: string, shapeId: string, patch: Partial<Shape>) => void;
  removeShape: (sceneId: string, shapeId: string) => void;
  reorderShapes: (sceneId: string, orderedShapeIds: string[]) => void;
  selectShape: (shapeId: string | null) => void;

  addAudioTrack: (sceneId: string, mediaId: string) => void;
  updateAudioTrack: (sceneId: string, trackId: string, patch: Partial<Pick<AudioTrack, "volume" | "muted">>) => void;
  removeAudioTrack: (sceneId: string, trackId: string) => void;

  setTransition: (transition: TransitionState) => void;

  setIsPlaying: (isPlaying: boolean) => void;
  togglePlaying: () => void;
}

const emptyTransition: TransitionState = {
  fromSceneId: null,
  toSceneId: null,
  startedAt: null,
  durationMs: 0,
  easing: "easeInOut",
};

function mapScene(
  project: Project,
  sceneId: string,
  fn: (scene: Scene) => Scene,
): Project {
  return {
    ...project,
    scenes: project.scenes.map((scene) => (scene.id === sceneId ? fn(scene) : scene)),
  };
}

export const useProjectStore = create<ProjectStore>((set, get) => ({
  project: createEmptyProject("Untitled"),
  selectedShapeId: null,
  transition: emptyTransition,
  isPlaying: true,

  setProject: (project) => set({ project }),

  addMedia: (media) =>
    set((state) => ({
      project: { ...state.project, media: [...state.project.media, media] },
    })),

  // Deleting an asset also clears every reference to it, so no shape is left
  // bound to a media id that no longer exists.
  removeMedia: (mediaId) =>
    set((state) => ({
      project: {
        ...state.project,
        media: state.project.media.filter((m) => m.id !== mediaId),
        scenes: state.project.scenes.map((scene) => ({
          ...scene,
          shapes: scene.shapes.map((shape) =>
            shape.type !== "line" && shape.mediaId === mediaId ? { ...shape, mediaId: null } : shape,
          ),
          audioTracks: scene.audioTracks.filter((track) => track.mediaId !== mediaId),
        })),
      },
    })),

  addScene: (name) => {
    const id = uuid();
    set((state) => {
      const scene: Scene = {
        id,
        name,
        shapes: [],
        audioTracks: [],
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
      project: mapScene(state.project, sceneId, (scene) => ({ ...scene, ...patch })),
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
      project: mapScene(state.project, sceneId, (scene) => ({
        ...scene,
        shapes: [...scene.shapes, shape],
      })),
    })),

  updateShape: (sceneId, shapeId, patch) =>
    set((state) => ({
      project: mapScene(state.project, sceneId, (scene) => ({
        ...scene,
        shapes: scene.shapes.map((shape) =>
          shape.id === shapeId ? ({ ...shape, ...patch } as Shape) : shape,
        ),
      })),
    })),

  removeShape: (sceneId, shapeId) =>
    set((state) => ({
      project: mapScene(state.project, sceneId, (scene) => ({
        ...scene,
        shapes: scene.shapes.filter((s) => s.id !== shapeId),
      })),
    })),

  /**
   * Rewrites a scene's paint order. `orderedShapeIds` is in back-to-front order;
   * ids that no longer exist are ignored and any shape the caller omitted keeps
   * its place at the back, so a stale list can never drop a shape.
   */
  reorderShapes: (sceneId, orderedShapeIds) =>
    set((state) => ({
      project: mapScene(state.project, sceneId, (scene) => {
        const byId = new Map(scene.shapes.map((shape) => [shape.id, shape]));
        const reordered = orderedShapeIds
          .map((id) => byId.get(id))
          .filter((shape): shape is Shape => shape !== undefined);
        const reorderedIds = new Set(reordered.map((shape) => shape.id));
        const untouched = scene.shapes.filter((shape) => !reorderedIds.has(shape.id));
        return { ...scene, shapes: [...untouched, ...reordered] };
      }),
    })),

  selectShape: (shapeId) => set({ selectedShapeId: shapeId }),

  addAudioTrack: (sceneId, mediaId) =>
    set((state) => ({
      project: mapScene(state.project, sceneId, (scene) => ({
        ...scene,
        audioTracks: [...scene.audioTracks, { id: uuid(), mediaId, volume: 1, muted: false }],
      })),
    })),

  updateAudioTrack: (sceneId, trackId, patch) =>
    set((state) => ({
      project: mapScene(state.project, sceneId, (scene) => ({
        ...scene,
        audioTracks: scene.audioTracks.map((track) =>
          track.id === trackId ? { ...track, ...patch } : track,
        ),
      })),
    })),

  removeAudioTrack: (sceneId, trackId) =>
    set((state) => ({
      project: mapScene(state.project, sceneId, (scene) => ({
        ...scene,
        audioTracks: scene.audioTracks.filter((t) => t.id !== trackId),
      })),
    })),

  setTransition: (transition) => set({ transition }),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  togglePlaying: () => set((state) => ({ isPlaying: !state.isPlaying })),
}));
