let shiftHeld = false;
const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Shift" || shiftHeld) return;
    shiftHeld = true;
    listeners.forEach((l) => l());
  });
  window.addEventListener("keyup", (e) => {
    if (e.key !== "Shift") return;
    shiftHeld = false;
    listeners.forEach((l) => l());
  });
  window.addEventListener("blur", () => {
    if (!shiftHeld) return;
    shiftHeld = false;
    listeners.forEach((l) => l());
  });
}

export function isShiftHeld(): boolean {
  return shiftHeld;
}

export function onShiftChange(callback: () => void): () => void {
  listeners.add(callback);
  return () => listeners.delete(callback);
}
