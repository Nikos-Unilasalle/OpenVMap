import { open } from "@tauri-apps/plugin-dialog";
import { convertFileSrc } from "@tauri-apps/api/core";
import { v4 as uuid } from "uuid";
import { MediaAsset, MediaType } from "./types";
import { validateCableExport } from "./renderer/cablePatch";
import { isSvgPath, parseSvgAspectRatio } from "./svg";

const IMAGE_EXT = ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"];
const VIDEO_EXT = ["mp4", "mov", "webm", "mkv", "avi"];
const AUDIO_EXT = ["mp3", "wav", "ogg", "flac", "aac", "m4a"];

function detectMediaType(path: string): MediaType | null {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  if (IMAGE_EXT.includes(ext)) return "image";
  if (VIDEO_EXT.includes(ext)) return "video";
  if (AUDIO_EXT.includes(ext)) return "audio";
  return null;
}

function nameFromPath(path: string): string {
  return path.split(/[/\\]/).pop() ?? path;
}

async function generateVideoThumbnail(url: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.src = url;
    video.muted = true;
    video.crossOrigin = "anonymous";

    const cleanup = () => {
      video.src = "";
    };

    video.addEventListener("loadedmetadata", () => {
      video.currentTime = Math.min(1, video.duration / 2 || 0);
    });

    video.addEventListener("seeked", () => {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        cleanup();
        resolve(undefined);
        return;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      cleanup();
      resolve(canvas.toDataURL("image/jpeg", 0.7));
    });

    video.addEventListener("error", () => {
      cleanup();
      resolve(undefined);
    });
  });
}

export async function pickMediaFiles(): Promise<MediaAsset[]> {
  const selection = await open({
    multiple: true,
    filters: [
      { name: "Media", extensions: [...IMAGE_EXT, ...VIDEO_EXT, ...AUDIO_EXT] },
    ],
  });
  if (!selection) return [];
  const paths = Array.isArray(selection) ? selection : [selection];
  return buildMediaAssets(paths);
}

export async function buildMediaAssets(paths: string[]): Promise<MediaAsset[]> {
  const assets: MediaAsset[] = [];
  for (const path of paths) {
    const type = detectMediaType(path);
    if (!type) continue;
    const url = convertFileSrc(path);
    const asset: MediaAsset = {
      id: uuid(),
      name: nameFromPath(path),
      type,
      filePath: path,
    };
    if (type === "video") {
      asset.thumbnailPath = await generateVideoThumbnail(url);
    } else if (type === "image") {
      asset.thumbnailPath = url;
    }
    assets.push(asset);
  }
  return assets;
}

export function resolveMediaUrl(media: MediaAsset): string {
  return convertFileSrc(media.filePath);
}

const DEFAULT_ASPECT_RATIO = 16 / 9;

/** Natural width/height ratio of image/video media, for sizing a new shape. Falls back to 16:9. */
export async function getMediaAspectRatio(media: MediaAsset): Promise<number> {
  const url = resolveMediaUrl(media);

  if (media.type === "image" && isSvgPath(media.filePath)) {
    // <img>.naturalWidth/Height is not trustworthy here: a browser reports a
    // flat 300×150 for an SVG that only declares a viewBox, regardless of its
    // actual proportions. Read the ratio from the markup instead.
    try {
      const svgText = await (await fetch(url)).text();
      return parseSvgAspectRatio(svgText) ?? DEFAULT_ASPECT_RATIO;
    } catch {
      return DEFAULT_ASPECT_RATIO;
    }
  }

  if (media.type === "image") {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img.naturalWidth / img.naturalHeight || DEFAULT_ASPECT_RATIO);
      img.onerror = () => resolve(DEFAULT_ASPECT_RATIO);
      img.src = url;
    });
  }
  if (media.type === "video") {
    return new Promise((resolve) => {
      const video = document.createElement("video");
      video.addEventListener("loadedmetadata", () => {
        resolve(video.videoWidth / video.videoHeight || DEFAULT_ASPECT_RATIO);
        video.src = "";
      });
      video.addEventListener("error", () => resolve(DEFAULT_ASPECT_RATIO));
      video.src = url;
    });
  }
  return DEFAULT_ASPECT_RATIO;
}

/**
 * Rejects folders that are not a complete cables.gl export, so the problem is
 * reported at import time instead of silently yielding a blank shape later.
 */
export async function pickCableFolder(): Promise<MediaAsset | null> {
  const selection = await open({ directory: true, multiple: false });
  if (!selection || Array.isArray(selection)) return null;

  const problem = await validateCableExport(selection);
  if (problem) throw new Error(problem);

  return {
    id: uuid(),
    name: nameFromPath(selection),
    type: "cable",
    filePath: selection,
  };
}
