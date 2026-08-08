import { useEffect, useRef } from "react";
import { Application, Container, Texture } from "pixi.js";
import { MediaAsset, Scene, Shape } from "../types";
import { buildShapeDisplay } from "./shapes";
import { getCachedTexture, loadMediaTexture } from "./textures";

interface SceneRendererProps {
  scene: Scene | null;
  mediaMap: Record<string, MediaAsset>;
  resolveMediaUrl: (media: MediaAsset) => string;
  backgroundColor?: number;
}

export function SceneRenderer({ scene, mediaMap, resolveMediaUrl, backgroundColor = 0x000000 }: SceneRendererProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);
  const layerRef = useRef<Container | null>(null);
  const displaysRef = useRef<Map<string, { shape: Shape; display: Container }>>(new Map());

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;

    const app = new Application();
    app
      .init({ resizeTo: host, backgroundColor, antialias: true })
      .then(() => {
        if (disposed) return;
        host.appendChild(app.canvas);
        const layer = new Container();
        app.stage.addChild(layer);
        layerRef.current = layer;
        appRef.current = app;
      })
      .catch((err) => console.error("Pixi init failed", err));

    return () => {
      disposed = true;
      layerRef.current = null;
      displaysRef.current.clear();
      appRef.current?.destroy(true, { children: true, texture: true });
      appRef.current = null;
    };
  }, [backgroundColor]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || !scene) return;

    const seen = new Set<string>();

    for (const shape of scene.shapes) {
      seen.add(shape.id);
      const existing = displaysRef.current.get(shape.id);
      if (existing && existing.shape === shape) continue;

      if (existing) {
        layer.removeChild(existing.display);
        existing.display.destroy({ children: true });
      }

      const media = shape.mediaId ? mediaMap[shape.mediaId] : null;
      const texture = media ? getCachedTexture(media.id) : null;
      const display = buildShapeDisplay(shape, texture);
      layer.addChild(display);
      displaysRef.current.set(shape.id, { shape, display });

      if (media && !texture) {
        loadMediaTexture(media, resolveMediaUrl(media))
          .then((loaded) => refreshShapeTexture(shape.id, loaded))
          .catch((err) => console.error("texture load failed", media.id, err));
      }
    }

    for (const [id, entry] of displaysRef.current) {
      if (!seen.has(id)) {
        layer.removeChild(entry.display);
        entry.display.destroy({ children: true });
        displaysRef.current.delete(id);
      }
    }
  }, [scene, mediaMap, resolveMediaUrl]);

  function refreshShapeTexture(shapeId: string, texture: Texture) {
    const layer = layerRef.current;
    const entry = displaysRef.current.get(shapeId);
    if (!layer || !entry) return;
    layer.removeChild(entry.display);
    entry.display.destroy({ children: true });
    const display = buildShapeDisplay(entry.shape, texture);
    layer.addChild(display);
    displaysRef.current.set(shapeId, { shape: entry.shape, display });
  }

  return <div ref={hostRef} style={{ width: "100%", height: "100%" }} />;
}
