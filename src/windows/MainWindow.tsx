import { useEffect, useMemo, useState } from "react";
import { confirm } from "@tauri-apps/plugin-dialog";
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
import { useResizablePanel } from "./useResizablePanel";
import { CollapsibleSection } from "./CollapsibleSection";
import "./main-window.css";

export function MainWindow() {
  const project = useProjectStore((s) => s.project);
  const addScene = useProjectStore((s) => s.addScene);
  const updateScene = useProjectStore((s) => s.updateScene);
  const goLive = useProjectStore((s) => s.goLive);
  const duplicateScene = useProjectStore((s) => s.duplicateScene);
  const removeScene = useProjectStore((s) => s.removeScene);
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
    draggingMedia,
    startMediaDrag,
  } = useCanvasMediaDrop({
    editingScene,
    canvasWidth: project.canvasWidth,
    canvasHeight: project.canvasHeight,
  });

  const controlPanel = useResizablePanel({ defaultWidth: 280, minWidth: 220, maxWidth: 560 });
  const [mediaError, setMediaError] = useState<string | null>(null);

  function handleAddScene() {
    const id = addScene(`Scene ${project.scenes.length + 1}`);
    setEditingSceneId(id);
  }

  async function handleDeleteScene() {
    if (!editingScene) return;
    const isLive = editingScene.id === project.activeSceneId;
    const confirmed = await confirm(
      isLive
        ? `Delete "${editingScene.name}"? It is currently live — the output will go black.`
        : `Delete "${editingScene.name}" and its ${editingScene.shapes.length} shape(s)?`,
      { title: "Delete scene", kind: "warning" },
    );
    if (!confirmed) return;

    const remaining = project.scenes.filter((s) => s.id !== editingScene.id);
    removeScene(editingScene.id);
    setEditingSceneId(remaining[0]?.id ?? null);
  }

  return (
    <div className="main-window">
      <ProjectPanel />
      <div
        className="main-window-body"
        style={{ gridTemplateColumns: `220px 200px 1fr ${controlPanel.width}px` }}
      >
        <aside className="panel media-bin" ref={mediaBinRef}>
          <h2>Chutier</h2>
          <MediaBin isDragOver={isDragOverMedia} onMediaDragStart={startMediaDrag} />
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
          <div className="scene-list-actions">
            <button onClick={handleAddScene}>+ Scene</button>
            <button
              disabled={!editingScene}
              onClick={() => {
                if (!editingScene) return;
                const id = duplicateScene(editingScene.id);
                if (id) setEditingSceneId(id);
              }}
              title="Duplicate the scene being edited"
            >
              Duplicate
            </button>
            <button
              className="danger"
              disabled={!editingScene}
              onClick={handleDeleteScene}
              title="Delete the scene being edited"
            >
              Delete
            </button>
          </div>
        </section>

        <main className="panel scene-editor">
          <h2>Scene editor</h2>
          <div
            className={`canvas-host${isDragOverCanvas ? " drag-over" : ""}`}
            ref={canvasHostRef}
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
                onMediaError={(media, message) => setMediaError(`${media.name}: ${message}`)}
              />
            )}
          </div>
          {dropError && <p className="error">{dropError}</p>}
          {mediaError && (
            <p className="error" onClick={() => setMediaError(null)} title="Click to dismiss">
              {mediaError}
            </p>
          )}
        </main>

        <aside className={`panel control-panel${controlPanel.isResizing ? " resizing" : ""}`}>
          <div
            className="panel-resize-handle"
            onPointerDown={controlPanel.startResizing}
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize control panel"
          />
          <h2>Control</h2>
          <TransportControl />
          {editingScene && (
            <>
              <CollapsibleSection id="scene" title="Scene">
                <SceneSettings
                  scene={editingScene}
                  onUpdate={(patch) => updateScene(editingScene.id, patch)}
                />
              </CollapsibleSection>
              <CollapsibleSection id="audio" title="Audio" defaultOpen={false}>
                <AudioMixer scene={editingScene} media={project.media} />
              </CollapsibleSection>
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
          <CollapsibleSection id="output" title="Output" defaultOpen={false}>
            <OutputPanel />
          </CollapsibleSection>
        </aside>
      </div>

      {draggingMedia && (
        <div
          className="media-drag-ghost"
          style={{ left: draggingMedia.x + 12, top: draggingMedia.y + 12 }}
        >
          {draggingMedia.media.name}
        </div>
      )}
    </div>
  );
}
