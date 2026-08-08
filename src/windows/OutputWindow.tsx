import { useEffect, useMemo } from "react";
import { useProjectStore } from "../shared/store";
import { startReceiving } from "../shared/ipc";
import { CrossfadeStage } from "./CrossfadeStage";
import { OutputAudioPlayer } from "./OutputAudioPlayer";

export function OutputWindow() {
  const project = useProjectStore((s) => s.project);
  const transition = useProjectStore((s) => s.transition);
  const isPlaying = useProjectStore((s) => s.isPlaying);

  useEffect(() => startReceiving(), []);

  const liveScene = useMemo(
    () => project.scenes.find((s) => s.id === project.activeSceneId) ?? null,
    [project.scenes, project.activeSceneId],
  );

  const fromScene = useMemo(() => {
    if (transition.toSceneId !== project.activeSceneId || !transition.fromSceneId) return null;
    return project.scenes.find((s) => s.id === transition.fromSceneId) ?? null;
  }, [project.scenes, project.activeSceneId, transition]);

  const mediaMap = useMemo(
    () => Object.fromEntries(project.media.map((m) => [m.id, m])),
    [project.media],
  );

  return (
    <div style={{ width: "100vw", height: "100vh", background: "#000" }}>
      <CrossfadeStage
        liveScene={liveScene}
        fromScene={fromScene}
        durationMs={transition.durationMs}
        easing={transition.easing}
        mediaMap={mediaMap}
        canvasWidth={project.canvasWidth}
        canvasHeight={project.canvasHeight}
        isPlaying={isPlaying}
      />
      {liveScene && (
        <OutputAudioPlayer tracks={liveScene.audioTracks} mediaMap={mediaMap} isPlaying={isPlaying} />
      )}
    </div>
  );
}
