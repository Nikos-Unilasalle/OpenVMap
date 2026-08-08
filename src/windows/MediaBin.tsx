import { useEffect, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { useProjectStore } from "../shared/store";
import { buildMediaAssets, pickCableFolder, pickMediaFiles } from "../shared/mediaImport";
import "./media-bin.css";

const TYPE_ICON: Record<string, string> = {
  image: "🖼",
  video: "🎬",
  audio: "🔊",
  cable: "🔗",
};

export function MediaBin() {
  const media = useProjectStore((s) => s.project.media);
  const addMedia = useProjectStore((s) => s.addMedia);
  const removeMedia = useProjectStore((s) => s.removeMedia);
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unlistenPromise = getCurrentWebview().onDragDropEvent((event) => {
      if (event.payload.type === "over") {
        setIsDragOver(true);
      } else if (event.payload.type === "drop") {
        setIsDragOver(false);
        buildMediaAssets(event.payload.paths)
          .then((assets) => assets.forEach(addMedia))
          .catch((err) => setError(String(err)));
      } else {
        setIsDragOver(false);
      }
    });
    return () => {
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, [addMedia]);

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
          <div className="media-card" key={item.id} title={item.name}>
            <div className="media-thumb">
              {item.thumbnailPath ? (
                <img src={item.thumbnailPath} alt={item.name} />
              ) : (
                <span className="media-icon">{TYPE_ICON[item.type]}</span>
              )}
            </div>
            <span className="media-name">{item.name}</span>
            <button className="media-remove" onClick={() => removeMedia(item.id)}>
              ×
            </button>
          </div>
        ))}
        {media.length === 0 && <p className="placeholder">Drop files here or Import</p>}
      </div>
    </div>
  );
}
