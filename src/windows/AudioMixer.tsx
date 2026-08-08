import { ChangeEvent } from "react";
import { useProjectStore } from "../shared/store";
import { MediaAsset, Scene } from "../shared/types";

interface AudioMixerProps {
  scene: Scene;
  media: MediaAsset[];
}

export function AudioMixer({ scene, media }: AudioMixerProps) {
  const addAudioTrack = useProjectStore((s) => s.addAudioTrack);
  const updateAudioTrack = useProjectStore((s) => s.updateAudioTrack);
  const removeAudioTrack = useProjectStore((s) => s.removeAudioTrack);

  const audioMedia = media.filter((m) => m.type === "audio");
  const mediaById = Object.fromEntries(media.map((m) => [m.id, m]));

  function handleAdd(e: ChangeEvent<HTMLSelectElement>) {
    const mediaId = e.target.value;
    if (mediaId) addAudioTrack(scene.id, mediaId);
    e.target.value = "";
  }

  return (
    <div className="audio-mixer">
      <div className="audio-mixer-header">
        <span>Audio</span>
        <select value="" onChange={handleAdd}>
          <option value="">+ Add track</option>
          {audioMedia.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>

      {scene.audioTracks.map((track) => (
        <div className="audio-track" key={track.id}>
          <span className="audio-track-name">{mediaById[track.mediaId]?.name ?? "?"}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={track.volume}
            onChange={(e) => updateAudioTrack(scene.id, track.id, { volume: Number(e.target.value) })}
          />
          <button
            className={track.muted ? "muted" : ""}
            onClick={() => updateAudioTrack(scene.id, track.id, { muted: !track.muted })}
          >
            {track.muted ? "Muted" : "Mute"}
          </button>
          <button onClick={() => removeAudioTrack(scene.id, track.id)}>×</button>
        </div>
      ))}

      {scene.audioTracks.length === 0 && <p className="placeholder">No audio tracks</p>}
    </div>
  );
}
