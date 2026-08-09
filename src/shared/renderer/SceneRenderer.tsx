import { useEffect, useRef, useState } from "react";
import { Application, Container, Texture } from "pixi.js";
import {
  DEFAULT_CANVAS_HEIGHT,
  DEFAULT_CANVAS_WIDTH,
  MediaAsset,
  Scene,
  Shape,
  isMediaBound,
} from "../types";
import { ShapeAnimator, buildShapeDisplay } from "./shapes";
import { buildHandles } from "./handles";
import { getCachedTexture, getLiveCanvasMediaIds, getVideoElement, loadMediaTexture } from "./textures";
import { releaseTextTexture } from "./textTextures";
import { computeCanvasFit } from "./fit";

interface ShapeEntry {
  shape: Shape;
  display: Container;
  animate: ShapeAnimator | null;
  textTextureKeyUsed: string | null;
}

/** Removes a shape's display and drops its claim on any cached text texture. */
function disposeEntry(layer: Container, entry: ShapeEntry): void {
  layer.removeChild(entry.display);
  entry.display.destroy({ children: true });
  if (entry.textTextureKeyUsed) releaseTextTexture(entry.textTextureKeyUsed);
}

interface SceneRendererProps {
  scene: Scene | null;
  mediaMap: Record<string, MediaAsset>;
  resolveMediaUrl: (media: MediaAsset) => string;
  canvasWidth?: number;
  canvasHeight?: number;
  backgroundColor?: number;
  backgroundAlpha?: number;
  interactive?: boolean;
  isPlaying?: boolean;
  selectedShapeId?: string | null;
  onSelectShape?: (shapeId: string | null) => void;
  onUpdateShape?: (shapeId: string, patch: Partial<Shape>) => void;
  onMediaError?: (media: MediaAsset, message: string) => void;
}

