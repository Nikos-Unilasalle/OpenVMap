import { useState } from "react";
import { useProjectStore } from "../shared/store";
import { MediaAsset } from "../shared/types";
import { pickCableFolder, pickMediaFiles } from "../shared/mediaImport";
import { releaseMediaTexture } from "../shared/renderer/textures";
import "./media-bin.css";

const TYPE_ICON: Record<string, string> = {
  image: "🖼",
  video: "🎬",
  audio: "🔊",
  cable: "🔗",
};

interface MediaBinProps {
  isDragOver: boolean;
  onMediaDragStart: (media: MediaAsset, startX: number, startY: number) => void;
}

export function MediaBin({ isDragOver, onMediaDragStart }: MediaBinProps) {
  const media = useProjectStore((s) => s.project.media);
  const addMedia = useProjectStore((s) => s.addMedia);
  const removeMedia = useProjectStore((s) => s.removeMedia);
  const [error, setError] = useState<string | null>(null);

  async function handleImportFiles() {
    try {
      const assets = await pickMediaFiles();
      assets.forEach(addMedia);
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleImportCable() {
    try {
      const asset = await pickCableFolder();
      if (asset) addMedia(asset);
    } catch (err) {
      setError(String(err));
    }
  }

  return (
    <div className={`media-bin-content${isDragOver ? " drag-over" : ""}`}>
      <div className="media-bin-actions">
        <button onClick={handleImportFiles}>+ Import</button>
        <button onClick={handleImportCable} title="Runs the exported patch's JS directly in this app — only import cable.gl exports you trust">
          + cable.gl
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="media-grid">
        {media.map((item) => (
          <div
            className="media-card"
            key={item.id}
            title={`${item.name} — drag onto the scene to place it`}
            onPointerDown={(e) => {
              if (e.button === 0) onMediaDragStart(item, e.clientX, e.clientY);
            }}
          >
            <div className="media-thumb">
              {item.thumbnailPath ? (
                <img src={item.thumbnailPath} alt={item.name} />
              ) : (
                <span className="media-icon">{TYPE_ICON[item.type]}</span>
              )}
            </div>
            <span className="media-name">{item.name}</span>
            <button
              className="media-remove"
              onClick={() => {
                removeMedia(item.id);
                releaseMediaTexture(item.id);
              }}
            >
              ×
            </button>
          </div>
        ))}
        {media.length === 0 && <p className="placeholder">Drop files here or Import</p>}
      </div>
    </div>
  );
}
