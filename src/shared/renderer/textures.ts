import { Assets, Texture } from "pixi.js";
import { MediaAsset } from "../types";
import { loadCablePatch } from "./cablePatch";
import { isSvgPath, resolveSvgRasterSize } from "../svg";

const cache = new Map<string, Texture>();
const pending = new Map<string, Promise<Texture>>();
const liveCanvasMediaIds = new Set<string>();

export function getCachedTexture(mediaId: string): Texture | null {
  return cache.get(mediaId) ?? null;
}

export function getLiveCanvasMediaIds(): ReadonlySet<string> {
  return liveCanvasMediaIds;
}

/**
 * Rasterises an SVG at a fixed, generous pixel size rather than whatever Pixi's
 * default loader would pick. Left to its own devices the loader uses the
 * image's natural size — which the browser reports as a flat 300×150 for any
 * SVG that only declares a viewBox — so most vector imports would come out
 * blurry the moment they are scaled up on a projected surface.
 */
async function loadSvgTexture(srcUrl: string): Promise<Texture> {
  const svgText = await (await fetch(srcUrl)).text();
  const { width, height } = resolveSvgRasterSize(svgText);
  return Assets.load<Texture>({ src: srcUrl, data: { width, height, resolution: 1 } });
}

export async function loadMediaTexture(media: MediaAsset, srcUrl: string): Promise<Texture> {
  const existing = cache.get(media.id);
  if (existing) return existing;

  const inFlight = pending.get(media.id);
  if (inFlight) return inFlight;

  // Videos must loop — Pixi's VideoSource defaults to loop:false, which would
  // freeze every clip on its last frame mid-show.
  const load =
    media.type === "cable"
      ? loadCablePatch(media.id, media.filePath)
      : media.type === "video"
        ? Assets.load<Texture>({ src: srcUrl, data: { loop: true, muted: true, autoPlay: true } })
        : isSvgPath(media.filePath)
          ? loadSvgTexture(srcUrl)
          : Assets.load<Texture>(srcUrl);

  const promise = load.then((texture) => {
    cache.set(media.id, texture);
    pending.delete(media.id);
    if (media.type === "cable") liveCanvasMediaIds.add(media.id);
    return texture;
  });
  pending.set(media.id, promise);
  return promise;
}

export function releaseMediaTexture(mediaId: string): void {
  const texture = cache.get(mediaId);
  if (!texture) return;
  texture.destroy(true);
  cache.delete(mediaId);
  pending.delete(mediaId);
  liveCanvasMediaIds.delete(mediaId);
}

export function getVideoElement(mediaId: string): HTMLVideoElement | null {
  const resource = (cache.get(mediaId)?.source as unknown as { resource?: unknown })?.resource;
  return resource instanceof HTMLVideoElement ? resource : null;
}
