import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CodeSnippet from '../components/CodeSnippet';
import finderData from '../generated/nic-code-finder.json';
import { useOrigin } from '../lib/site';

export default function NicFinderPage() {
  const origin = useOrigin();
  const [query, setQuery] = useState('software');
  const [results, setResults] = useState(null);
  const [crosswalk, setCrosswalk] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef(null);

  const snapshotDate = String(finderData.meta?.fetched_at || finderData.meta?.published_date || '').slice(0, 10);

  async function runSearch(searchTerm) {
    const q = searchTerm.trim();
    if (!q) {
      setError('Enter a business activity such as software development, retail, restaurant, or consultancy.');
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError('');
    setCrosswalk(null);
    try {
      const res = await fetch(`/v1/nic2025?q=${encodeURIComponent(q)}&limit=25`, { signal: ctrl.signal });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setResults(null);
        setError(json?.error?.message || `HTTP ${res.status}`);
        return;
      }
      setResults({ items: json.data || [], total: json.meta?.total_matched ?? (json.data || []).length, q });
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message || 'Search failed.');
    } finally {
      if (abortRef.current === ctrl) setLoading(false);
    }
  }

  async function lookupCrosswalk(classCode) {
    if (!classCode) return;
    try {
      const res = await fetch(`/v1/crosswalk?from=nic2025&code=${encodeURIComponent(classCode)}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setCrosswalk(json.data);
      } else {
        setError(json?.error?.message || `No NIC-2008 crosswalk found for ${classCode}`);
      }
    } catch (err) {
      setError(err.message || 'Crosswalk request failed.');
    }
  }

  return (
    <div className="container page-shell">
      <div className="page-header">
        <h1>NIC code finder (NIC-2025, with NIC-2008 codes)</h1>
        <p className="lead">
          Search {finderData.meta.counts.nic2025.total_codes.toLocaleString('en-IN')} NIC-2025 activities (
          {finderData.meta.counts.nic2025.subclasses.toLocaleString('en-IN')} six-digit Sub-Classes) and view the
          matching 4-digit NIC-2008 concordance. Source: {finderData.meta.attribution} (snapshot {snapshotDate}).
        </p>
      </div>

      <section className="panel">
        <form
          className="filter-bar"
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(query);
          }}
        >
          <div className="field">
            <label htmlFor="nic-finder-q">Search by business activity</label>
            <input
              id="nic-finder-q"
              type="search"
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. software development, retail, restaurant, consultancy"
            />
          </div>
          <button type="submit" className="btn primary" disabled={loading}>
            {loading ? 'Searching…' : 'Find NIC Code'}
          </button>
        </form>

        <div className="mode-tabs" style={{ marginTop: 10 }}>
          {finderData.example_groups.map((grp) => (
            <button
              key={grp.keyword}
              type="button"
              className="btn secondary"
              onClick={() => {
                setQuery(grp.keyword);
                runSearch(grp.keyword);
              }}
            >
              {grp.keyword} ({grp.total_matched})
            </button>
          ))}
        </div>

        {error && (
          <p role="alert" style={{ color: '#b91c1c', marginTop: 10 }}>
            {error}
          </p>
        )}

        {results && (
          <div style={{ marginTop: 16 }}>
            <p>
              Matched <strong>{results.total}</strong> NIC-2025 records for &ldquo;{results.q}&rdquo; (showing{' '}
              {results.items.length}):
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>NIC-2025 Code</th>
                    <th>Level</th>
                    <th>Description</th>
                    <th>NIC-2008 Match</th>
                  </tr>
                </thead>
                <tbody>
                  {results.items.map((item) => {
                    const cls = item.class_code || (item.code.length >= 4 ? item.code.slice(0, 4) : '');
                    return (
                      <tr key={item.code}>
                        <td>{item.code}</td>
                        <td>{item.level_name}</td>
                        <td>{item.description}</td>
                        <td>
                          {cls ? (
                            <button type="button" className="btn secondary" onClick={() => lookupCrosswalk(cls)}>
                              Class {cls} → NIC-2008
                            </button>
                          ) : (
                            'Division level'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {crosswalk && (
          <div className="panel" style={{ marginTop: 14 }}>
            <h3>
              NIC-2025 {crosswalk.source_code} ↔ NIC-2008 Concordance
            </h3>
            <ul>
              {(crosswalk.mappings || []).map((m) => (
                <li key={m.code}>
                  <strong>{m.code}</strong>: {m.description}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Common business activities (sample from NIC-2025)</h2>
        {finderData.example_groups.map((grp) => (
          <div key={grp.keyword} style={{ marginBottom: 18 }}>
            <h3>
              &ldquo;{grp.keyword}&rdquo; ({grp.total_matched} matches)
            </h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>NIC-2025 Code</th>
                    <th>Level</th>
                    <th>Activity Description</th>
                    <th>NIC-2008 (via 4-digit Class)</th>
                  </tr>
                </thead>
                <tbody>
                  {grp.items.map((item) => (
                    <tr key={`${grp.keyword}-${item.code}`}>
                      <td>{item.code}</td>
                      <td>{item.level_name}</td>
                      <td>{item.description}</td>
                      <td>{item.nic2008_matches.join('; ') || item.class_code}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </section>

      <section className="panel">
        <h2>Use this as an API</h2>
        <p>Search NIC-2025 codes or resolve NIC-2008 concordances over keyless JSON.</p>
        <CodeSnippet
          label="Example curl"
          code={`curl "${origin}/v1/nic2025?q=software"`}
        />
        <p>
          <Link to="/docs">Read /v1/nic2025 &amp; /v1/crosswalk documentation</Link>
        </p>
      </section>
    </div>
  );
}
