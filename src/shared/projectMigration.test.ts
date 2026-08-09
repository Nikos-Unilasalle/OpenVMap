import { describe, expect, test } from "vitest";
import { normalizeProject } from "./projectMigration";
import { DEFAULT_CANVAS_HEIGHT, DEFAULT_CANVAS_WIDTH } from "./types";

describe("normalizeProject", () => {
  test("returns null when the input is not a project object", () => {
    expect(normalizeProject(null)).toBeNull();
    expect(normalizeProject("nope")).toBeNull();
    expect(normalizeProject({ scenes: [] })).toBeNull();
  });

  test("fills in canvas dimensions missing from pre-0.1 files", () => {
    const project = normalizeProject({ name: "Old", scenes: [], media: [] });

    expect(project?.canvasWidth).toBe(DEFAULT_CANVAS_WIDTH);
    expect(project?.canvasHeight).toBe(DEFAULT_CANVAS_HEIGHT);
  });

  test("converts legacy audioTrackIds into full audio tracks", () => {
    const project = normalizeProject({
      name: "Old",
      media: [],
      scenes: [{ id: "s1", name: "Scene 1", shapes: [], audioTrackIds: ["media-a", "media-b"] }],
    });

    expect(project?.scenes[0].audioTracks).toEqual([
      { id: expect.any(String), mediaId: "media-a", volume: 1, muted: false },
      { id: expect.any(String), mediaId: "media-b", volume: 1, muted: false },
    ]);
  });

  test("defaults outline fields absent before the outline feature", () => {
    const project = normalizeProject({
      name: "Old",
      media: [],
      scenes: [
        {
          id: "s1",
          shapes: [{ id: "r1", type: "rect", corners: [], mediaId: null }],
          audioTracks: [],
        },
      ],
    });
    const shape = project?.scenes[0].shapes[0];

    expect(shape).toMatchObject({ strokeEnabled: false, strokeColor: "#ffffff", strokeWidth: 3 });
  });

  test("defaults the fill colour on shapes saved before solid fills existed", () => {
    const project = normalizeProject({
      name: "Old",
      media: [],
      scenes: [
        { id: "s1", shapes: [{ id: "c1", type: "circle", center: { x: 0, y: 0 } }], audioTracks: [] },
      ],
    });
    const shape = project?.scenes[0].shapes[0];

    expect(shape && "fillColor" in shape && shape.fillColor).toBe("#3d4452");
  });

  test("defaults glow and animations on shapes saved before effects existed", () => {
    const project = normalizeProject({
      name: "Old",
      media: [],
      scenes: [{ id: "s1", shapes: [{ id: "l1", type: "line", points: [] }], audioTracks: [] }],
    });
    const shape = project?.scenes[0].shapes[0];

    expect(shape?.glow).toEqual({ enabled: false, intensity: 0.5, color: "#ffffff" });
    expect(shape?.animations.strobe.enabled).toBe(false);
    expect(shape?.animations.colorSlide.pingPong).toBe(false);
    expect(shape?.animations.pan.axis).toBe("horizontal");
    expect(shape?.animations.rotation).toEqual({ enabled: false, speed: 0.25 });
    expect(shape?.animations.scalePingPong).toEqual({
      enabled: false,
      startScale: 1,
      endScale: 1.3,
      speed: 0.5,
    });
  });

  test("keeps animation settings that were already saved", () => {
    const project = normalizeProject({
      name: "P",
      media: [],
      scenes: [
        {
          id: "s1",
          audioTracks: [],
          shapes: [
            {
              id: "c1",
              type: "circle",
              glow: { enabled: true, intensity: 0.8, color: "#ff0000" },
              animations: {
                strobe: { enabled: true, frequency: 12, target: "stroke" },
                colorSlide: { enabled: true, speed: 1.5, pingPong: true, target: "media" },
                pan: { enabled: true, axis: "vertical", speed: -0.4 },
                rotation: { enabled: true, speed: -0.6 },
                scalePingPong: { enabled: true, startScale: 0.5, endScale: 2.5, speed: 1.2 },
              },
            },
          ],
        },
      ],
    });
    const shape = project?.scenes[0].shapes[0];

    expect(shape?.glow.intensity).toBe(0.8);
    expect(shape?.animations.strobe).toEqual({ enabled: true, frequency: 12, target: "stroke" });
    expect(shape?.animations.pan).toEqual({ enabled: true, axis: "vertical", speed: -0.4 });
    expect(shape?.animations.rotation).toEqual({ enabled: true, speed: -0.6 });
    expect(shape?.animations.scalePingPong).toEqual({
      enabled: true,
      startScale: 0.5,
      endScale: 2.5,
      speed: 1.2,
    });
  });

  test("defaults the transform on shapes saved before rotation and scale existed", () => {
    const project = normalizeProject({
      name: "Old",
      media: [],
      scenes: [{ id: "s1", shapes: [{ id: "l1", type: "line", points: [] }], audioTracks: [] }],
    });

    expect(project?.scenes[0].shapes[0].transform).toEqual({ rotation: 0, scaleX: 1, scaleY: 1, pivot: null });
  });

  test("repairs a zero scale, which would collapse the shape", () => {
    const project = normalizeProject({
      name: "P",
      media: [],
      scenes: [
        {
          id: "s1",
          audioTracks: [],
          shapes: [{ id: "c1", type: "circle", transform: { rotation: 1, scaleX: 0, scaleY: 2 } }],
        },
      ],
    });

    expect(project?.scenes[0].shapes[0].transform).toEqual({ rotation: 1, scaleX: 1, scaleY: 2, pivot: null });
  });

  test("restores a text shape with its font settings", () => {
    const project = normalizeProject({
      name: "P",
      media: [],
      scenes: [
        {
          id: "s1",
          audioTracks: [],
          shapes: [
            {
              id: "t1",
              type: "text",
              text: "Hello",
              fontFamily: "Georgia",
              fontSize: 64,
              color: "#00ff00",
              align: "left",
              position: { x: 10, y: 20 },
            },
          ],
        },
      ],
    });
    const shape = project?.scenes[0].shapes[0];

    expect(shape).toMatchObject({
      type: "text",
      text: "Hello",
      fontFamily: "Georgia",
      fontSize: 64,
      color: "#00ff00",
      align: "left",
    });
  });

  test("gives a text shape sane defaults when fields are missing", () => {
    const project = normalizeProject({
      name: "P",
      media: [],
      scenes: [{ id: "s1", audioTracks: [], shapes: [{ id: "t1", type: "text" }] }],
    });
    const shape = project?.scenes[0].shapes[0];

    expect(shape).toMatchObject({ text: "Text", align: "center", fontFamily: "Roboto" });
  });

  test("gives a rect with corrupt corners a usable fallback quad", () => {
    const project = normalizeProject({
      name: "P",
      media: [],
      scenes: [{ id: "s1", shapes: [{ id: "r1", type: "rect", corners: [{ x: 1, y: 2 }] }], audioTracks: [] }],
    });
    const shape = project?.scenes[0].shapes[0];

    expect(shape?.type).toBe("rect");
    expect(shape && "corners" in shape && shape.corners).toHaveLength(4);
  });

  test("gives a line the default colour when the field predates it", () => {
    const project = normalizeProject({
      name: "P",
      media: [],
      scenes: [
        {
          id: "s1",
          shapes: [{ id: "l1", type: "line", points: [{ x: 0, y: 0 }, { x: 10, y: 10 }] }],
          audioTracks: [],
        },
      ],
    });
    const shape = project?.scenes[0].shapes[0];

    expect(shape && "color" in shape && shape.color).toBe("#f2c14e");
  });

  test("drops unknown shape types and malformed media rather than crashing", () => {
    const project = normalizeProject({
      name: "P",
      media: [{ id: "m1", type: "image", filePath: "/a.png" }, { id: "m2", type: "bogus" }, null],
      scenes: [{ id: "s1", shapes: [{ type: "hexagon" }, null], audioTracks: [] }],
    });

    expect(project?.media).toHaveLength(1);
    expect(project?.scenes[0].shapes).toHaveLength(0);
  });

  test("repoints activeSceneId when it references a missing scene", () => {
    const project = normalizeProject({
      name: "P",
      media: [],
      activeSceneId: "gone",
      scenes: [{ id: "s1", shapes: [], audioTracks: [] }],
    });

    expect(project?.activeSceneId).toBe("s1");
  });

  test("preserves a valid current-format project unchanged", () => {
    const input = {
      version: 1,
      name: "Show",
      canvasWidth: 1280,
      canvasHeight: 720,
      activeSceneId: "s1",
      media: [{ id: "m1", name: "clip.mp4", type: "video", filePath: "/clip.mp4" }],
      scenes: [
        {
          id: "s1",
          name: "Intro",
          shapes: [],
          audioTracks: [{ id: "a1", mediaId: "m1", volume: 0.5, muted: true }],
          transitionDuration: 2,
          transitionEasing: "linear",
        },
      ],
    };

    expect(normalizeProject(input)).toEqual(input);
  });
});
