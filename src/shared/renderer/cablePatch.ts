import { readDir } from "@tauri-apps/plugin-fs";
import { convertFileSrc } from "@tauri-apps/api/core";
import { Texture } from "pixi.js";

declare global {
  interface Window {
    CABLES?: {
      Patch: new (options: {
        patchFile: string;
        prefixAssetPath: string;
        glCanvasId: string;
        onError: (err: unknown) => void;
        onFinishedLoading: () => void;
      }) => unknown;
    };
  }
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.body.appendChild(script);
  });
}

async function findPatchJsonName(folderPath: string): Promise<string> {
  const entries = await readDir(`${folderPath}/js`);
  const jsonEntry = entries.find((e) => e.isFile && e.name.endsWith(".json"));
  if (!jsonEntry) throw new Error(`No patch .json found in ${folderPath}/js`);
  return jsonEntry.name;
}

/**
 * A cables.gl patch needs its whole exported bundle, not just the patch graph:
 * the runtime (`cables.min.js`) and the ops used by the patch (`ops.js`) ship
 * alongside it. A bare `.cables` file cannot run on its own.
 */
export async function validateCableExport(folderPath: string): Promise<string | null> {
  let entries;
  try {
    entries = await readDir(`${folderPath}/js`);
  } catch {
    return "No 'js' folder here. Pick the folder produced by unzipping a cables.gl patch export (it contains index.html, js/ and assets/).";
  }

  const names = new Set(entries.filter((e) => e.isFile).map((e) => e.name));
  const missing = ["cables.min.js", "ops.js"].filter((file) => !names.has(file));
  if (missing.length > 0) {
    return `This folder's js/ is missing ${missing.join(" and ")}. Export the patch from cables.gl with "Export patch" and select the unzipped folder.`;
  }
  if (![...names].some((name) => name.endsWith(".json"))) {
    return "No patch .json found in js/. The export looks incomplete.";
  }
  return null;
}

let coreLibsLoaded: Promise<void> | null = null;

/** libs.core.min.js / cables.min.js define the shared CABLES runtime — load once per session. */
function ensureCoreLibs(folderPath: string): Promise<void> {
  if (!coreLibsLoaded) {
    coreLibsLoaded = (async () => {
      await loadScript(convertFileSrc(`${folderPath}/js/libs.core.min.js`));
      await loadScript(convertFileSrc(`${folderPath}/js/cables.min.js`));
    })();
  }
  return coreLibsLoaded;
}

/**
 * Loads an exported cables.gl patch into a hidden same-document canvas and
 * returns it as a Pixi texture. Runs the patch's JS directly in this page
 * (required so the canvas can be sampled as a WebGL texture) — only import
 * cable.gl exports you trust, this has full page privileges.
 */
export async function loadCablePatch(mediaId: string, folderPath: string): Promise<Texture> {
  await ensureCoreLibs(folderPath);
  const patchFileName = await findPatchJsonName(folderPath);
  await loadScript(convertFileSrc(`${folderPath}/js/ops.js`));

  const canvas = document.createElement("canvas");
  canvas.id = `cable-canvas-${mediaId}`;
  canvas.width = 1280;
  canvas.height = 720;
  canvas.style.position = "fixed";
  canvas.style.left = "-99999px";
  document.body.appendChild(canvas);

  return new Promise((resolve, reject) => {
    if (!window.CABLES) {
      reject(new Error("CABLES runtime failed to load"));
      return;
    }
    new window.CABLES.Patch({
      patchFile: convertFileSrc(`${folderPath}/js/${patchFileName}`),
      prefixAssetPath: convertFileSrc(`${folderPath}/assets/`),
      glCanvasId: canvas.id,
      onError: (err) => reject(err instanceof Error ? err : new Error(String(err))),
      onFinishedLoading: () => resolve(Texture.from(canvas)),
    });
  });
}
