import { Assets, Texture } from "pixi.js";
import { MediaAsset } from "../types";

const cache = new Map<string, Texture>();
const pending = new Map<string, Promise<Texture>>();

export function getCachedTexture(mediaId: string): Texture | null {
  return cache.get(mediaId) ?? null;
}

export async function loadMediaTexture(media: MediaAsset, srcUrl: string): Promise<Texture> {
  const existing = cache.get(media.id);
  if (existing) return existing;

  const inFlight = pending.get(media.id);
  if (inFlight) return inFlight;

  const promise = Assets.load<Texture>(srcUrl).then((texture) => {
    cache.set(media.id, texture);
    pending.delete(media.id);
    return texture;
  });
  pending.set(media.id, promise);
  return promise;
}

export function registerCanvasTexture(mediaId: string, canvas: HTMLCanvasElement): Texture {
  const texture = Texture.from(canvas);
  cache.set(mediaId, texture);
  return texture;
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
