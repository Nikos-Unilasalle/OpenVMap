import { useEffect, useMemo } from "react";
import { useProjectStore } from "../shared/store";
import { SceneRenderer } from "../shared/renderer/SceneRenderer";
import { startBroadcasting } from "../shared/ipc";
import { resolveMediaUrl } from "../shared/mediaImport";
import { OutputPanel } from "./OutputPanel";
import { MediaBin } from "./MediaBin";
import { ProjectPanel } from "./ProjectPanel";
import { ShapeToolbar } from "./ShapeToolbar";
import "./main-window.css";

export function MainWindow() {
  const project = useProjectStore((s) => s.project);
  const addScene = useProjectStore((s) => s.addScene);
  const setActiveScene = useProjectStore((s) => s.setActiveScene);
  const updateShape = useProjectStore((s) => s.updateShape);
  const selectedShapeId = useProjectStore((s) => s.selectedShapeId);
  const selectShape = useProjectStore((s) => s.selectShape);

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
            {activeScene && (
              <SceneRenderer
                scene={activeScene}
                mediaMap={mediaMap}
                resolveMediaUrl={resolveMediaUrl}
                canvasWidth={project.canvasWidth}
                canvasHeight={project.canvasHeight}
                interactive
                selectedShapeId={selectedShapeId}
                onSelectShape={selectShape}
                onUpdateShape={(shapeId, patch) => updateShape(activeScene.id, shapeId, patch)}
              />
            )}
          </div>
        </main>

        <aside className="panel control-panel">
          <h2>Control</h2>
          {activeScene && (
            <ShapeToolbar
              scene={activeScene}
              media={project.media}
              canvasWidth={project.canvasWidth}
              canvasHeight={project.canvasHeight}
              selectedShapeId={selectedShapeId}
              onSelectShape={selectShape}
            />
          )}
          <OutputPanel />
        </aside>
      </div>
    </div>
  );
}
