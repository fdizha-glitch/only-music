import { useState, useEffect, useCallback, useRef } from 'react';
import { api, loadSettings, loadRecents, addRecent } from './api';
import { DependencyCheck } from './components/DependencyCheck';
import { SearchBar } from './components/SearchBar';
import { ResultsList } from './components/ResultsList';
import { Player, formatTime } from './components/Player';
import { Downloads } from './components/Downloads';
import { Settings } from './components/Settings';
import { GenreGrid, type GenreItem } from './components/GenreGrid';
import { WinampVisualizer } from './components/WinampVisualizer';
import type { VideoResult, HealthResponse } from 'shared/types';

type View = 'home' | 'search' | 'recents' | 'downloads' | 'settings' | 'player';

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);

  const [view, setView] = useState<View>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeGenreLabel, setActiveGenreLabel] = useState<string | null>(null);
  const [results, setResults] = useState<VideoResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [recents, setRecents] = useState<VideoResult[]>(() => loadRecents());
  const [downloadCount, setDownloadCount] = useState(0);

  // Audio playback state (single persistent <audio> element)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTrack, setCurrentTrack] = useState<VideoResult | null>(null);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [baseStreamUrl, setBaseStreamUrl] = useState<string | null>(null);
  const [seekOffset, setSeekOffset] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playerLoading, setPlayerLoading] = useState(false);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [mpvLaunched, setMpvLaunched] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);

  useEffect(() => {
    api.health()
      .then(h => setHealth(h))
      .catch(() => setHealth({ status: 'degraded', dependencies: [], downloadDir: '' }))
      .finally(() => setHealthLoading(false));
  }, []);

  useEffect(() => {
    const tick = () => api.jobs().then(j => setDownloadCount(j.active.length)).catch(() => {});
    tick();
    const id = setInterval(tick, 3000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = false;
      audioRef.current.volume = volume;
    }
  }, [volume]);

  const handleSearch = useCallback(async (query: string, genreLabel?: string) => {
    const settings = loadSettings();
    setSearchQuery(query);
    setActiveGenreLabel(genreLabel ?? null);
    setSearchLoading(true);
    setSearchError(null);
    setView('search');
    try {
      const res = await api.search(query, settings.maxResults);
      setResults(res.results);
      if (res.results.length === 0) setSearchError('No audio tracks found for this search.');
    } catch (err) {
      setSearchError((err as Error).message);
    } finally {
      setSearchLoading(false);
    }
  }, []);

  const handleSelectGenre = useCallback((genre: GenreItem) => {
    void handleSearch(genre.query, genre.label);
  }, [handleSearch]);

  const handlePlay = useCallback(async (track: VideoResult) => {
    // Toggle pause/resume if clicking the currently loaded track
    if (currentTrack?.url === track.url && streamUrl && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play().catch(() => {});
      }
      return;
    }

    const settings = loadSettings();
    setCurrentTrack(track);
    setRecents(addRecent(track));
    setPlayerError(null);
    setMpvLaunched(false);
    setSeekOffset(0);
    setCurrentTime(0);
    setDuration(parseDurationString(track.duration));
    setPlayerLoading(true);

    if (settings.playerMode === 'mpv') {
      try {
        await api.play(track.url, 'mpv');
        setMpvLaunched(true);
        setIsPlaying(false);
        setView('player');
      } catch (err) {
        setPlayerError((err as Error).message);
      } finally {
        setPlayerLoading(false);
      }
      return;
    }

    try {
      const res = await api.play(track.url, 'browser');
      if (res.mode === 'mpv') {
        setMpvLaunched(true);
        setIsPlaying(false);
      } else if (res.streamUrl) {
        setBaseStreamUrl(res.streamUrl);
        setStreamUrl(res.streamUrl);
        setTimeout(() => {
          audioRef.current?.play().catch(() => {
            setPlayerError('Click Play to start audio playback.');
          });
        }, 50);
      } else {
        setPlayerError('No audio stream returned.');
      }
    } catch (err) {
      setPlayerError((err as Error).message);
    } finally {
      setPlayerLoading(false);
    }
  }, [currentTrack, isPlaying, streamUrl]);

  const handleLaunchMpv = useCallback(async (track: VideoResult) => {
    setCurrentTrack(track);
    setRecents(addRecent(track));
    setPlayerError(null);
    try {
      if (audioRef.current && isPlaying) audioRef.current.pause();
      await api.play(track.url, 'mpv');
      setMpvLaunched(true);
    } catch (err) {
      setPlayerError((err as Error).message);
    }
  }, [isPlaying]);

  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !streamUrl) {
      if (currentTrack) void handlePlay(currentTrack);
      return;
    }
    if (isPlaying) {
      audio.pause();
    } else {
      audio.play().catch(err => setPlayerError((err as Error).message));
    }
  }, [currentTrack, handlePlay, isPlaying, streamUrl]);

  const handleSeek = useCallback((targetTime: number) => {
    const audio = audioRef.current;
    if (!Number.isFinite(targetTime) || !currentTrack) return;
    const clamped = Math.max(0, duration > 0 ? Math.min(targetTime, duration) : targetTime);
    const localTarget = clamped - seekOffset;

    // If target falls inside the currently buffered range, seek instantly client-side
    if (audio && audio.seekable.length > 0 && localTarget >= 0) {
      const start = audio.seekable.start(0);
      const end = audio.seekable.end(audio.seekable.length - 1);
      if (localTarget >= start && localTarget <= end) {
        audio.currentTime = localTarget;
        setCurrentTime(clamped);
        return;
      }
    }

    // Otherwise restart the audio-only stream at the requested timestamp via ffmpeg -ss
    if (baseStreamUrl) {
      const sec = Math.floor(clamped);
      const sep = baseStreamUrl.includes('?') ? '&' : '?';
      const nextUrl = sec > 0 ? `${baseStreamUrl}${sep}start=${sec}` : baseStreamUrl;
      setSeekOffset(sec);
      setCurrentTime(sec);
      setPlayerError(null);
      setStreamUrl(nextUrl);
      setTimeout(() => {
        audioRef.current?.play().catch(() => {});
      }, 60);
    }
  }, [baseStreamUrl, currentTrack, duration, seekOffset]);

  const handleSkip = useCallback((deltaSeconds: number) => {
    handleSeek(currentTime + deltaSeconds);
  }, [currentTime, handleSeek]);

  const handleDownload = useCallback(async (track: VideoResult) => {
    try {
      await api.download({ url: track.url, title: track.title, format: 'audio', confirmRights: true });
      setView('downloads');
    } catch (err) {
      alert(`Audio download failed: ${(err as Error).message}`);
    }
  }, []);

  if (healthLoading) {
    return (
      <div className="dep-screen">
        <div className="spinner spinner-dark" style={{ width: 32, height: 32 }} />
        <span>Starting Only Music…</span>
      </div>
    );
  }

  if (health && health.status === 'degraded') {
    const missing = health.dependencies.filter(d => !d.installed && d.required);
    if (missing.length > 0) return <DependencyCheck health={health} />;
  }

  return (
    <div className="app-shell">
      {/* Persistent hidden HTML audio element (audio-only, zero video) */}
      <audio
        ref={audioRef}
        src={streamUrl ?? undefined}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={e => setCurrentTime(seekOffset + (e.currentTarget as HTMLAudioElement).currentTime)}
        onDurationChange={e => {
          const d = (e.currentTarget as HTMLAudioElement).duration;
          if (Number.isFinite(d) && d > 0) setDuration(Math.max(d + seekOffset, parseDurationString(currentTrack?.duration)));
        }}
        onError={() => {
          if (streamUrl) {
            setIsPlaying(false);
            setPlayerError('Stream interrupted or unsupported. Try again or open in mpv.');
          }
        }}
      />

      {/* Left Sidebar (TuneIn-inspired) */}
      <aside className="sidebar">
        <div className="brand-block">
          <button className="brand-logo" onClick={() => setView('home')} aria-label="Only Music home">
            <span className="brand-only">ONLY</span>
            <span className="brand-music">MUSIC</span>
          </button>
          <span className="brand-signature">FUNGAI INC.</span>
        </div>

        <button className="sidebar-cta" onClick={() => setView('player')}>
          {isPlaying ? 'NOW PLAYING' : 'OPEN PLAYER'}
        </button>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          <NavItem active={view === 'home'} onClick={() => setView('home')} label="HOME" icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z" />
            </svg>
          } />
          <NavItem active={view === 'search'} onClick={() => setView('search')} label="SEARCH" icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" />
            </svg>
          } />
          <NavItem active={view === 'player'} onClick={() => setView('player')} label="MUSIC" icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
          } />
          <NavItem active={view === 'recents'} onClick={() => setView('recents')} label="RECENTS" icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          } />
          <NavItem
            active={view === 'downloads'}
            onClick={() => setView('downloads')}
            label="DOWNLOADS"
            badge={downloadCount > 0 ? downloadCount : undefined}
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3v12" />
                <path d="M7 10l5 5 5-5" />
                <path d="M4 20h16" />
              </svg>
            }
          />
          <NavItem active={view === 'settings'} onClick={() => setView('settings')} label="SETTINGS" icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z" />
            </svg>
          } />
        </nav>
      </aside>

      {/* Main Content */}
      <div className="content-area">
        <header className="content-topbar">
          <SearchBar
            onSearch={q => void handleSearch(q)}
            loading={searchLoading}
            initialQuery={searchQuery}
          />
          <span className="audio-pill" title="Audio-only mode enabled">
            ♫ Audio Only
          </span>
        </header>

        <main className="content-scroll">
          {view === 'home' && (
            <>
              <GenreGrid onSelectGenre={handleSelectGenre} />
              {recents.length > 0 && (
                <section className="recent-preview">
                  <div className="section-heading-row">
                    <h2 className="section-heading">Recently Played</h2>
                    <button className="link-btn" onClick={() => setView('recents')}>See all</button>
                  </div>
                  <ResultsList
                    results={recents.slice(0, 4)}
                    currentUrl={currentTrack?.url}
                    isPlaying={isPlaying}
                    onPlay={handlePlay}
                    onLaunchMpv={handleLaunchMpv}
                    onDownload={handleDownload}
                  />
                </section>
              )}
            </>
          )}

          {view === 'search' && (
            <section>
              <div className="section-heading-row">
                <h2 className="section-heading">
                  {activeGenreLabel ? `${activeGenreLabel}` : searchQuery ? `Results for “${searchQuery}”` : 'Search Music'}
                </h2>
                {results.length > 0 && (
                  <span className="count-label">{results.length} audio tracks</span>
                )}
              </div>
              {searchLoading && (
                <div className="empty-state">
                  <span className="spinner spinner-dark" style={{ width: 22, height: 22 }} />
                  <span>Searching audio tracks…</span>
                </div>
              )}
              {!searchLoading && searchError && (
                <div className="empty-state error-text">{searchError}</div>
              )}
              {!searchLoading && !searchError && results.length === 0 && (
                <div className="empty-state">
                  Search above or pick a genre from Home to discover music.
                </div>
              )}
              {!searchLoading && (
                <ResultsList
                  results={results}
                  currentUrl={currentTrack?.url}
                  isPlaying={isPlaying}
                  onPlay={handlePlay}
                  onLaunchMpv={handleLaunchMpv}
                  onDownload={handleDownload}
                />
              )}
            </section>
          )}

          {view === 'player' && (
            <Player
              video={currentTrack}
              audioRef={audioRef}
              isPlaying={isPlaying}
              loading={playerLoading}
              error={playerError}
              mpvLaunched={mpvLaunched}
              currentTime={currentTime}
              duration={duration}
              volume={volume}
              onTogglePlay={handleTogglePlay}
              onSeek={handleSeek}
              onSkip={handleSkip}
              onVolume={setVolume}
              onLaunchMpv={handleLaunchMpv}
              onDownload={handleDownload}
            />
          )}

          {view === 'recents' && (
            <section>
              <h2 className="section-heading">Recently Played</h2>
              {recents.length === 0 ? (
                <div className="empty-state">Tracks you play will show up here.</div>
              ) : (
                <ResultsList
                  results={recents}
                  currentUrl={currentTrack?.url}
                  isPlaying={isPlaying}
                  onPlay={handlePlay}
                  onLaunchMpv={handleLaunchMpv}
                  onDownload={handleDownload}
                />
              )}
            </section>
          )}

          {view === 'downloads' && (
            <section>
              <h2 className="section-heading">Audio Downloads</h2>
              <Downloads />
            </section>
          )}

          {view === 'settings' && <Settings />}
        </main>

        {/* Persistent Bottom Now Playing Bar with compact Winamp Spectrum */}
        <footer className="now-playing-bar">
          <button className="bar-track" onClick={() => setView('player')} title="Open full player">
            <div className="bar-art">
              {currentTrack?.thumbnail ? (
                <img src={currentTrack.thumbnail} alt="" />
              ) : (
                <span>♫</span>
              )}
            </div>
            <div className="bar-meta">
              <div className="bar-title">
                {currentTrack ? currentTrack.title : 'Ready to play'}
              </div>
              <div className="bar-artist">
                {playerError
                  ? playerError
                  : playerLoading
                  ? 'Resolving audio stream…'
                  : mpvLaunched
                  ? 'Playing via mpv (--no-video)'
                  : currentTrack
                  ? currentTrack.channel
                  : 'Select a genre or search for music'}
              </div>
            </div>
          </button>

          <div className="bar-center">
            <div className="bar-controls">
              <button
                className="bar-skip-btn"
                onClick={() => handleSkip(-15)}
                disabled={!currentTrack}
                title="Rewind 15 seconds"
                aria-label="Rewind 15 seconds"
              >
                ↺ 15
              </button>
              <button
                className="bar-play-btn"
                onClick={handleTogglePlay}
                disabled={!currentTrack && !playerLoading}
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {playerLoading ? <span className="spinner" /> : isPlaying ? '❚❚' : '▶'}
              </button>
              <button
                className="bar-skip-btn"
                onClick={() => handleSkip(15)}
                disabled={!currentTrack}
                title="Forward 15 seconds"
                aria-label="Forward 15 seconds"
              >
                15 ↻
              </button>
              <span className="bar-time">{formatTime(currentTime)}</span>
              <input
                type="range"
                className="scrubber scrubber-light"
                min={0}
                max={duration > 0 ? duration : 100}
                step={1}
                value={Math.min(currentTime, duration > 0 ? duration : 100)}
                onChange={e => handleSeek(Number(e.target.value))}
                disabled={duration <= 0 || !currentTrack}
                aria-label="Seek"
              />
              <span className="bar-time">{duration > 0 ? formatTime(duration) : (currentTrack?.duration || '--:--')}</span>
            </div>
          </div>

          <button className="bar-viz-wrap" onClick={() => setView('player')} title="Expand Winamp visualizer">
            <WinampVisualizer audioRef={audioRef} isPlaying={isPlaying} height={38} barCount={20} compact />
          </button>

          <div className="bar-volume">
            <span aria-hidden>🔊</span>
            <input
              type="range"
              className="vol-slider"
              min={0}
              max={1}
              step={0.02}
              value={volume}
              onChange={e => setVolume(Number(e.target.value))}
              aria-label="Volume"
            />
          </div>
        </footer>
      </div>
    </div>
  );
}

function parseDurationString(str?: string): number {
  if (!str) return 0;
  const parts = str.split(':').map(Number);
  if (parts.some(n => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] ?? 0;
}

function NavItem({
  active,
  onClick,
  label,
  icon,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}) {
  return (
    <button className={`sidebar-nav-item${active ? ' active' : ''}`} onClick={onClick}>
      <span className="nav-icon">{icon}</span>
      <span className="nav-label">{label}</span>
      {badge !== undefined && <span className="nav-badge">{badge}</span>}
    </button>
  );
}
