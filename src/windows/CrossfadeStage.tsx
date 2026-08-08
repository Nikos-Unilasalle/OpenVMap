import { CSSProperties, useEffect, useState } from "react";
import { SceneRenderer } from "../shared/renderer/SceneRenderer";
import { MediaAsset, Scene, TransitionEasing } from "../shared/types";
import { resolveMediaUrl } from "../shared/mediaImport";

const CSS_EASING: Record<TransitionEasing, string> = {
  linear: "linear",
  easeInOut: "ease-in-out",
};

interface CrossfadeStageProps {
  liveScene: Scene | null;
  fromScene: Scene | null;
  durationMs: number;
  easing: TransitionEasing;
  mediaMap: Record<string, MediaAsset>;
  canvasWidth: number;
  canvasHeight: number;
  isPlaying: boolean;
}

export function CrossfadeStage({
  liveScene,
  fromScene,
  durationMs,
  easing,
  mediaMap,
  canvasWidth,
  canvasHeight,
  isPlaying,
}: CrossfadeStageProps) {
  const isTransitioning = fromScene !== null;
  const [topOpacity, setTopOpacity] = useState(isTransitioning ? 0 : 1);

  useEffect(() => {
    if (!isTransitioning) {
      setTopOpacity(1);
      return;
    }
    setTopOpacity(0);
    const raf = requestAnimationFrame(() => setTopOpacity(1));
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveScene?.id, isTransitioning]);

  const stageStyle: CSSProperties = { position: "absolute", inset: 0 };

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      {fromScene && (
        <div style={stageStyle}>
          <SceneRenderer
            scene={fromScene}
            mediaMap={mediaMap}
            resolveMediaUrl={resolveMediaUrl}
            canvasWidth={canvasWidth}
            canvasHeight={canvasHeight}
            isPlaying={isPlaying}
          />
        </div>
      )}
      <div
        style={{
          ...stageStyle,
          opacity: topOpacity,
          transition: isTransitioning
            ? `opacity ${durationMs}ms ${CSS_EASING[easing]}`
            : undefined,
        }}
      >
        <SceneRenderer
          scene={liveScene}
          mediaMap={mediaMap}
          resolveMediaUrl={resolveMediaUrl}
          canvasWidth={canvasWidth}
          canvasHeight={canvasHeight}
          isPlaying={isPlaying}
        />
      </div>
    </div>
  );
}
