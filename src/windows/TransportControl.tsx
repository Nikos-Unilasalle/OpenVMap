import { useProjectStore } from "../shared/store";

export function TransportControl() {
  const isPlaying = useProjectStore((s) => s.isPlaying);
  const togglePlaying = useProjectStore((s) => s.togglePlaying);

  return (
    <div className="transport-control">
      <button onClick={togglePlaying}>{isPlaying ? "⏸ Pause" : "▶ Play"}</button>
      <span className="placeholder">Pauses video + audio playback</span>
    </div>
  );
}
