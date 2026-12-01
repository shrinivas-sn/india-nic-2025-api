import { useEffect, useState } from 'react';
import StatusBadge from '../components/StatusBadge';
import snapshot from '../generated/snapshot.json';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatDisplayDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value || '');
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export default function StatusPage({ apiStatus }) {
  const [liveMeta, setLiveMeta] = useState(snapshot.meta);
  const [healthError, setHealthError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/v1/meta', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((body) => {
        if (controller.signal.aborted) return;
        if (body?.success && body.data) {
          setLiveMeta(body.data);
          setHealthError('');
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setHealthError('Live /v1/meta probe fell back to build snapshot.');
        }
      });
    return () => controller.abort();
  }, []);

  const sources = liveMeta.sources || {};
  const counts = liveMeta.counts || {};

  return (
    <div className="container page-shell">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>Service Status &amp; Provenance</h1>
          <p className="lead">Live /health status, MoSPI source SHA-256 checksums, and dataset coverage.</p>
          <p style={{ fontSize: '0.88rem', opacity: 0.78, margin: '4px 0 0' }}>{`Last updated: ${formatDisplayDate(liveMeta.fetched_at)}`}</p>
        </div>
        <StatusBadge status={apiStatus} />
      </div>

      {healthError && <div className="error-box" role="alert">{healthError}</div>}

      <div className="stats-strip">
        <div className="stat-cell">
          <span className="stat-label">NIC-2025 Sections / Divisions</span>
          <span className="stat-val">{counts.nic2025?.sections} / {counts.nic2025?.divisions}</span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">NIC-2025 6-Digit Sub-Classes</span>
          <span className="stat-val">{counts.nic2025?.subclasses?.toLocaleString('en-IN')}</span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">NIC-2008 Total Codes</span>
          <span className="stat-val">{counts.nic2008?.total_codes?.toLocaleString('en-IN')}</span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">Crosswalk Mapped Classes</span>
          <span className="stat-val">{counts.crosswalk?.nic2025_classes_mapped} ↔ {counts.crosswalk?.nic2008_classes_mapped}</span>
        </div>
      </div>

      <section className="panel">
        <h2>Official Upstream Artifacts (MoSPI)</h2>
        <div className="ledger-table-wrap">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Artifact</th>
                <th>Bytes</th>
                <th>Last-Modified</th>
                <th>SHA-256 Digest</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(sources).map(([key, src]) => (
                <tr key={key}>
                  <td>
                    <a href={src.url} target="_blank" rel="noreferrer" className="mono small">
                      {key}
                    </a>
                  </td>
                  <td className="mono small">{src.bytes?.toLocaleString('en-IN')}</td>
                  <td className="small">{src.last_modified}</td>
                  <td className="mono small" style={{ wordBreak: 'break-all' }}>{src.sha256}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted" style={{ marginTop: 12 }}>
          Attribution: {liveMeta.attribution}. Fetched at <span className="mono">{liveMeta.fetched_at}</span>.
        </p>
      </section>
    </div>
  );
}
