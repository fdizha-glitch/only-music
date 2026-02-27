import { useState } from 'react';
import { loadSettings, saveSettings } from '../api';
import type { AppSettings } from 'shared/types';

export function Settings() {
  const [settings, setSettings] = useState<AppSettings>(loadSettings());
  const [saved, setSaved] = useState(false);

  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSettings(prev => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const handleSave = () => {
    saveSettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="settings-form">
      <div className="form-group">
        <label className="form-label" htmlFor="downloadDir">Download directory</label>
        <input
          id="downloadDir"
          className="form-input"
          type="text"
          value={settings.downloadDir}
          maxLength={300}
          onChange={e => update('downloadDir', e.target.value)}
          placeholder="~/Downloads/ytfzf-web"
        />
        <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>
          Where downloaded files are saved. Uses the server's configured path by default.
        </span>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="maxResults">Max search results</label>
        <input
          id="maxResults"
          className="form-input"
          type="number"
          min={1}
          max={50}
          value={settings.maxResults}
          onChange={e => update('maxResults', Math.min(50, Math.max(1, parseInt(e.target.value, 10) || 20)))}
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="playerMode">Player mode</label>
        <select
          id="playerMode"
          className="form-select"
          value={settings.playerMode}
          onChange={e => update('playerMode', e.target.value as AppSettings['playerMode'])}
        >
          <option value="browser">In-browser player (recommended)</option>
          <option value="auto">Auto (browser, fall back to mpv)</option>
          <option value="mpv">mpv (external window)</option>
        </select>
      </div>

      <div className="disclaimer">
        ⚠ ytfzf-web is a local tool. Download only content you own or have explicit
        permission to download. No DRM circumvention features are included.
      </div>

      <button className="btn btn-primary" onClick={handleSave}>
        {saved ? '✓ Saved' : 'Save settings'}
      </button>
    </div>
  );
}
