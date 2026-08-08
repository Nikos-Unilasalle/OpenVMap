import { useEffect, useState } from "react";
import { MonitorInfo, closeOutputWindow, listMonitors, openOutputWindow } from "../shared/ipc";

type OutputMode = "fullscreen" | "window";

export function OutputPanel() {
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [selected, setSelected] = useState<number>(0);
  const [mode, setMode] = useState<OutputMode>("fullscreen");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listMonitors()
      .then((list) => {
        setMonitors(list);
        const primaryIndex = list.findIndex((m) => m.isPrimary);
        setSelected(primaryIndex >= 0 ? primaryIndex : 0);
      })
      .catch((err) => setError(String(err)));
  }, []);

  async function handleOpen() {
    const monitor = monitors[selected];
    if (!monitor) return;
    try {
      await openOutputWindow(monitor, mode === "fullscreen");
      setError(null);
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleClose() {
    try {
      await closeOutputWindow();
    } catch (err) {
      setError(String(err));
    }
  }

  return (
    <div className="output-panel">
      <h3>Output display</h3>
      {monitors.length === 0 && <p className="placeholder">No monitors detected</p>}
      {monitors.length > 0 && (
        <select value={selected} onChange={(e) => setSelected(Number(e.target.value))}>
          {monitors.map((m, i) => (
            <option key={`${m.x},${m.y}`} value={i}>
              {m.name || `Display ${i + 1}`} — {m.width}×{m.height}
              {m.isPrimary ? " (primary)" : ""}
            </option>
          ))}
        </select>
      )}
      <div className="output-mode-toggle">
        <label className="radio-label">
          <input
            type="radio"
            name="output-mode"
            checked={mode === "fullscreen"}
            onChange={() => setMode("fullscreen")}
          />
          Fullscreen on display
        </label>
        <label className="radio-label">
          <input
            type="radio"
            name="output-mode"
            checked={mode === "window"}
            onChange={() => setMode("window")}
          />
          External window
        </label>
      </div>
      <div className="output-panel-actions">
        <button onClick={handleOpen} disabled={monitors.length === 0}>
          Go live
        </button>
        <button onClick={handleClose}>Close</button>
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
