import { exists, readTextFile } from "@tauri-apps/plugin-fs";
import { convertFileSrc } from "@tauri-apps/api/core";
import { Texture } from "pixi.js";

declare global {
  interface Window {
    CABLES?: {
      Patch: new (options: {
        patchFile?: string;
        patch?: unknown;
        prefixAssetPath: string;
        glCanvasId: string;
        onError: (err: unknown) => void;
        onFinishedLoading: () => void;
      }) => unknown;
    };
  }
}

const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;

const loadedScripts = new Set<string>();

function loadScript(src: string): Promise<void> {
  if (loadedScripts.has(src)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => {
      loadedScripts.add(src);
      resolve();
    };
    script.onerror = () => reject(new Error(`Failed to load ${src.split("/").pop()}`));
    document.body.appendChild(script);
  });
}

function joinPath(folderPath: string, relative: string): string {
  const clean = relative.replace(/^\.\//, "").replace(/^\//, "");
  return `${folderPath}/${clean}`;
}

interface CableExportLayout {
  /** Script paths, relative to the export folder, in the order index.html loads them. */
  scripts: string[];
  /** Patch JSON path relative to the export folder, when the export ships one. */
  patchFile: string | null;
  assetPrefix: string;
  /** Canvas element id the export's own bootstrap expects to find. */
  canvasId: string;
}

/**
 * cables.gl does not guarantee the file names inside an export — they vary by
 * export mode and version. index.html is the reference implementation the
 * export ships with, so the layout is read from it rather than assumed.
 */
export function parseCableIndexHtml(html: string): CableExportLayout {
  const scripts: string[] = [];
  const scriptRe = /<script[^>]*\ssrc=["']([^"']+)["']/gi;
  for (let match = scriptRe.exec(html); match !== null; match = scriptRe.exec(html)) {
    const src = match[1];
    if (!/^https?:\/\//i.test(src)) scripts.push(src);
  }

  const patchFile = /patchFile\s*:\s*["']([^"']+)["']/i.exec(html)?.[1] ?? null;
  const assetPrefix = /prefixAssetPath\s*:\s*["']([^"']*)["']/i.exec(html)?.[1] ?? "";
  const canvasId = /<canvas[^>]*\sid=["']([^"']+)["']/i.exec(html)?.[1] ?? "glcanvas";

  return { scripts, patchFile, assetPrefix, canvasId };
}

async function readLayout(folderPath: string): Promise<CableExportLayout> {
  const html = await readTextFile(`${folderPath}/index.html`);
  return parseCableIndexHtml(html);
}

/**
 * A cables.gl patch needs its whole exported bundle, not just the patch graph:
 * the runtime and the ops the patch uses ship alongside it. A bare `.cables`
 * file cannot run on its own.
 */
export async function validateCableExport(folderPath: string): Promise<string | null> {
  if (!(await exists(`${folderPath}/index.html`))) {
    return "No index.html in this folder. Pick the folder produced by unzipping a cables.gl patch export.";
  }

  let layout: CableExportLayout;
  try {
    layout = await readLayout(folderPath);
  } catch (err) {
    return `Could not read index.html: ${err instanceof Error ? err.message : String(err)}`;
  }

  if (layout.scripts.length === 0) {
    return "index.html loads no local scripts, so this does not look like a cables.gl export.";
  }

  for (const script of layout.scripts) {
    if (!(await exists(joinPath(folderPath, script)))) {
      return `index.html references ${script}, which is missing from the folder.`;
    }
  }

  return null;
}

/**
 * Loads an exported cables.gl patch into a hidden same-document canvas and
 * returns it as a Pixi texture. The patch's JS runs directly in this page —
 * required so its canvas can be sampled as a WebGL texture — so only import
 * exports you trust.
 */
export async function loadCablePatch(mediaId: string, folderPath: string): Promise<Texture> {
  const layout = await readLayout(folderPath);
  if (layout.scripts.length === 0) {
    throw new Error("index.html loads no local scripts; not a cables.gl export");
  }

  // The canvas must exist under the id the export expects before its scripts
  // run, because some exports look it up as soon as they are evaluated.
  const canvas = document.createElement("canvas");
  canvas.id = layout.canvasId;
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  // Kept inside the viewport but fully transparent: a canvas parked far
  // off-screen can be skipped by the compositor and never produce pixels.
  canvas.style.cssText =
    "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;z-index:-1";
  canvas.dataset.openvmapMedia = mediaId;
  document.body.appendChild(canvas);

  for (const script of layout.scripts) {
    await loadScript(convertFileSrc(joinPath(folderPath, script)));
  }

  if (!window.CABLES) {
    canvas.remove();
    throw new Error("the CABLES runtime did not register after loading the export's scripts");
  }

  try {
    // Exports that inline their patch omit patchFile; CABLES then uses the
    // patch its ops bundle registered on itself.
    new window.CABLES.Patch({
      ...(layout.patchFile ? { patchFile: convertFileSrc(joinPath(folderPath, layout.patchFile)) } : {}),
      prefixAssetPath: convertFileSrc(joinPath(folderPath, layout.assetPrefix)),
      glCanvasId: canvas.id,
      onError: (err) => console.error("cables patch error", err),
      onFinishedLoading: () => {},
    });
  } catch (err) {
    canvas.remove();
    throw err instanceof Error ? err : new Error(String(err));
  }

  // The texture is returned straight away rather than waiting on
  // onFinishedLoading: not every export invokes it, and waiting would leave the
  // shape stuck on its fill colour forever. The per-frame source.update() picks
  // up the patch's output as soon as it starts drawing.
  return Texture.from(canvas);
}