export function SceneRenderer({
  scene,
  mediaMap,
  resolveMediaUrl,
  canvasWidth = DEFAULT_CANVAS_WIDTH,
  canvasHeight = DEFAULT_CANVAS_HEIGHT,
  backgroundColor = 0x000000,
  backgroundAlpha = 1,
  interactive = false,
  isPlaying = true,
  selectedShapeId = null,
  onSelectShape,
  onUpdateShape,
  onMediaError,
}: SceneRendererProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);
  const layerRef = useRef<Container | null>(null);
  const handleLayerRef = useRef<Container | null>(null);
  const displaysRef = useRef<Map<string, ShapeEntry>>(new Map());
  const canvasSizeRef = useRef({ width: canvasWidth, height: canvasHeight });
  canvasSizeRef.current = { width: canvasWidth, height: canvasHeight };
  const tickerCleanupRef = useRef<(() => void) | null>(null);

  // Pixi initialises asynchronously, so the sync effects below would otherwise
  // run once against a null layer and not run again until `scene` changed
  // identity — leaving a freshly opened window empty.
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;

    const app = new Application();
    app
      .init({ resizeTo: host, backgroundColor, backgroundAlpha, antialias: true })
      .then(() => {
        if (disposed) return;
        host.appendChild(app.canvas);

        const layer = new Container();
        const handleLayer = new Container();
        app.stage.addChild(layer);
        app.stage.addChild(handleLayer);

        app.stage.eventMode = "static";
        app.stage.hitArea = app.screen;
        app.stage.on("pointerdown", () => onSelectShape?.(null));

        function fitLayer() {
          const { width, height } = canvasSizeRef.current;
          const { scale, offsetX, offsetY } = computeCanvasFit(
            app.renderer.width,
            app.renderer.height,
            width,
            height,
          );
          layer.scale.set(scale);
          handleLayer.scale.set(scale);
          layer.position.set(offsetX, offsetY);
          handleLayer.position.set(offsetX, offsetY);
        }

        app.renderer.on("resize", fitLayer);
        fitLayer();

        function onTick() {
          for (const mediaId of getLiveCanvasMediaIds()) {
            getCachedTexture(mediaId)?.source.update();
          }
          // Wall-clock driven so both windows animate in phase without syncing.
          const elapsedSeconds = Date.now() / 1000;
          for (const entry of displaysRef.current.values()) {
            try {
              entry.animate?.(elapsedSeconds);
            } catch (err) {
              // One bad shape must not take the whole ticker down with it,
              // which would silently freeze every other animation.
              console.error("shape animation failed", err);
              entry.animate = null;
            }
          }
        }

        app.ticker.add(onTick);
        tickerCleanupRef.current = () => app.ticker.remove(onTick);

        layerRef.current = layer;
        handleLayerRef.current = handleLayer;
        appRef.current = app;
        setIsReady(true);
      })
      .catch((err) => console.error("Pixi init failed", err));

    return () => {
      disposed = true;
      setIsReady(false);
      tickerCleanupRef.current?.();
      tickerCleanupRef.current = null;
      layerRef.current = null;
      handleLayerRef.current = null;
      displaysRef.current.clear();
      // texture:false — textures live in the shared module cache and are reused
      // by the other renderer during a crossfade. Destroying them here would
      // blank out the scene that is still on screen.
      appRef.current?.destroy(true, { children: true, texture: false });
      appRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backgroundColor, backgroundAlpha]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || !scene) return;

    const seen = new Set<string>();

    for (const shape of scene.shapes) {
      seen.add(shape.id);
      const existing = displaysRef.current.get(shape.id);
      if (existing && existing.shape === shape) continue;

      const media = isMediaBound(shape) && shape.mediaId ? mediaMap[shape.mediaId] : null;
      const texture = media ? getCachedTexture(media.id) : null;
      // Built before the old entry is released: releasing first would drop the
      // shared text texture's last reference and destroy the very texture the
      // rebuild is about to reuse.
      const built = buildShapeDisplay(
        shape,
        texture,
        interactive ? onSelectShape : undefined,
        appRef.current?.renderer,
      );
      if (existing) disposeEntry(layer, existing);
      layer.addChild(built.display);
      displaysRef.current.set(shape.id, { shape, ...built });

      if (media && !texture) {
        loadMediaTexture(media, resolveMediaUrl(media))
          .then((loaded) => refreshShapeTexture(shape.id, loaded))
          .catch((err) => {
            console.error("texture load failed", media.id, err);
            onMediaError?.(media, err instanceof Error ? err.message : String(err));
          });
      }
    }

    for (const [id, entry] of displaysRef.current) {
      if (!seen.has(id)) {
        disposeEntry(layer, entry);
        displaysRef.current.delete(id);
      }
    }
  }, [isReady, scene, mediaMap, resolveMediaUrl, interactive, onSelectShape, onMediaError]);

  useEffect(() => {
    if (!scene) return;
    for (const shape of scene.shapes) {
      if (!isMediaBound(shape) || !shape.mediaId) continue;
      const media = mediaMap[shape.mediaId];
      if (media?.type !== "video") continue;
      const video = getVideoElement(media.id);
      if (!video) continue;
      if (isPlaying) void video.play().catch(() => {});
      else video.pause();
    }
  }, [scene, mediaMap, isPlaying]);

  useEffect(() => {
    const app = appRef.current;
    const layer = layerRef.current;
    const handleLayer = handleLayerRef.current;
    if (!app || !layer || !handleLayer) return;

    handleLayer.removeChildren().forEach((child) => child.destroy({ children: true }));

    if (!interactive || !onUpdateShape || !selectedShapeId || !scene) return;
    const shape = scene.shapes.find((s) => s.id === selectedShapeId);
    if (!shape) return;

    const handles = buildHandles(shape, app, layer, (patch) => onUpdateShape(shape.id, patch));
    handleLayer.addChild(handles);
  }, [isReady, scene, selectedShapeId, interactive, onUpdateShape]);

  function refreshShapeTexture(shapeId: string, texture: Texture) {
    const layer = layerRef.current;
    const entry = displaysRef.current.get(shapeId);
    if (!layer || !entry) return;
    const built = buildShapeDisplay(
      entry.shape,
      texture,
      interactive ? onSelectShape : undefined,
      appRef.current?.renderer,
    );
    disposeEntry(layer, entry);
    layer.addChild(built.display);
    displaysRef.current.set(shapeId, { shape: entry.shape, ...built });
  }

  return <div ref={hostRef} style={{ width: "100%", height: "100%" }} />;
}
