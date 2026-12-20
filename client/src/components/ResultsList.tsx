import { useState } from 'react';
import type { VideoResult } from 'shared/types';

interface Props {
  results: VideoResult[];
  currentUrl?: string;
  isPlaying?: boolean;
  onPlay: (video: VideoResult) => void;
  onLaunchMpv: (video: VideoResult) => void;
  onDownload: (video: VideoResult) => void;
}

export function ResultsList({
  results,
  currentUrl,
  isPlaying,
  onPlay,
  onLaunchMpv,
  onDownload,
}: Props) {
  const [downloadConfirm, setDownloadConfirm] = useState<string | null>(null);

  if (results.length === 0) return null;

  const handleDownloadConfirm = (video: VideoResult) => {
    setDownloadConfirm(null);
    onDownload(video);
  };

  return (
    <div className="track-list">
      {results.map((track, idx) => {
        const active = currentUrl === track.url;
        return (
          <div key={track.id} className={`track-row${active ? ' active' : ''}`}>
            <button
              className="track-play-btn"
              onClick={() => onPlay(track)}
              title={active && isPlaying ? 'Pause' : 'Play audio'}
              aria-label={`Play ${track.title}`}
            >
              {active && isPlaying ? (
                <span className="mini-eq" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
              ) : (
                <span className="track-num">{idx + 1}</span>
              )}
              <span className="track-play-glyph" aria-hidden>▶</span>
            </button>

            <div className="track-art">
              {track.thumbnail ? (
                <img
                  src={track.thumbnail}
                  alt=""
                  loading="lazy"
                  onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              ) : (
                <span>♫</span>
              )}
            </div>

            <div className="track-info">
              <button className="track-title" onClick={() => onPlay(track)} title={track.title}>
                {track.title}
              </button>
              <div className="track-meta">
                <span>{track.channel}</span>
                {track.views && <span> · {track.views}</span>}
              </div>

              {downloadConfirm === track.id && (
                <div className="confirm-bar">
                  <span>Download only audio you own or have permission to save.</span>
                  <div className="confirm-bar-actions">
                    <button className="btn btn-sm btn-primary" onClick={() => handleDownloadConfirm(track)}>
                      Confirm &amp; Download Audio
                    </button>
                    <button className="btn btn-sm btn-ghost" onClick={() => setDownloadConfirm(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>

            {track.duration && <span className="track-duration">{track.duration}</span>}

            <div className="track-actions">
              <button
                className="btn btn-sm btn-primary"
                onClick={() => onPlay(track)}
                title="Play audio in app"
              >
                {active && isPlaying ? 'Playing' : 'Play'}
              </button>
              <button
                className="btn btn-sm btn-ghost"
                onClick={() => onLaunchMpv(track)}
                title="Play audio-only in mpv"
              >
                mpv
              </button>
              <button
                className="btn btn-sm btn-ghost"
                onClick={() => setDownloadConfirm(track.id)}
                title="Download audio only"
              >
                ↓ Audio
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
