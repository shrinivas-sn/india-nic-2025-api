import { useEffect, useRef, useState } from 'react';
import CustomSelect from '../components/CustomSelect';
import JsonViewer from '../components/JsonViewer';
import CodeSnippet from '../components/CodeSnippet';
import { useOrigin } from '../lib/site';

const ENDPOINT_OPTIONS = [
  { value: 'nic2025-search', label: 'GET /v1/nic2025 — Search NIC-2025 codes' },
  { value: 'nic2025-code', label: 'GET /v1/nic2025/:code — Lookup NIC-2025 code' },
  { value: 'nic2008-code', label: 'GET /v1/nic2008/:code — Lookup NIC-2008 code' },
  { value: 'crosswalk', label: 'GET /v1/crosswalk — Bidirectional concordance' },
  { value: 'sections', label: 'GET /v1/sections — List all 22 Sections & 86 Divisions' },
  { value: 'meta', label: 'GET /v1/meta — Provenance & checksums' },
];

export default function PlaygroundPage() {
  const origin = useOrigin();
  const [endpoint, setEndpoint] = useState('crosswalk');
  const [q, setQ] = useState('wheat');
  const [level, setLevel] = useState('6');
  const [section, setSection] = useState('');
  const [code25, setCode25] = useState('011101');
  const [code08, setCode08] = useState('2610');
  const [cwFrom, setCwFrom] = useState('nic2008');
  const [cwCode, setCwCode] = useState('2610');
  const [response, setResponse] = useState(null);
  const [statusLine, setStatusLine] = useState('');
  const [loading, setLoading] = useState(false);
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  function buildPath() {
    if (endpoint === 'nic2025-search') {
      const p = new URLSearchParams({ limit: '10' });
      if (q.trim()) p.set('q', q.trim());
      if (level) p.set('level', level);
      if (section.trim()) p.set('section', section.trim().toUpperCase());
      return `/v1/nic2025?${p.toString()}`;
    }
    if (endpoint === 'nic2025-code') return `/v1/nic2025/${encodeURIComponent(code25.trim() || '011101')}`;
    if (endpoint === 'nic2008-code') return `/v1/nic2008/${encodeURIComponent(code08.trim() || '2610')}`;
    if (endpoint === 'crosswalk') {
      return `/v1/crosswalk?from=${encodeURIComponent(cwFrom)}&code=${encodeURIComponent(cwCode.trim() || '2610')}`;
    }
    if (endpoint === 'sections') return '/v1/sections';
    return '/v1/meta';
  }

  const reqPath = buildPath();
  const fullUrl = `${origin}${reqPath}`;

  async function runRequest() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const res = await fetch(reqPath, { signal: controller.signal });
      const data = await res.json();
      if (controller.signal.aborted) return;
      setStatusLine(`HTTP ${res.status}`);
      setResponse(data);
    } catch (err) {
      if (err.name !== 'AbortError') {
        setStatusLine('Request failed');
        setResponse({ success: false, error: { code: 'NETWORK_ERROR', message: err.message } });
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return (
    <div className="container page-shell">
      <div className="page-header">
        <h1>Interactive API Playground</h1>
        <p className="lead">
          Build and execute live requests against /v1 endpoints with zero API keys required.
        </p>
      </div>

      <div className="panel">
        <div className="filter-bar">
          <CustomSelect
            id="pg-endpoint"
            label="Endpoint"
            value={endpoint}
            onChange={setEndpoint}
            options={ENDPOINT_OPTIONS}
            allowEmpty={false}
          />

          {endpoint === 'nic2025-search' && (
            <>
              <div className="field">
                <label htmlFor="pg-q">Query (q)</label>
                <input id="pg-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="pg-level">Level (2, 3, 4, 6) / Section (A–V)</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input id="pg-level" className="input mono" value={level} onChange={(e) => setLevel(e.target.value)} placeholder="6" />
                  <input
                    id="pg-section"
                    aria-label="Section filter (A–V)"
                    className="input mono"
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    placeholder="A"
                  />
                </div>
              </div>
            </>
          )}

          {endpoint === 'nic2025-code' && (
            <div className="field">
              <label htmlFor="pg-c25">NIC-2025 code (A–V or 2/3/4/6-digit)</label>
              <input id="pg-c25" className="input mono" value={code25} onChange={(e) => setCode25(e.target.value)} />
            </div>
          )}

          {endpoint === 'nic2008-code' && (
            <div className="field">
              <label htmlFor="pg-c08">NIC-2008 code (2/3/4/5-digit)</label>
              <input id="pg-c08" className="input mono" value={code08} onChange={(e) => setCode08(e.target.value)} />
            </div>
          )}

          {endpoint === 'crosswalk' && (
            <>
              <div className="field">
                <label htmlFor="pg-from">Source (from)</label>
                <select id="pg-from" className="select" value={cwFrom} onChange={(e) => setCwFrom(e.target.value)}>
                  <option value="nic2008">nic2008</option>
                  <option value="nic2025">nic2025</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="pg-cwcode">Code</label>
                <input id="pg-cwcode" className="input mono" value={cwCode} onChange={(e) => setCwCode(e.target.value)} />
              </div>
            </>
          )}

          <button type="button" className="btn" onClick={runRequest} disabled={loading}>
            {loading ? 'Sending...' : 'Send Request'}
          </button>
        </div>

        <CodeSnippet label="Request URL (cURL)" code={`curl -s "${fullUrl}"`} />

        {response && (
          <div style={{ marginTop: 14 }}>
            <p className="mono small muted">{statusLine}</p>
            <JsonViewer data={response} />
          </div>
        )}
      </div>
    </div>
  );
}
