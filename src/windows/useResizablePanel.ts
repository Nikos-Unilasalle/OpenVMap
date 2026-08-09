import { useCallback, useEffect, useRef, useState } from "react";

const STORAGE_KEY = "openvmap.controlPanelWidth";

interface UseResizablePanelOptions {
  defaultWidth: number;
  minWidth: number;
  maxWidth: number;
}

function readStoredWidth(fallback: number, min: number, max: number): number {
  try {
    const stored = Number(localStorage.getItem(STORAGE_KEY));
    if (!Number.isFinite(stored) || stored <= 0) return fallback;
    return Math.min(max, Math.max(min, stored));
  } catch {
    return fallback;
  }
}

/**
 * Width of a right-hand panel dragged from its left edge, persisted across runs.
 * Listeners live on `window` so the drag survives the pointer leaving the handle.
 */
export function useResizablePanel({ defaultWidth, minWidth, maxWidth }: UseResizablePanelOptions) {
  const [width, setWidth] = useState(() => readStoredWidth(defaultWidth, minWidth, maxWidth));
  const [isResizing, setIsResizing] = useState(false);
  const widthRef = useRef(width);
  widthRef.current = width;

  useEffect(() => {
    if (!isResizing) return;

    function onMove(event: PointerEvent) {
      const next = Math.min(maxWidth, Math.max(minWidth, window.innerWidth - event.clientX));
      setWidth(next);
    }

    function onUp() {
      setIsResizing(false);
      try {
        localStorage.setItem(STORAGE_KEY, String(widthRef.current));
      } catch {
        // Storage unavailable — the width still applies for this session.
      }
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [isResizing, minWidth, maxWidth]);

  const startResizing = useCallback(() => setIsResizing(true), []);

  return { width, isResizing, startResizing };
}
