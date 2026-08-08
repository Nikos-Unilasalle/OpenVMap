import { DragEvent, useEffect, useRef, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useProjectStore } from "../shared/store";
import { Point, Scene } from "../shared/types";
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

export function useCanvasMediaDrop({ editingScene, canvasWidth, canvasHeight }: UseCanvasMediaDropArgs) {
  const media = useProjectStore((s) => s.project.media);
  const addMedia = useProjectStore((s) => s.addMedia);
  const addShape = useProjectStore((s) => s.addShape);
  const addAudioTrack = useProjectStore((s) => s.addAudioTrack);
  const selectShape = useProjectStore((s) => s.selectShape);

  const mediaBinRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const scaleFactorRef = useRef(1);
  const [dragZone, setDragZone] = useState<DragZone>(null);
  const [dropError, setDropError] = useState<string | null>(null);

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

  function resolveZone(x: number, y: number): DragZone {
    const mediaRect = mediaBinRef.current?.getBoundingClientRect();
    if (mediaRect && x >= mediaRect.left && x <= mediaRect.right && y >= mediaRect.top && y <= mediaRect.bottom) {
      return "media";
    }
    const canvasRect = canvasHostRef.current?.getBoundingClientRect();
    if (
      canvasRect &&
      x >= canvasRect.left &&
      x <= canvasRect.right &&
      y >= canvasRect.top &&
      y <= canvasRect.bottom
    ) {
      return "canvas";
    }
    return null;
  }

  async function placeMediaAt(mediaId: string, mediaType: string, scenePos: Point) {
    if (!editingScene) return;
    if (mediaType === "audio") {
      addAudioTrack(editingScene.id, mediaId);
      return;
    }
    const asset = media.find((m) => m.id === mediaId);
    const aspectRatio = asset ? await getMediaAspectRatio(asset) : 16 / 9;
    const ctx = { canvasWidth, canvasHeight, existingCount: editingScene.shapes.length };
    const rect = createRectForMedia(ctx, mediaId, aspectRatio, scenePos);
    addShape(editingScene.id, rect);
    selectShape(rect.id);
  }

  useEffect(() => {
    const unlistenPromise = getCurrentWebview().onDragDropEvent((event) => {
      const scaleFactor = scaleFactorRef.current;

      if (event.payload.type === "over") {
        setDragZone(resolveZone(event.payload.position.x / scaleFactor, event.payload.position.y / scaleFactor));
        return;
      }

      if (event.payload.type !== "drop") {
        setDragZone(null);
        return;
      }

      const x = event.payload.position.x / scaleFactor;
      const y = event.payload.position.y / scaleFactor;
      const zone = resolveZone(x, y);
      setDragZone(null);

      buildMediaAssets(event.payload.paths)
        .then(async (assets) => {
          for (const asset of assets) {
            addMedia(asset);
            if (zone === "canvas" && canvasHostRef.current) {
              const scenePos = clientToSceneCoords(
                x,
                y,
                canvasHostRef.current.getBoundingClientRect(),
                canvasWidth,
                canvasHeight,
              );
              await placeMediaAt(asset.id, asset.type, scenePos);
            }
          }
        })
        .catch((err) => setDropError(String(err)));
    });

    return () => {
      void unlistenPromise.then((unlisten) => unlisten());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingScene, canvasWidth, canvasHeight, media]);

  function handleCanvasDragOver(e: DragEvent<HTMLDivElement>) {
    if (e.dataTransfer.types.includes(MEDIA_DRAG_MIME)) e.preventDefault();
  }

  function handleCanvasDrop(e: DragEvent<HTMLDivElement>) {
    const mediaId = e.dataTransfer.getData(MEDIA_DRAG_MIME);
    if (!mediaId) return;
    e.preventDefault();
    const asset = media.find((m) => m.id === mediaId);
    if (!asset) return;
    const scenePos = clientToSceneCoords(
      e.clientX,
      e.clientY,
      e.currentTarget.getBoundingClientRect(),
      canvasWidth,
      canvasHeight,
    );
    void placeMediaAt(asset.id, asset.type, scenePos);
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
