import { Assets, Texture } from "pixi.js";
import { MediaAsset } from "../types";
import { loadCablePatch } from "./cablePatch";

const cache = new Map<string, Texture>();
const pending = new Map<string, Promise<Texture>>();
const liveCanvasMediaIds = new Set<string>();

export function getCachedTexture(mediaId: string): Texture | null {
  return cache.get(mediaId) ?? null;
}

export function getLiveCanvasMediaIds(): ReadonlySet<string> {
  return liveCanvasMediaIds;
}

export async function loadMediaTexture(media: MediaAsset, srcUrl: string): Promise<Texture> {
  const existing = cache.get(media.id);
  if (existing) return existing;

  const inFlight = pending.get(media.id);
  if (inFlight) return inFlight;

  const promise = (
    media.type === "cable" ? loadCablePatch(media.id, media.filePath) : Assets.load<Texture>(srcUrl)
  ).then((texture) => {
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
}

export function getVideoElement(mediaId: string): HTMLVideoElement | null {
  const resource = (cache.get(mediaId)?.source as unknown as { resource?: unknown })?.resource;
  return resource instanceof HTMLVideoElement ? resource : null;
}
