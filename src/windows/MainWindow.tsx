import { useEffect, useMemo, useState } from "react";
import { useProjectStore } from "../shared/store";
import { SceneRenderer } from "../shared/renderer/SceneRenderer";
import { startBroadcasting } from "../shared/ipc";
import { resolveMediaUrl } from "../shared/mediaImport";
import { OutputPanel } from "./OutputPanel";
import { MediaBin } from "./MediaBin";
import { ProjectPanel } from "./ProjectPanel";
import { ShapeToolbar } from "./ShapeToolbar";
import { SceneSettings } from "./SceneSettings";
import { AudioMixer } from "./AudioMixer";
import { TransportControl } from "./TransportControl";
import { useCanvasMediaDrop } from "./useCanvasMediaDrop";
import "./main-window.css";

export function MainWindow() {
  const project = useProjectStore((s) => s.project);
  const addScene = useProjectStore((s) => s.addScene);
  const updateScene = useProjectStore((s) => s.updateScene);
  const goLive = useProjectStore((s) => s.goLive);
  const updateShape = useProjectStore((s) => s.updateShape);
  const selectedShapeId = useProjectStore((s) => s.selectedShapeId);
  const selectShape = useProjectStore((s) => s.selectShape);
  const isPlaying = useProjectStore((s) => s.isPlaying);

  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);

  useEffect(() => startBroadcasting(), []);

  useEffect(() => {
    if (editingSceneId && project.scenes.some((s) => s.id === editingSceneId)) return;
    setEditingSceneId(project.activeSceneId ?? project.scenes[0]?.id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.scenes, project.activeSceneId]);

  const editingScene = useMemo(
    () => project.scenes.find((s) => s.id === editingSceneId) ?? null,
    [project.scenes, editingSceneId],
  );

  const mediaMap = useMemo(
    () => Object.fromEntries(project.media.map((m) => [m.id, m])),
    [project.media],
  );

  const {
    mediaBinRef,
    canvasHostRef,
    isDragOverMedia,
    isDragOverCanvas,
    dropError,
    handleCanvasDragOver,
    handleCanvasDrop,
  } = useCanvasMediaDrop({
    editingScene,
    canvasWidth: project.canvasWidth,
    canvasHeight: project.canvasHeight,
  });

  function handleAddScene() {
    const id = addScene(`Scene ${project.scenes.length + 1}`);
    setEditingSceneId(id);
  }

  return (
    <div className="main-window">
      <ProjectPanel />
      <div className="main-window-body">
        <aside className="panel media-bin" ref={mediaBinRef}>
          <h2>Chutier</h2>
          <MediaBin isDragOver={isDragOverMedia} />
        </aside>

        <section className="panel scene-list">
          <h2>Scenes</h2>
          <ul>
            {project.scenes.map((scene) => (
              <li key={scene.id} className="scene-row">
                <button
                  className={scene.id === editingSceneId ? "active" : ""}
                  onClick={() => setEditingSceneId(scene.id)}
                >
                  {scene.id === project.activeSceneId && <span className="live-dot" title="Live" />}
                  {scene.name}
                </button>
                <button
                  className="go-live-btn"
                  disabled={scene.id === project.activeSceneId}
                  onClick={() => goLive(scene.id)}
                  title="Crossfade to this scene"
                >
                  Go
                </button>
              </li>
            ))}
          </ul>
          <button onClick={handleAddScene}>+ Scene</button>
        </section>

        <main className="panel scene-editor">
          <h2>Scene editor</h2>
          <div
            className={`canvas-host${isDragOverCanvas ? " drag-over" : ""}`}
            ref={canvasHostRef}
            onDragOver={handleCanvasDragOver}
            onDrop={handleCanvasDrop}
          >
            {editingScene && (
              <SceneRenderer
                scene={editingScene}
                mediaMap={mediaMap}
                resolveMediaUrl={resolveMediaUrl}
                canvasWidth={project.canvasWidth}
                canvasHeight={project.canvasHeight}
                interactive
                backgroundAlpha={0}
                isPlaying={isPlaying}
                selectedShapeId={selectedShapeId}
                onSelectShape={selectShape}
                onUpdateShape={(shapeId, patch) => updateShape(editingScene.id, shapeId, patch)}
              />
            )}
          </div>
          {dropError && <p className="error">{dropError}</p>}
        </main>

        <aside className="panel control-panel">
          <h2>Control</h2>
          <TransportControl />
          {editingScene && (
            <>
              <SceneSettings
                scene={editingScene}
                onUpdate={(patch) => updateScene(editingScene.id, patch)}
              />
              <AudioMixer scene={editingScene} media={project.media} />
              <ShapeToolbar
                scene={editingScene}
                media={project.media}
                canvasWidth={project.canvasWidth}
                canvasHeight={project.canvasHeight}
                selectedShapeId={selectedShapeId}
                onSelectShape={selectShape}
              />
            </>
          )}
          <OutputPanel />
        </aside>
      </div>
    </div>
  );
}
