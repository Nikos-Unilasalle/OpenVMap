import { DragEvent, useCallback, useEffect, useRef, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useProjectStore } from "../shared/store";
import { MediaAsset, Point, Scene } from "../shared/types";
import { buildMediaAssets, getMediaAspectRatio } from "../shared/mediaImport";
import { createRectForMedia } from "../shared/shapeFactory";
import { clientToSceneCoords } from "../shared/renderer/fit";
import { MEDIA_DRAG_MIME } from "./MediaBin";

type DragZone = "media" | "canvas" | null;

interface UseCanvasMediaDropArgs {
  editingScene: Scene | null;
  canvasWidth: number;
  canvasHeight: number;
}

function isInside(rect: DOMRect | undefined, x: number, y: number): boolean {
  return !!rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

export function useCanvasMediaDrop({ editingScene, canvasWidth, canvasHeight }: UseCanvasMediaDropArgs) {
  const addMedia = useProjectStore((s) => s.addMedia);
  const addShape = useProjectStore((s) => s.addShape);
  const addAudioTrack = useProjectStore((s) => s.addAudioTrack);
  const selectShape = useProjectStore((s) => s.selectShape);

  const mediaBinRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const scaleFactorRef = useRef(window.devicePixelRatio || 1);
  const [dragZone, setDragZone] = useState<DragZone>(null);
  const [dropError, setDropError] = useState<string | null>(null);

  // The Tauri drop listener is registered once and never torn down, so it can
  // never miss a drop. Anything it needs that changes per-render is read
  // through this ref instead of through the effect's closure.
  const latest = useRef({ editingScene, canvasWidth, canvasHeight });
  latest.current = { editingScene, canvasWidth, canvasHeight };

  useEffect(() => {
    getCurrentWindow()
      .scaleFactor()
      .then((factor) => {
        scaleFactorRef.current = factor;
      })
      .catch(() => {
        scaleFactorRef.current = window.devicePixelRatio || 1;
      });
  }, []);

  const resolveZone = useCallback((x: number, y: number): DragZone => {
    if (isInside(mediaBinRef.current?.getBoundingClientRect(), x, y)) return "media";
    if (isInside(canvasHostRef.current?.getBoundingClientRect(), x, y)) return "canvas";
    return null;
  }, []);

  const placeMediaAt = useCallback(
    async (asset: MediaAsset, scenePos: Point) => {
      const { editingScene: scene, canvasWidth: width, canvasHeight: height } = latest.current;
      if (!scene) return;

      if (asset.type === "audio") {
        addAudioTrack(scene.id, asset.id);
        return;
      }

      const aspectRatio = await getMediaAspectRatio(asset);
      const ctx = { canvasWidth: width, canvasHeight: height, existingCount: scene.shapes.length };
      const rect = createRectForMedia(ctx, asset.id, aspectRatio, scenePos);
      addShape(scene.id, rect);
      selectShape(rect.id);
    },
    [addAudioTrack, addShape, selectShape],
  );

  useEffect(() => {
    let unlisten: (() => void) | null = null;
    let cancelled = false;

    void getCurrentWebview()
      .onDragDropEvent((event) => {
        const scale = scaleFactorRef.current;

        if (event.payload.type === "over") {
          setDragZone(resolveZone(event.payload.position.x / scale, event.payload.position.y / scale));
          return;
        }

        if (event.payload.type !== "drop") {
          setDragZone(null);
          return;
        }

        const x = event.payload.position.x / scale;
        const y = event.payload.position.y / scale;
        const zone = resolveZone(x, y);
        setDragZone(null);

        buildMediaAssets(event.payload.paths)
          .then(async (assets) => {
            setDropError(assets.length === 0 ? "Unsupported file type" : null);
            for (const asset of assets) {
              addMedia(asset);
              if (zone !== "canvas" || !canvasHostRef.current) continue;
              const scenePos = clientToSceneCoords(
                x,
                y,
                canvasHostRef.current.getBoundingClientRect(),
                latest.current.canvasWidth,
                latest.current.canvasHeight,
              );
              await placeMediaAt(asset, scenePos);
            }
          })
          .catch((err) => setDropError(String(err)));
      })
      .then((fn) => {
        if (cancelled) fn();
        else unlisten = fn;
      });

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [addMedia, placeMediaAt, resolveZone]);

  function handleCanvasDragOver(e: DragEvent<HTMLDivElement>) {
    if (e.dataTransfer.types.includes(MEDIA_DRAG_MIME)) e.preventDefault();
  }

  function handleCanvasDrop(e: DragEvent<HTMLDivElement>) {
    const mediaId = e.dataTransfer.getData(MEDIA_DRAG_MIME);
    if (!mediaId) return;
    e.preventDefault();
    const asset = useProjectStore.getState().project.media.find((m) => m.id === mediaId);
    if (!asset) return;
    const scenePos = clientToSceneCoords(
      e.clientX,
      e.clientY,
      e.currentTarget.getBoundingClientRect(),
      canvasWidth,
      canvasHeight,
    );
    void placeMediaAt(asset, scenePos);
  }

  return {
    mediaBinRef,
    canvasHostRef,
    isDragOverMedia: dragZone === "media",
    isDragOverCanvas: dragZone === "canvas",
    dropError,
    handleCanvasDragOver,
    handleCanvasDrop,
  };
}
