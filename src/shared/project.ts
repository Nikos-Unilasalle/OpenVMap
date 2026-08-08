import { open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { Project } from "./types";

const PROJECT_FILTER = { name: "VideoMapping Project", extensions: ["vmap"] };

function isValidProject(value: unknown): value is Project {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    p.version === 1 &&
    typeof p.name === "string" &&
    Array.isArray(p.scenes) &&
    Array.isArray(p.media)
  );
}

export async function pickSavePath(defaultName: string): Promise<string | null> {
  const path = await save({
    defaultPath: `${defaultName}.vmap`,
    filters: [PROJECT_FILTER],
  });
  return path ?? null;
}

export async function writeProject(path: string, project: Project): Promise<void> {
  await writeTextFile(path, JSON.stringify(project, null, 2));
}

export async function pickAndLoadProject(): Promise<{ path: string; project: Project } | null> {
  const selection = await open({ multiple: false, filters: [PROJECT_FILTER] });
  if (!selection || Array.isArray(selection)) return null;
  const project = await loadProjectFromPath(selection);
  return { path: selection, project };
}

export async function loadProjectFromPath(path: string): Promise<Project> {
  const text = await readTextFile(path);
  const parsed = JSON.parse(text);
  if (!isValidProject(parsed)) {
    throw new Error(`Invalid project file: ${path}`);
  }
  return parsed;
}
