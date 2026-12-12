import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CustomSelect from '../components/CustomSelect';
import snapshot from '../generated/snapshot.json';

const n25 = snapshot.meta.counts.nic2025;
const n08 = snapshot.meta.counts.nic2008;
const cwStats = snapshot.crosswalk_stats;

const LEVEL_OPTIONS = [
  { value: '6', label: '6 — Sub-Class (1,887)' },
  { value: '4', label: '4 — Class (463)' },
  { value: '3', label: '3 — Group (257)' },
  { value: '2', label: '2 — Division (86)' },
];

export default function HomePage() {
  const [mode, setMode] = useState('explore');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [section, setSection] = useState('');
  const [level, setLevel] = useState('6');
  const [rows, setRows] = useState(snapshot.featured_records);
  const [totalMatched, setTotalMatched] = useState(n25.subclasses);
  const [selectedCode, setSelectedCode] = useState(snapshot.featured_records[0]?.code || '011101');
  const [selectedDetail, setSelectedDetail] = useState(snapshot.featured_records[0] || null);
  const [detailError, setDetailError] = useState('');
  const [detailLoading, setDetailLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Crosswalk workbench state
  const [cwFrom, setCwFrom] = useState('nic2008');
  const [cwCode, setCwCode] = useState('2610');
  const [cwResult, setCwResult] = useState(snapshot.sample_crosswalks[0] || null);
  const [cwLoading, setCwLoading] = useState(false);
  const [cwError, setCwError] = useState('');

  const selectedCodeRef = useRef(selectedCode);
  selectedCodeRef.current = selectedCode;
  const cwAbortRef = useRef(null);

  useEffect(() => () => cwAbortRef.current?.abort(), []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setDebouncedQuery('');
      return undefined;
    }
    const timer = setTimeout(() => setDebouncedQuery(trimmed), 220);
    return () => clearTimeout(timer);
  }, [query]);

  const sectionOptions = useMemo(
    () => snapshot.sections.map((s) => ({ value: s.code, label: `${s.code} — ${s.description}` })),
    [],
  );

  useEffect(() => {
    if (!debouncedQuery && !section && level === '6') {
      setRows(snapshot.featured_records);
      setTotalMatched(n25.subclasses);
      setError('');
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    const params = new URLSearchParams({ limit: '25' });
    if (debouncedQuery) params.set('q', debouncedQuery);
    if (section) params.set('section', section);
    if (level) params.set('level', level);

    setLoading(true);
    setError('');
    fetch(`/v1/nic2025?${params.toString()}`, { signal: controller.signal })
      .then((res) => res.json().then((body) => ({ ok: res.ok, body })))
      .then(({ ok, body }) => {
        if (controller.signal.aborted) return;
        if (!ok || !body.success) {
          setError(body?.error?.message || 'Failed to query NIC-2025 codes.');
          setRows([]);
          setTotalMatched(0);
          return;
        }
        setRows(body.data);
        setTotalMatched(body.meta?.total_matched ?? body.data.length);
        if (body.data.length > 0 && !body.data.some((r) => r.code === selectedCodeRef.current)) {
          setSelectedCode(body.data[0].code);
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError('Network error while querying /v1/nic2025.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [debouncedQuery, section, level]);

  useEffect(() => {
    if (!selectedCode) return undefined;
    const preloaded = snapshot.featured_records.find((r) => r.code === selectedCode);
    if (preloaded) {
      setSelectedDetail(preloaded);
      setDetailError('');
      setDetailLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError('');
    fetch(`/v1/nic2025/${encodeURIComponent(selectedCode)}`, { signal: controller.signal })
      .then((res) => res.json().then((body) => ({ ok: res.ok, body })))
      .then(({ ok, body }) => {
        if (controller.signal.aborted) return;
        if (!ok || !body?.success || !body.data) {
          setSelectedDetail(null);
          setDetailError(body?.error?.message || `Failed to load details for NIC-2025 code ${selectedCode}.`);
          return;
        }
        setSelectedDetail(body.data);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setSelectedDetail(null);
          setDetailError(`Network error while loading NIC-2025 code ${selectedCode}.`);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [selectedCode]);

  function runCrosswalk(nextFrom = cwFrom, nextCode = cwCode) {
    const cleanCode = String(nextCode).trim();
    if (!cleanCode) {
      setCwError('Enter a 4/5-digit NIC-2008 or 4/6-digit NIC-2025 code.');
      return;
    }
    cwAbortRef.current?.abort();
    const controller = new AbortController();
    cwAbortRef.current = controller;
    setCwLoading(true);
    setCwError('');
    fetch(`/v1/crosswalk?from=${encodeURIComponent(nextFrom)}&code=${encodeURIComponent(cleanCode)}`, {
      signal: controller.signal,
    })
      .then((res) => res.json().then((body) => ({ ok: res.ok, body })))
      .then(({ ok, body }) => {
        if (controller.signal.aborted) return;
        if (!ok || !body.success) {
          setCwError(body?.error?.message || 'Crosswalk lookup failed.');
          setCwResult(null);
          return;
        }
        setCwResult(body.data);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setCwError('Network error while querying /v1/crosswalk.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setCwLoading(false);
      });
  }

  function resetFilters() {
    setQuery('');
    setDebouncedQuery('');
    setSection('');
    setLevel('6');
  }

  return (
    <div className="container page-shell">
      <div className="page-header">
        <h1>NIC Code 2025 API: search, list and NIC-2008 crosswalk</h1>
        <p className="lead">
          Keyless REST API serving MoSPI&apos;s National Industrial Classification 2025 (1,887 six-digit Sub-Classes aligned with UN ISIC Rev. 5), the complete NIC-2008 taxonomy, and the 4-digit concordance crosswalk.
        </p>
        <p>
          <Link to="/nic-code-finder">NIC code finder (NIC-2025, with NIC-2008 codes)</Link>
        </p>
      </div>

      <div className="stats-strip" aria-label="Dataset summary">
        <div className="stat-cell">
          <span className="stat-label">NIC-2025 6-Digit Sub-Classes</span>
          <span className="stat-val">{n25.subclasses.toLocaleString('en-IN')}</span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">NIC-2025 Total Codes</span>
          <span className="stat-val">{n25.total_codes.toLocaleString('en-IN')}</span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">NIC-2008 Total Codes</span>
          <span className="stat-val">{n08.total_codes.toLocaleString('en-IN')}</span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">4-Digit Crosswalk Classes</span>
          <span className="stat-val">{cwStats.total_nic2025_classes} ({cwStats.split_or_aggregated} split)</span>
        </div>
      </div>

      <section className="panel" aria-label="Interactive NIC Workbench">
        <div className="mode-tabs" role="tablist" aria-label="Workbench mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'explore'}
            className={mode === 'explore' ? 'mode-btn active' : 'mode-btn'}
            onClick={() => setMode('explore')}
          >
            Browse NIC-2025 Codes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'crosswalk'}
            className={mode === 'crosswalk' ? 'mode-btn active' : 'mode-btn'}
            onClick={() => setMode('crosswalk')}
          >
            NIC-2008 ↔ NIC-2025 Crosswalk
          </button>
        </div>

        {mode === 'explore' ? (
          <div>
            <div className="filter-bar">
              <div className="field">
                <label htmlFor="nic-search">Search code or economic activity</label>
                <input
                  id="nic-search"
                  className="input"
                  type="search"
                  placeholder="Try wheat, semiconductor, solar, fintech, 621101..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <CustomSelect
                id="nic-section"
                label="Section (A–V)"
                value={section}
                onChange={setSection}
                options={sectionOptions}
                allLabel="All 22 Sections"
              />
              <CustomSelect
                id="nic-level"
                label="Hierarchy level"
                value={level}
                onChange={setLevel}
                options={LEVEL_OPTIONS}
                allLabel="All Levels (2/3/4/6)"
              />
              <button type="button" className="btn secondary" onClick={resetFilters}>
                Reset
              </button>
            </div>

            <div className="chip-row" aria-label="Quick searches">
              {['wheat', 'solar', 'semiconductor', 'software', 'UPI', 'logistics'].map((term) => (
                <button
                  key={term}
                  type="button"
                  className="chip-btn"
                  onClick={() => {
                    setQuery(term);
                    setDebouncedQuery(term);
                  }}
                >
                  {term}
                </button>
              ))}
            </div>

            {error && <div className="error-box" role="alert">{error}</div>}

            <div className="workbench-grid">
              <div>
                <p className="muted small">
                  {loading
                    ? 'Querying /v1/nic2025...'
                    : `Showing ${rows.length} of ${totalMatched.toLocaleString('en-IN')} matching NIC-2025 entries`}
                </p>
                {rows.length === 0 && !loading ? (
                  <div className="empty-box">
                    <p><strong>No NIC-2025 codes matched those filters.</strong></p>
                    <p className="muted small">Clear your keyword or broaden Section/Level filters to browse all 2,693 codes.</p>
                    <button type="button" className="btn secondary" onClick={resetFilters}>
                      Reset filters
                    </button>
                  </div>
                ) : (
                  <div className="ledger-table-wrap">
                    <table className="ledger-table">
                      <thead>
                        <tr>
                          <th>Code</th>
                          <th>Level</th>
                          <th>Sec</th>
                          <th>Description</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((item) => (
                          <tr
                            key={item.code}
                            tabIndex={0}
                            aria-selected={item.code === selectedCode}
                            className={item.code === selectedCode ? 'ledger-row-btn selected' : 'ledger-row-btn'}
                            onClick={() => setSelectedCode(item.code)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedCode(item.code);
                              }
                            }}
                          >
                            <td>
                              <span className="code-pill">{item.code}</span>
                            </td>
                            <td>
                              <span className="level-tag">{item.level_name}</span>
                            </td>
                            <td className="mono">{item.section}</td>
                            <td>{item.description}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <aside className="detail-card" aria-label="Selected code inspector">
                {detailError ? (
                  <div className="error-box" role="alert">{detailError}</div>
                ) : detailLoading ? (
                  <p className="muted small">Loading details for {selectedCode}...</p>
                ) : selectedDetail ? (
                  <div>
                    <div className="section-card-head">
                      <span className="code-pill">{selectedDetail.code}</span>
                      <span className="level-tag">
                        Level {selectedDetail.level} · {selectedDetail.level_name}
                      </span>
                    </div>
                    <h3>{selectedDetail.description}</h3>
                    {selectedDetail.hierarchy && (
                      <div className="detail-section small">
                        <strong>Hierarchy</strong>
                        <p className="muted" style={{ marginTop: 4 }}>
                          Section {selectedDetail.hierarchy.section?.code}: {selectedDetail.hierarchy.section?.description}
                          {selectedDetail.hierarchy.division && ` -> Div ${selectedDetail.hierarchy.division.code}`}
                          {selectedDetail.hierarchy.group && ` -> Grp ${selectedDetail.hierarchy.group.code}`}
                          {selectedDetail.hierarchy.class && ` -> Class ${selectedDetail.hierarchy.class.code}`}
                        </p>
                      </div>
                    )}
                    {(selectedDetail.explanatory_note || selectedDetail.class_explanatory_note) && (
                      <div className="detail-section">
                        <strong className="small">MoSPI Class Explanatory Note</strong>
                        <pre className="note-pre">
                          {selectedDetail.explanatory_note || selectedDetail.class_explanatory_note}
                        </pre>
                      </div>
                    )}
                    {selectedDetail.crosswalk && (
                      <div className="detail-section">
                        <strong className="small">
                          NIC-2008 Crosswalk (<span className="mono">{selectedDetail.crosswalk.raw_mapping}</span>)
                        </strong>
                        <ul style={{ paddingLeft: 18, margin: '6px 0 0' }} className="small">
                          {selectedDetail.crosswalk.mappings.map((m) => (
                            <li key={m.nic2008_class} style={{ marginBottom: 4 }}>
                              <span className="mono">{m.nic2008_class}</span>{' '}
                              {m.is_partial && <span className="partial-tag">partial (p)</span>} — {m.description}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="muted">Select any NIC-2025 row to inspect its hierarchy, explanatory notes, and NIC-2008 mapping.</p>
                )}
              </aside>
            </div>
          </div>
        ) : (
          <div>
            <div className="filter-bar compact">
              <div className="field">
                <label htmlFor="cw-from">Source classification</label>
                <select id="cw-from" className="select" value={cwFrom} onChange={(e) => setCwFrom(e.target.value)}>
                  <option value="nic2008">NIC-2008 → NIC-2025</option>
                  <option value="nic2025">NIC-2025 → NIC-2008</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="cw-code">4-digit Class (or 5/6-digit Sub-Class)</label>
                <input
                  id="cw-code"
                  className="input mono"
                  value={cwCode}
                  onChange={(e) => setCwCode(e.target.value)}
                  placeholder="e.g. 2610, 6201, 4772, 011101"
                />
              </div>
              <button type="button" className="btn" onClick={() => runCrosswalk()}>
                Map Code
              </button>
            </div>

            <div className="chip-row" aria-label="Sample crosswalk queries">
              {[
                { from: 'nic2008', code: '2610', label: 'NIC-2008 2610 (electronics split)' },
                { from: 'nic2008', code: '6201', label: 'NIC-2008 6201 (software dev)' },
                { from: 'nic2008', code: '3510', label: 'NIC-2008 3510 (power split)' },
                { from: 'nic2025', code: '4772', label: 'NIC-2025 4772 (retail aggregation)' },
                { from: 'nic2025', code: '0330', label: 'NIC-2025 0330 (aquaculture)' },
                { from: 'nic2025', code: '011101', label: 'NIC-2025 011101 (6-digit wheat)' },
              ].map((ex) => (
                <button
                  key={`${ex.from}-${ex.code}`}
                  type="button"
                  className="chip-btn"
                  onClick={() => {
                    setCwFrom(ex.from);
                    setCwCode(ex.code);
                    runCrosswalk(ex.from, ex.code);
                  }}
                >
                  {ex.label}
                </button>
              ))}
            </div>

            {cwError && <div className="error-box" role="alert">{cwError}</div>}
            {cwLoading && <p className="muted small">Resolving concordance...</p>}

            {cwResult && !cwLoading && (
              <div className="detail-card">
                <div className="section-card-head">
                  <span className="code-pill">
                    {cwResult.from.toUpperCase()} {cwResult.queried_code} → {cwResult.to.toUpperCase()}
                  </span>
                  {cwResult.resolved_via_class && (
                    <span className="level-tag">Resolved via 4-digit Class {cwResult.resolved_via_class}</span>
                  )}
                </div>
                <p style={{ marginTop: 8 }}>
                  <strong>Source:</strong> {cwResult.source_record.description}
                </p>
                {cwResult.raw_mapping && (
                  <p className="small muted">
                    Official MoSPI Concordance Formula: <span className="mono">{cwResult.raw_mapping}</span>
                  </p>
                )}
                {cwResult.mappings.length === 0 ? (
                  <div className="empty-box" style={{ marginTop: 10 }}>
                    <p><strong>No 4-digit concordance mapping found for {cwResult.queried_code}.</strong></p>
                    <p className="muted small">
                      MoSPI Part III concordance covers active 4-digit Classes only; orphan legacy sub-classes have no direct 4-digit target.
                    </p>
                  </div>
                ) : (
                  <div className="ledger-table-wrap" style={{ marginTop: 10 }}>
                    <table className="ledger-table">
                      <thead>
                        <tr>
                          <th>Target Class</th>
                          <th>Match</th>
                          <th>Description &amp; Candidate Sub-Classes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cwResult.mappings.map((m) => {
                          const targetCode = m.nic2025_class || m.nic2008_class;
                          return (
                            <tr key={targetCode}>
                              <td>
                                <span className="code-pill">{targetCode}</span>
                              </td>
                              <td>
                                {m.is_partial ? <span className="partial-tag">partial (p)</span> : <span className="level-tag">full</span>}
                              </td>
                              <td>
                                <div>{m.description}</div>
                                {Array.isArray(m.subclasses) && m.subclasses.length > 0 && (
                                  <div className="small muted" style={{ marginTop: 4 }}>
                                    Sub-Classes:{' '}
                                    {m.subclasses.slice(0, 4).map((sc) => `${sc.code} ${sc.description}`).join(' · ')}
                                    {m.subclasses.length > 4 ? ` (+${m.subclasses.length - 4} more)` : ''}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      <section className="panel" aria-label="NIC-2025 Sections A through V">
        <h2>22 NIC-2025 Sections (A–V)</h2>
        <p className="muted small">
          Top-level industrial sectors from NIC_2025.xlsx covering {n25.divisions} Divisions and {n25.subclasses.toLocaleString('en-IN')} six-digit Sub-Classes.
        </p>
        <div className="section-grid">
          {snapshot.sections.map((sec) => (
            <div key={sec.code} className="section-card">
              <div className="section-card-head">
                <span className="code-pill">Section {sec.code}</span>
                <span className="mono small muted">{sec.counts.subclasses} sub-classes</span>
              </div>
              <div className="small">{sec.description}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
