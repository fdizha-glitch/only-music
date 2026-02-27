import { useState, useEffect, useCallback } from 'react';
import { api, loadSettings } from './api';
import { DependencyCheck } from './components/DependencyCheck';
import { SearchBar } from './components/SearchBar';
import { ResultsList } from './components/ResultsList';
import { Player } from './components/Player';
import { Downloads } from './components/Downloads';
import { Settings } from './components/Settings';
import type { VideoResult, HealthResponse } from 'shared/types';

type RightTab = 'player' | 'downloads' | 'settings';

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);

  const [results, setResults] = useState<VideoResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [currentVideo, setCurrentVideo] = useState<VideoResult | null>(null);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [mpvLaunched, setMpvLaunched] = useState(false);
  const [playerLoading, setPlayerLoading] = useState(false);

  const [rightTab, setRightTab] = useState<RightTab>('player');
  const [downloadCount, setDownloadCount] = useState(0);

  const settings = loadSettings();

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

  const handleSearch = useCallback(async (query: string) => {
    setSearchLoading(true);
    setSearchError(null);
    try {
      const res = await api.search(query, settings.maxResults);
      setResults(res.results);
      if (res.results.length === 0) setSearchError('No results found.');
    } catch (err) {
      setSearchError((err as Error).message);
    } finally {
      setSearchLoading(false);
    }
  }, [settings.maxResults]);

  const handlePlay = useCallback(async (video: VideoResult) => {
    setCurrentVideo(video);
    setStreamUrl(null);
    setEmbedUrl(null);
    setMpvLaunched(false);
    setRightTab('player');
    setPlayerLoading(true);
    try {
      const res = await api.play(video.url, settings.playerMode);
      if (res.mode === 'mpv') {
        setMpvLaunched(true);
      } else {
        if (res.embedUrl) setEmbedUrl(res.embedUrl);
        else if (res.streamUrl) setStreamUrl(res.streamUrl);
      }
    } catch (err) {
      console.error('Play error:', err);
    } finally {
      setPlayerLoading(false);
    }
  }, [settings.playerMode]);

  const handleDownload = useCallback(async (video: VideoResult) => {
    try {
      await api.download({ url: video.url, title: video.title, confirmRights: true });
      setRightTab('downloads');
    } catch (err) {
      alert(`Download failed: ${(err as Error).message}`);
    }
  }, []);

  if (healthLoading) {
    return (
      <div className="dep-screen">
        <div className="spinner" style={{ width: 32, height: 32 }} />
        <span>Checking dependencies…</span>
      </div>
    );
  }

  if (health && health.status === 'degraded') {
    const missing = health.dependencies.filter(d => !d.installed && d.required);
    if (missing.length > 0) return <DependencyCheck health={health} />;
  }

  return (
    <div className="app">
      <header className="topbar">
        <span className="topbar-logo">▶ ytfzf-web</span>
        <SearchBar onSearch={handleSearch} loading={searchLoading} />
        <nav style={{ display: 'flex', gap: 4, marginLeft: 8 }}>
          <button className={`nav-btn${rightTab === 'player' ? ' active' : ''}`} onClick={() => setRightTab('player')}>▶ Player</button>
          <button className={`nav-btn${rightTab === 'downloads' ? ' active' : ''}`} onClick={() => setRightTab('downloads')}>
            ↓ Downloads{downloadCount > 0 && <span className="badge badge-new">{downloadCount}</span>}
          </button>
          <button className={`nav-btn${rightTab === 'settings' ? ' active' : ''}`} onClick={() => setRightTab('settings')}>⚙ Settings</button>
        </nav>
      </header>

      <div className="main-area">
        <section className="results-panel">
          {searchError && <div className="empty-state" style={{ color: 'var(--danger)' }}>{searchError}</div>}
          {!searchLoading && !searchError && results.length === 0 && (
            <div className="empty-state">Search for videos above to get started.</div>
          )}
          <ResultsList results={results} onPlay={handlePlay} onDownload={handleDownload} />
        </section>

        <aside className="right-panel">
          <div className="panel-tabs">
            <button className={`panel-tab${rightTab === 'player' ? ' active' : ''}`} onClick={() => setRightTab('player')}>Player</button>
            <button className={`panel-tab${rightTab === 'downloads' ? ' active' : ''}`} onClick={() => setRightTab('downloads')}>
              Downloads{downloadCount > 0 ? ` (${downloadCount})` : ''}
            </button>
            <button className={`panel-tab${rightTab === 'settings' ? ' active' : ''}`} onClick={() => setRightTab('settings')}>Settings</button>
          </div>
          <div className="panel-body">
            {rightTab === 'player' && (
              <Player video={currentVideo} streamUrl={streamUrl} embedUrl={embedUrl} mpvLaunched={mpvLaunched} loading={playerLoading} />
            )}
            {rightTab === 'downloads' && <Downloads />}
            {rightTab === 'settings' && <Settings />}
          </div>
        </aside>
      </div>
    </div>
  );
}
