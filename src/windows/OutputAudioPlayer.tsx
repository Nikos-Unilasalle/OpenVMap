import { useEffect, useRef } from "react";
import { AudioTrack, MediaAsset } from "../shared/types";
import { resolveMediaUrl } from "../shared/mediaImport";

interface OutputAudioPlayerProps {
  tracks: AudioTrack[];
  mediaMap: Record<string, MediaAsset>;
  isPlaying: boolean;
}

export function OutputAudioPlayer({ tracks, mediaMap, isPlaying }: OutputAudioPlayerProps) {
  const elementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  useEffect(() => {
    for (const [id, el] of elementsRef.current) {
      if (!tracks.some((t) => t.id === id)) {
        el.pause();
        elementsRef.current.delete(id);
      }
    }
  }, [tracks]);

  useEffect(() => {
    for (const track of tracks) {
      const el = elementsRef.current.get(track.id);
      if (!el) continue;
      el.volume = track.volume;
      el.muted = track.muted;
      if (isPlaying) void el.play().catch(() => {});
      else el.pause();
    }
  }, [isPlaying, tracks]);

  return (
    <>
      {tracks.map((track) => {
        const media = mediaMap[track.mediaId];
        if (!media) return null;
        return (
          <audio
            key={track.id}
            ref={(el) => {
              if (el) {
                elementsRef.current.set(track.id, el);
                el.volume = track.volume;
                el.muted = track.muted;
              }
            }}
            src={resolveMediaUrl(media)}
            loop
            autoPlay={isPlaying}
          />
        );
      })}
    </>
  );
}
