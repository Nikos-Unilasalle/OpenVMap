import { exists, readTextFile } from "@tauri-apps/plugin-fs";
import { convertFileSrc } from "@tauri-apps/api/core";
import { Texture } from "pixi.js";

interface CablesPatchOptions {
  /** Inlined patch graph, used by single-file exports. */
  patch?: unknown;
  /** Patch JSON URL, used by exports that ship the graph separately. */
  patchFile?: string;
  prefixAssetPath: string;
  assetPath: string;
  jsPath: string;
  glCanvasId: string;
  glCanvasResizeToWindow: boolean;
  canvas: Record<string, boolean>;
  onError: (...args: unknown[]) => void;
}

declare global {
  interface Window {
    CABLES?: {
      Patch: new (options: CablesPatchOptions) => unknown;
      /** Set by single-file exports once their bundle has evaluated. */
      exportedPatch?: unknown;
    };
  }
}

/** Exports signal readiness with this DOM event rather than via script onload. */
const CABLES_READY_EVENT = "CABLES.jsLoaded";
const READY_TIMEOUT_MS = 15000;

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
  /** Folders CABLES resolves lazily loaded assets and ops against. */
  assetPath: string;
  jsPath: string;
  /** Canvas element id the export's own bootstrap expects to find. */
  canvasId: string;
}

/**
 * cables.gl does not guarantee the file names inside an export — they vary by
 * export mode and version. index.html is the reference implementation the
 * export ships with, so the layout is read from it rather than assumed.
 */
/**
 * Reads a `key: "value"` option out of the export's bootstrap. The leading
 * boundary matters: without it `assetPath` also matches inside
 * `prefixAssetPath` and picks up the wrong value.
 */
function readOption(html: string, key: string): string | null {
  const re = new RegExp(`(?:^|[\\s,{])["']?${key}["']?\\s*:\\s*["']([^"']*)["']`, "i");
  return re.exec(html)?.[1] ?? null;
}

export function parseCableIndexHtml(html: string): CableExportLayout {
  const scripts: string[] = [];
  const scriptRe = /<script[^>]*\ssrc=["']([^"']+)["']/gi;
  for (let match = scriptRe.exec(html); match !== null; match = scriptRe.exec(html)) {
    const src = match[1];
    if (!/^https?:\/\//i.test(src)) scripts.push(src);
  }

  const canvasId = /<canvas[^>]*\sid=["']([^"']+)["']/i.exec(html)?.[1] ?? "glcanvas";

  return {
    scripts,
    patchFile: readOption(html, "patchFile"),
    assetPrefix: readOption(html, "prefixAssetPath") ?? "",
    assetPath: readOption(html, "assetPath") ?? "assets/",
    jsPath: readOption(html, "jsPath") ?? "js/",
    canvasId,
  };
}

/**
 * Exports load their bundle with `async` and announce readiness with a DOM
 * event, so script onload alone does not mean the runtime is usable. Resolves
 * anyway on timeout so a non-standard export still gets a chance to render.
 */
function waitForCablesRuntime(): Promise<void> {
  if (window.CABLES?.exportedPatch) return Promise.resolve();

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      document.removeEventListener(CABLES_READY_EVENT, onReady);
      resolve();
    }, READY_TIMEOUT_MS);

    function onReady() {
      clearTimeout(timer);
      resolve();
    }

    document.addEventListener(CABLES_READY_EVENT, onReady, { once: true });
  });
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
  // Kept inside the viewport but invisible: a canvas parked far off-screen can
  // be skipped by the compositor and never produce pixels. It keeps its full
  // pixel size because the texture samples the drawing buffer.
  canvas.style.cssText =
    "position:fixed;top:0;left:0;opacity:0;pointer-events:none;z-index:-1";
  canvas.dataset.openvmapMedia = mediaId;
  document.body.appendChild(canvas);

  // Registered before the scripts run so a fast export cannot fire it first.
  const runtimeReady = waitForCablesRuntime();

  for (const script of layout.scripts) {
    await loadScript(convertFileSrc(joinPath(folderPath, script)));
  }
  await runtimeReady;

  if (!window.CABLES) {
    canvas.remove();
    throw new Error("the CABLES runtime did not register after loading the export's scripts");
  }

  const inlinePatch = window.CABLES.exportedPatch;
  if (!inlinePatch && !layout.patchFile) {
    canvas.remove();
    throw new Error("the export provides neither an inlined patch nor a patch file");
  }

  try {
    new window.CABLES.Patch({
      // Single-file exports inline the graph on the runtime; older ones ship
      // it as JSON alongside.
      ...(inlinePatch
        ? { patch: inlinePatch }
        : { patchFile: convertFileSrc(joinPath(folderPath, layout.patchFile!)) }),
      prefixAssetPath: convertFileSrc(joinPath(folderPath, layout.assetPrefix)),
      assetPath: convertFileSrc(joinPath(folderPath, layout.assetPath)),
      jsPath: convertFileSrc(joinPath(folderPath, layout.jsPath)),
      glCanvasId: canvas.id,
      // The canvas is a texture source at a fixed size, not a page-filling view.
      glCanvasResizeToWindow: false,
      canvas: { alpha: true, premultipliedAlpha: true },
      onError: (...args) => console.error("cables patch error", ...args),
    });
  } catch (err) {
    canvas.remove();
    throw err instanceof Error ? err : new Error(String(err));
  }

  // Returned straight away rather than waiting on onFinishedLoading: not every
  // export invokes it, and waiting would leave the shape stuck on its fill
  // colour forever. The per-frame source.update() picks the patch's output up
  // as soon as it starts drawing.
  return Texture.from(canvas);
}
