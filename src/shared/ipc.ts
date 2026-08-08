import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import { useProjectStore } from "./store";
import { Project, TransitionState } from "./types";

export interface MonitorInfo {
  name: string;
  width: number;
  height: number;
  x: number;
  y: number;
  isPrimary: boolean;
}

interface ScenePayload {
  project: Project;
  transition: TransitionState;
  isPlaying: boolean;
}

const SCENE_UPDATE_EVENT = "scene:update";
const OUTPUT_READY_EVENT = "output:ready";

export async function listMonitors(): Promise<MonitorInfo[]> {
  const raw = await invoke<
    { name: string; width: number; height: number; x: number; y: number; is_primary: boolean }[]
  >("list_monitors");
  return raw.map((m) => ({
    name: m.name,
    width: m.width,
    height: m.height,
    x: m.x,
    y: m.y,
    isPrimary: m.is_primary,
  }));
}

export async function openOutputWindow(monitor: MonitorInfo, fullscreen: boolean): Promise<void> {
  await invoke("open_output_window", {
    monitorX: monitor.x,
    monitorY: monitor.y,
    monitorWidth: monitor.width,
    monitorHeight: monitor.height,
    fullscreen,
  });
}

export async function closeOutputWindow(): Promise<void> {
  await invoke("close_output_window");
}

function currentPayload(): ScenePayload {
  const state = useProjectStore.getState();
  return { project: state.project, transition: state.transition, isPlaying: state.isPlaying };
}

/** Call once from the main window: broadcasts store changes to the output window. */
export function startBroadcasting(): () => void {
  const unsubscribeStore = useProjectStore.subscribe((state, prev) => {
    if (
      state.project === prev.project &&
      state.transition === prev.transition &&
      state.isPlaying === prev.isPlaying
    )
      return;
    void emit(SCENE_UPDATE_EVENT, currentPayload());
  });

  const readyPromise = listen(OUTPUT_READY_EVENT, () => {
    void emit(SCENE_UPDATE_EVENT, currentPayload());
  });

  return () => {
    unsubscribeStore();
    void readyPromise.then((unlisten) => unlisten());
  };
}

/** Call once from the output window: applies state broadcast by the main window. */
export function startReceiving(): () => void {
  const listenPromise = listen<ScenePayload>(SCENE_UPDATE_EVENT, (event) => {
    useProjectStore.getState().setProject(event.payload.project);
    useProjectStore.getState().setTransition(event.payload.transition);
    useProjectStore.getState().setIsPlaying(event.payload.isPlaying);
  });

  void emit(OUTPUT_READY_EVENT);

  return () => {
    void listenPromise.then((unlisten) => unlisten());
  };
}
