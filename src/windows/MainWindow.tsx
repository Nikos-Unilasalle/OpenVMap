import { useEffect, useMemo } from "react";
import { v4 as uuid } from "uuid";
import { useProjectStore } from "../shared/store";
import { SceneRenderer } from "../shared/renderer/SceneRenderer";
import { RectShape } from "../shared/types";
import { startBroadcasting } from "../shared/ipc";
import { OutputPanel } from "./OutputPanel";
import { MediaBin } from "./MediaBin";
import { ProjectPanel } from "./ProjectPanel";
import "./main-window.css";

export function MainWindow() {
  const project = useProjectStore((s) => s.project);
  const addScene = useProjectStore((s) => s.addScene);
  const setActiveScene = useProjectStore((s) => s.setActiveScene);
  const addShape = useProjectStore((s) => s.addShape);

  useEffect(() => startBroadcasting(), []);

  const activeScene = useMemo(
    () => project.scenes.find((s) => s.id === project.activeSceneId) ?? null,
    [project.scenes, project.activeSceneId],
  );

  const mediaMap = useMemo(
    () => Object.fromEntries(project.media.map((m) => [m.id, m])),
    [project.media],
  );

  function handleAddScene() {
    addScene(`Scene ${project.scenes.length + 1}`);
  }

  function handleAddDemoRect() {
    if (!activeScene) return;
    const shape: RectShape = {
      id: uuid(),
      name: "Rect",
      type: "rect",
      mediaId: null,
      opacity: 1,
      blendMode: "normal",
      visible: true,
      crop: { x: 0, y: 0, width: 1, height: 1 },
      corners: [
        { x: 100, y: 100 },
        { x: 400, y: 100 },
        { x: 400, y: 300 },
        { x: 100, y: 300 },
      ],
      edgeMidpoints: {},
    };
    addShape(activeScene.id, shape);
  }

  return (
    <div className="main-window">
      <ProjectPanel />
      <div className="main-window-body">
        <aside className="panel media-bin">
          <h2>Chutier</h2>
          <MediaBin />
        </aside>

        <section className="panel scene-list">
          <h2>Scenes</h2>
          <ul>
            {project.scenes.map((scene) => (
              <li key={scene.id}>
                <button
                  className={scene.id === project.activeSceneId ? "active" : ""}
                  onClick={() => setActiveScene(scene.id)}
                >
                  {scene.name}
                </button>
              </li>
            ))}
          </ul>
          <button onClick={handleAddScene}>+ Scene</button>
        </section>

        <main className="panel scene-editor">
          <h2>Scene editor</h2>
          <div className="canvas-host">
            <SceneRenderer scene={activeScene} mediaMap={mediaMap} resolveMediaUrl={(m) => m.filePath} />
          </div>
          <button disabled={!activeScene} onClick={handleAddDemoRect}>
            + Rect (demo)
          </button>
        </main>

        <aside className="panel control-panel">
          <h2>Control</h2>
          <OutputPanel />
          <p className="placeholder">Opacity / blend / transport — coming next</p>
        </aside>
      </div>
    </div>
  );
}
