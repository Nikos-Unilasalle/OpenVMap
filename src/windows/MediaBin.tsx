import { useState } from "react";
import { useProjectStore } from "../shared/store";
import { pickCableFolder, pickMediaFiles } from "../shared/mediaImport";
import { releaseMediaTexture } from "../shared/renderer/textures";
import "./media-bin.css";

const TYPE_ICON: Record<string, string> = {
  image: "🖼",
  video: "🎬",
  audio: "🔊",
  cable: "🔗",
};

export const MEDIA_DRAG_MIME = "application/x-openvmap-media-id";

interface MediaBinProps {
  isDragOver: boolean;
}

export function MediaBin({ isDragOver }: MediaBinProps) {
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
            title={item.name}
            draggable
            onDragStart={(e) => e.dataTransfer.setData(MEDIA_DRAG_MIME, item.id)}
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
