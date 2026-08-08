import { useEffect, useMemo } from "react";
import { useProjectStore } from "../shared/store";
import { SceneRenderer } from "../shared/renderer/SceneRenderer";
import { startReceiving } from "../shared/ipc";

export function OutputWindow() {
  const project = useProjectStore((s) => s.project);

  useEffect(() => startReceiving(), []);

  const activeScene = useMemo(
    () => project.scenes.find((s) => s.id === project.activeSceneId) ?? null,
    [project.scenes, project.activeSceneId],
  );

  const mediaMap = useMemo(
    () => Object.fromEntries(project.media.map((m) => [m.id, m])),
    [project.media],
  );

  return (
    <div style={{ width: "100vw", height: "100vh", background: "#000" }}>
      <SceneRenderer
        scene={activeScene}
        mediaMap={mediaMap}
        resolveMediaUrl={(m) => m.filePath}
        canvasWidth={project.canvasWidth}
        canvasHeight={project.canvasHeight}
      />
    </div>
  );
}
