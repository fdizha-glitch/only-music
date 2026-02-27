import { useState } from 'react';
import type { VideoResult } from 'shared/types';

interface Props {
  results: VideoResult[];
  onPlay: (video: VideoResult) => void;
  onDownload: (video: VideoResult) => void;
}

export function ResultsList({ results, onPlay, onDownload }: Props) {
  const [downloadConfirm, setDownloadConfirm] = useState<string | null>(null);

  if (results.length === 0) return null;

  const handleDownloadClick = (video: VideoResult) => {
    setDownloadConfirm(video.id);
  };

  const handleDownloadConfirm = (video: VideoResult) => {
    setDownloadConfirm(null);
    onDownload(video);
  };

  return (
    <>
      {results.map(video => (
        <div key={video.id} className="result-card">
          {/* Thumbnail */}
          {video.thumbnail ? (
            <img
              src={video.thumbnail}
              alt=""
              className="result-thumb"
              loading="lazy"
              onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
          ) : (
            <div className="result-thumb-placeholder" aria-hidden>▶</div>
          )}

          {/* Info */}
          <div className="result-info">
            <div className="result-title" title={video.title}>{video.title}</div>
            <div className="result-meta">
              {video.channel && <span>{video.channel}</span>}
              {video.duration && <span> · {video.duration}</span>}
              {video.views && <span> · {video.views}</span>}
              {video.filesizeBytes && <span> · {formatBytes(video.filesizeBytes)}</span>}
            </div>

            {/* Download confirmation inline */}
            {downloadConfirm === video.id ? (
              <div style={{ background: 'var(--surface2)', borderRadius: 6, padding: '8px', marginTop: 4 }}>
                <div style={{ fontSize: 12, marginBottom: 6, color: 'var(--warn)' }}>
                  ⚠ Download only content you own or have explicit permission to download.
                  Confirm?
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => handleDownloadConfirm(video)}
                  >
                    I have rights — Download
                  </button>
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => setDownloadConfirm(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="result-actions">
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() => onPlay(video)}
                  title="Play in browser or mpv"
                >
                  ▶ Play
                </button>
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => window.open(video.url, '_blank', 'noopener')}
                  title="Open in browser"
                >
                  ↗ Open
                </button>
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => handleDownloadClick(video)}
                  title="Download (requires permission)"
                >
                  ↓ Download
                </button>
              </div>
            )}
          </div>
        </div>
      ))}
    </>
  );
}

function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx++;
  }
  const formatted = value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1);
  return `${formatted} ${units[idx]}`;
}
