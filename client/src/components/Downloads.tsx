import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import type { Job, JobsResponse } from 'shared/types';

export function Downloads() {
  const [data, setData] = useState<JobsResponse>({ active: [], history: [] });
  const [expandedLogs, setExpandedLogs] = useState<Set<string>>(new Set());

  const refresh = useCallback(() => {
    api.jobs().then(setData).catch(() => {});
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 2000);
    return () => clearInterval(id);
  }, [refresh]);

  const toggleLogs = (id: string) => {
    setExpandedLogs(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allJobs = [...data.active, ...data.history];

  return (
    <div>
      <div className="disclaimer" style={{ marginBottom: 12 }}>
        ⚠ Download only content you own or have permission to download.
      </div>

      {allJobs.length === 0 && (
        <div className="empty-state">No downloads yet.</div>
      )}

      {allJobs.map(job => <JobCard key={job.id} job={job} expanded={expandedLogs.has(job.id)} onToggleLogs={() => toggleLogs(job.id)} />)}
    </div>
  );
}

function JobCard({ job, expanded, onToggleLogs }: { job: Job; expanded: boolean; onToggleLogs: () => void }) {
  const statusClass = `status-${job.status}`;

  return (
    <div className="job-card">
      <div className="job-title">{job.title ?? job.url}</div>
      {job.title && <div className="job-url">{job.url}</div>}

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span className={`job-status ${statusClass}`}>
          {job.status === 'running' && <span className="spinner" style={{ width: 10, height: 10, marginRight: 4, verticalAlign: 'middle' }} />}
          {job.status}
        </span>
        <span style={{ color: 'var(--text-dim)', fontSize: 11 }}>
          {new Date(job.createdAt).toLocaleTimeString()}
        </span>
        {job.status === 'success' && job.outputPath && (
          <>
            <span style={{ color: 'var(--success)', fontSize: 11, fontFamily: 'monospace' }}>
              {job.outputPath.split('/').pop()}
            </span>
            {job.fileSizeBytes && (
              <span style={{ color: 'var(--text-dim)', fontSize: 11 }}>
                {formatBytes(job.fileSizeBytes)}
              </span>
            )}
          </>
        )}
      </div>

      {job.error && (
        <div style={{ color: 'var(--danger)', fontSize: 11 }}>{job.error}</div>
      )}

      <button className="btn btn-sm btn-ghost" onClick={onToggleLogs} style={{ alignSelf: 'flex-start' }}>
        {expanded ? '▲ Hide logs' : '▼ Logs'}
      </button>

      {expanded && (
        <div className="logs-box">
          {job.logs.length === 0 ? 'No logs yet.' : job.logs.slice(-60).join('\n')}
        </div>
      )}
    </div>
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
