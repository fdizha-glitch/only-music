import type { HealthResponse } from 'shared/types';

interface Props {
  health: HealthResponse;
}

export function DependencyCheck({ health }: Props) {
  return (
    <div className="dep-screen">
      <div className="dep-card">
        <h2>Missing dependencies</h2>
        <p style={{ color: 'var(--text-dim)', marginBottom: 16, fontSize: 13 }}>
          The following tools are required. Install them and refresh the page.
        </p>
        {health.dependencies.map(dep => (
          <div key={dep.name} className="dep-row">
            <span className={`dep-dot ${dep.installed ? 'ok' : 'missing'}`} />
            <span style={{ fontWeight: 600, minWidth: 80 }}>{dep.name}</span>
            {dep.installed ? (
              <span style={{ color: 'var(--success)', fontSize: 12 }}>v{dep.version}</span>
            ) : (
              <span className="dep-install">{dep.installCommand}</span>
            )}
            {!dep.required && !dep.installed && (
              <span style={{ color: 'var(--text-dim)', fontSize: 11 }}>(optional)</span>
            )}
          </div>
        ))}
      </div>
      <button className="btn btn-primary" onClick={() => window.location.reload()}>
        Retry
      </button>
    </div>
  );
}
