import type { VideoResult } from 'shared/types';

interface Props {
  video: VideoResult | null;
  streamUrl: string | null;
  embedUrl: string | null;
  mpvLaunched: boolean;
  loading: boolean;
}

export function Player({ video, streamUrl, embedUrl, mpvLaunched, loading }: Props) {
  if (!video) {
    return (
      <div className="player-empty">
        <span style={{ fontSize: 36 }}>▶</span>
        <span>Select a video to play</span>
      </div>
    );
  }

  return (
    <div className="player-container">
      {loading ? (
        <div className="player-empty">
          <div className="spinner" style={{ width: 28, height: 28 }} />
          <span>Launching…</span>
        </div>
      ) : mpvLaunched ? (
        /* mpv mode — show a confirmation card */
        <div style={{
          background: 'var(--surface2)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius)',
          padding: '20px 16px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          textAlign: 'center',
        }}>
          <span style={{ fontSize: 40 }}>📺</span>
          <span style={{ fontWeight: 700, color: 'var(--success)' }}>Now playing in mpv</span>
          <span style={{ fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.5 }}>
            mpv has opened in a new window.<br />
            Use mpv controls for playback.
          </span>
        </div>
      ) : embedUrl ? (
        /* YouTube iframe embed */
        <div className="player-wrapper">
          <iframe
            src={embedUrl}
            title={video.title}
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin"
            style={{ border: 'none', width: '100%', height: '100%' }}
          />
        </div>
      ) : streamUrl ? (
        /* Proxied stream via /api/stream */
        <div className="player-wrapper">
          <video
            key={streamUrl}
            src={streamUrl}
            controls
            autoPlay
            style={{ width: '100%', height: '100%', background: '#000' }}
          >
            Your browser does not support HTML5 video.
          </video>
        </div>
      ) : (
        <div className="player-empty">
          <span style={{ fontSize: 28 }}>⚠</span>
          <span style={{ textAlign: 'center', color: 'var(--danger)' }}>
            Playback failed. Check that mpv is installed.
          </span>
        </div>
      )}

      <div className="player-title" style={{ marginTop: 8 }}>{video.title}</div>
      <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>
        {video.channel && <span>{video.channel}</span>}
        {video.duration && <span> · {video.duration}</span>}
      </div>
      <a href={video.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12 }}>
        Open source page ↗
      </a>
    </div>
  );
}
