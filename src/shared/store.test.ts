import { beforeEach, describe, expect, test } from "vitest";
import { useProjectStore } from "./store";
import { createEmptyProject } from "./types";
import { createRect } from "./shapeFactory";

function seedScene(shapeCount: number) {
  useProjectStore.getState().setProject(createEmptyProject("Test"));
  const sceneId = useProjectStore.getState().addScene("Scene 1");
  for (let i = 0; i < shapeCount; i++) {
    const shape = createRect({ canvasWidth: 1920, canvasHeight: 1080, existingCount: i });
    useProjectStore.getState().addShape(sceneId, { ...shape, id: `s${i}` });
  }
  return sceneId;
}

function shapeIds(sceneId: string): string[] {
  const scene = useProjectStore.getState().project.scenes.find((s) => s.id === sceneId);
  return scene?.shapes.map((s) => s.id) ?? [];
}

describe("reorderShapes", () => {
  beforeEach(() => {
    useProjectStore.getState().setProject(createEmptyProject("Test"));
  });

  test("applies the given back-to-front order", () => {
    const sceneId = seedScene(3);

    useProjectStore.getState().reorderShapes(sceneId, ["s2", "s0", "s1"]);

    expect(shapeIds(sceneId)).toEqual(["s2", "s0", "s1"]);
  });

  test("ignores ids that no longer exist", () => {
    const sceneId = seedScene(2);

    useProjectStore.getState().reorderShapes(sceneId, ["s1", "ghost", "s0"]);

    expect(shapeIds(sceneId)).toEqual(["s1", "s0"]);
  });

  test("keeps shapes the caller omitted rather than dropping them", () => {
    const sceneId = seedScene(3);

    useProjectStore.getState().reorderShapes(sceneId, ["s2", "s0"]);

    expect(shapeIds(sceneId)).toHaveLength(3);
    expect(shapeIds(sceneId)).toEqual(["s1", "s2", "s0"]);
  });

  test("leaves other scenes untouched", () => {
    const sceneA = seedScene(2);
    const sceneB = useProjectStore.getState().addScene("Scene 2");
    const shape = createRect({ canvasWidth: 1920, canvasHeight: 1080, existingCount: 0 });
    useProjectStore.getState().addShape(sceneB, { ...shape, id: "other" });

    useProjectStore.getState().reorderShapes(sceneA, ["s1", "s0"]);

    expect(shapeIds(sceneB)).toEqual(["other"]);
  });
});

describe("removeMedia", () => {
  beforeEach(() => {
    useProjectStore.getState().setProject(createEmptyProject("Test"));
  });

  test("unbinds shapes and drops audio tracks that referenced the asset", () => {
    const sceneId = seedScene(1);
    const store = useProjectStore.getState();
    store.addMedia({ id: "m1", name: "clip.mp4", type: "video", filePath: "/clip.mp4" });
    store.updateShape(sceneId, "s0", { mediaId: "m1" });
    store.addAudioTrack(sceneId, "m1");

    useProjectStore.getState().removeMedia("m1");

    const scene = useProjectStore.getState().project.scenes.find((s) => s.id === sceneId);
    const shape = scene?.shapes[0];

    expect(useProjectStore.getState().project.media).toHaveLength(0);
    expect(shape && "mediaId" in shape && shape.mediaId).toBeNull();
    expect(scene?.audioTracks).toHaveLength(0);
  });
});
