import type { VideoResult } from 'shared/types';
import { WinampVisualizer } from './WinampVisualizer';

interface Props {
  video: VideoResult | null;
  audioRef: React.RefObject<HTMLAudioElement>;
  isPlaying: boolean;
  loading: boolean;
  error: string | null;
  mpvLaunched: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onSkip: (deltaSeconds: number) => void;
  onVolume: (v: number) => void;
  onLaunchMpv: (video: VideoResult) => void;
  onDownload: (video: VideoResult) => void;
}

export function Player({
  video,
  audioRef,
  isPlaying,
  loading,
  error,
  mpvLaunched,
  currentTime,
  duration,
  volume,
  onTogglePlay,
  onSeek,
  onSkip,
  onVolume,
  onLaunchMpv,
  onDownload,
}: Props) {
  if (!video) {
    return (
      <div className="deck-empty">
        <div className="deck-empty-circle">♫</div>
        <h3>Nothing playing yet</h3>
        <p>Pick a genre on Home or search for any song, album, or artist to start listening in audio-only mode.</p>
      </div>
    );
  }

  return (
    <div className="now-playing-deck">
      <div className="deck-header">
        <div className="deck-art">
          {video.thumbnail ? (
            <img src={video.thumbnail} alt="" />
          ) : (
            <span>♫</span>
          )}
        </div>
        <div className="deck-meta">
          <span className="deck-eyebrow">Audio Only Stream</span>
          <h2 className="deck-title">{video.title}</h2>
          <p className="deck-artist">{video.channel}</p>
          <div className="deck-actions">
            <button className="btn btn-ghost" onClick={() => onSkip(-15)} title="Rewind 15 seconds">
              ↺ −15s
            </button>
            <button className="btn btn-primary" onClick={onTogglePlay} disabled={loading}>
              {loading ? 'Loading…' : isPlaying ? '❚❚ Pause' : '▶ Play'}
            </button>
            <button className="btn btn-ghost" onClick={() => onSkip(15)} title="Forward 15 seconds">
              +15s ↻
            </button>
            <button className="btn btn-ghost" onClick={() => onLaunchMpv(video)} title="Open audio-only in mpv">
              ↗ Open in mpv
            </button>
            <button className="btn btn-ghost" onClick={() => onDownload(video)} title="Download audio">
              ↓ Save Audio
            </button>
          </div>
          {mpvLaunched && (
            <div className="deck-note">Audio launched in mpv (`--no-video`).</div>
          )}
          {error && <div className="deck-error">{error}</div>}
        </div>
      </div>

      {/* Classic Winamp spectrum display */}
      <div className="winamp-deck-frame">
        <div className="winamp-deck-topbar">
          <span>ONLY MUSIC · AUDIO SPECTRUM</span>
          <span>{loading ? 'BUFFERING' : isPlaying ? 'PLAYING · 192 KBPS MP3' : 'STANDBY'}</span>
        </div>
        <WinampVisualizer
          audioRef={audioRef}
          isPlaying={isPlaying}
          height={140}
          barCount={36}
        />
        <div className="winamp-deck-controls">
          <span className="time-label">{formatTime(currentTime)}</span>
          <input
            type="range"
            className="scrubber"
            min={0}
            max={duration > 0 ? duration : 100}
            step={1}
            value={Math.min(currentTime, duration > 0 ? duration : 100)}
            onChange={e => onSeek(Number(e.target.value))}
            disabled={duration <= 0}
            aria-label="Seek audio"
          />
          <span className="time-label">{duration > 0 ? formatTime(duration) : (video.duration || '--:--')}</span>
        </div>
        <div className="winamp-deck-volume">
          <span>VOL</span>
          <input
            type="range"
            className="vol-slider"
            min={0}
            max={1}
            step={0.02}
            value={volume}
            onChange={e => onVolume(Number(e.target.value))}
            aria-label="Volume"
          />
          <span>{Math.round(volume * 100)}%</span>
        </div>
      </div>
    </div>
  );
}

export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
