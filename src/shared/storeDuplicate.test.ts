import { beforeEach, describe, expect, test } from "vitest";
import { useProjectStore } from "./store";
import { createEmptyProject } from "./types";
import { createCircle, createRect } from "./shapeFactory";

function seed() {
  useProjectStore.getState().setProject(createEmptyProject("Test"));
  const sceneId = useProjectStore.getState().addScene("Scene 1");
  const rect = createRect({ canvasWidth: 1920, canvasHeight: 1080, existingCount: 0 });
  useProjectStore.getState().addShape(sceneId, { ...rect, id: "r0" });
  return sceneId;
}

function scene(sceneId: string) {
  return useProjectStore.getState().project.scenes.find((s) => s.id === sceneId);
}

describe("duplicateShape", () => {
  beforeEach(() => {
    useProjectStore.getState().setProject(createEmptyProject("Test"));
  });

  test("inserts the copy directly in front of the original", () => {
    const sceneId = seed();
    const circle = createCircle({ canvasWidth: 1920, canvasHeight: 1080, existingCount: 1 });
    useProjectStore.getState().addShape(sceneId, { ...circle, id: "c1" });

    const copyId = useProjectStore.getState().duplicateShape(sceneId, "r0");

    expect(scene(sceneId)?.shapes.map((s) => s.id)).toEqual(["r0", copyId, "c1"]);
  });

  test("gives the copy a fresh id and a distinguishable name", () => {
    const sceneId = seed();

    const copyId = useProjectStore.getState().duplicateShape(sceneId, "r0");
    const copy = scene(sceneId)?.shapes.find((s) => s.id === copyId);

    expect(copyId).not.toBe("r0");
    expect(copy?.name).toMatch(/copy/i);
  });

  test("offsets the copy so it does not hide the original", () => {
    const sceneId = seed();
    const original = scene(sceneId)?.shapes[0];

    const copyId = useProjectStore.getState().duplicateShape(sceneId, "r0");
    const copy = scene(sceneId)?.shapes.find((s) => s.id === copyId);

    if (original?.type !== "rect" || copy?.type !== "rect") throw new Error("expected rects");
    expect(copy.corners[0].x).toBeGreaterThan(original.corners[0].x);
    expect(copy.corners[0].y).toBeGreaterThan(original.corners[0].y);
  });

  test("editing the copy leaves the original untouched", () => {
    const sceneId = seed();
    const copyId = useProjectStore.getState().duplicateShape(sceneId, "r0");

    useProjectStore.getState().updateShape(sceneId, copyId!, { opacity: 0.25 });

    expect(scene(sceneId)?.shapes.find((s) => s.id === "r0")?.opacity).toBe(1);
  });

  test("returns null for a shape that does not exist", () => {
    const sceneId = seed();

    expect(useProjectStore.getState().duplicateShape(sceneId, "ghost")).toBeNull();
  });
});

describe("duplicateScene", () => {
  beforeEach(() => {
    useProjectStore.getState().setProject(createEmptyProject("Test"));
  });

  test("inserts the copy after the source scene", () => {
    const first = seed();
    const second = useProjectStore.getState().addScene("Scene 2");

    const copyId = useProjectStore.getState().duplicateScene(first);

    expect(useProjectStore.getState().project.scenes.map((s) => s.id)).toEqual([first, copyId, second]);
  });

  test("re-ids the copied shapes so the scenes cannot alias each other", () => {
    const sceneId = seed();

    const copyId = useProjectStore.getState().duplicateScene(sceneId);
    const copiedShapeIds = scene(copyId!)?.shapes.map((s) => s.id) ?? [];

    expect(copiedShapeIds).toHaveLength(1);
    expect(copiedShapeIds[0]).not.toBe("r0");
  });

  test("editing a shape in the copy leaves the source scene untouched", () => {
    const sceneId = seed();
    const copyId = useProjectStore.getState().duplicateScene(sceneId)!;
    const copiedShapeId = scene(copyId)!.shapes[0].id;

    useProjectStore.getState().updateShape(copyId, copiedShapeId, { opacity: 0.1 });

    expect(scene(sceneId)?.shapes[0].opacity).toBe(1);
  });

  test("does not steal the live scene", () => {
    const sceneId = seed();
    const activeBefore = useProjectStore.getState().project.activeSceneId;

    useProjectStore.getState().duplicateScene(sceneId);

    expect(useProjectStore.getState().project.activeSceneId).toBe(activeBefore);
  });

  test("returns null for a scene that does not exist", () => {
    expect(useProjectStore.getState().duplicateScene("ghost")).toBeNull();
  });
});
