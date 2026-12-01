import CodeSnippet from '../components/CodeSnippet';
import { ATTRIBUTION_SHORT, POLICY_URL } from '../content/site';
import { useOrigin } from '../lib/site';

export default function DocsPage() {
  const origin = useOrigin();

  return (
    <div className="container page-shell">
      <div className="page-header">
        <h1>API Documentation</h1>
        <p className="lead">
          Keyless, CORS-enabled JSON endpoints under /v1. Rate limit: 100 requests per 15 minutes per IP address per server instance.
        </p>
      </div>

      <section className="panel">
        <h2>Base URL &amp; Response Envelope</h2>
        <p className="small muted">
          All endpoints return JSON with CORS enabled for all origins. Success responses wrap payload in data with source metadata; errors return HTTP 400, 404, or 429 with structured error codes.
        </p>
        <CodeSnippet
          label="Success envelope"
          code={`{
  "success": true,
  "data": { ... },
  "meta": {
    "count": 1,
    "attribution": "${ATTRIBUTION_SHORT}",
    "latest_fetched_at": "2026-11-30T13:52:22.539Z"
  }
}`}
        />
        <CodeSnippet
          label="Error envelope"
          code={`{
  "success": false,
  "error": {
    "code": "MISSING_PARAM",
    "message": "Both 'from' (nic2008|nic2025) and 'code' query parameters are required."
  }
}`}
        />
      </section>

      <section>
        <h2>Endpoints</h2>

        <div className="endpoint-card">
          <h3>GET /v1/nic2025</h3>
          <p className="small muted">
            Search and filter NIC-2025 entries across Divisions (2), Groups (3), Classes (4), and 6-digit Sub-Classes (6). Unknown section or division returns 404 with valid values.
          </p>
          <p className="small mono">Query params: q, section (A–V), division (01–99), level (2|3|4|6), limit (1–100), offset</p>
          <CodeSnippet label="cURL" code={`curl -s "${origin}/v1/nic2025?q=wheat&level=6&limit=5"`} />
        </div>

        <div className="endpoint-card">
          <h3>GET /v1/nic2025/:code</h3>
          <p className="small muted">
            Fetch a single NIC-2025 Section (A–V) or numeric code (2, 3, 4, or 6 digits) with parent hierarchy, child nodes, Class explanatory notes, and linked NIC-2008 crosswalk.
          </p>
          <CodeSnippet label="cURL" code={`curl -s "${origin}/v1/nic2025/011101"`} />
        </div>

        <div className="endpoint-card">
          <h3>GET /v1/nic2008</h3>
          <p className="small muted">Search and filter legacy NIC-2008 entries across 2, 3, 4, and 5-digit levels.</p>
          <p className="small mono">Query params: q, level (2|3|4|5), limit (1–100), offset</p>
          <CodeSnippet label="cURL" code={`curl -s "${origin}/v1/nic2008?q=wheat&level=5"`} />
        </div>

        <div className="endpoint-card">
          <h3>GET /v1/nic2008/:code</h3>
          <p className="small muted">Fetch a legacy NIC-2008 code with its hierarchy, children, and forward NIC-2025 crosswalk.</p>
          <CodeSnippet label="cURL" code={`curl -s "${origin}/v1/nic2008/2610"`} />
        </div>

        <div className="endpoint-card">
          <h3>GET /v1/crosswalk</h3>
          <p className="small muted">
            Bidirectional 4-digit concordance between NIC-2025 and NIC-2008. Passing a 5-digit NIC-2008 or 6-digit NIC-2025 Sub-Class resolves via its 4-digit Class prefix and reports resolved_via_class.
          </p>
          <p className="small mono">Required params: from (nic2008|nic2025), code (4, 5, or 6 digits)</p>
          <CodeSnippet label="JavaScript (fetch)" code={`const res = await fetch("${origin}/v1/crosswalk?from=nic2008&code=2610");\nconst json = await res.json();`} />
        </div>

        <div className="endpoint-card">
          <h3>GET /v1/sections</h3>
          <p className="small muted">List all 22 NIC-2025 Sections (A–V) with their 86 Divisions and code counts.</p>
          <CodeSnippet label="cURL" code={`curl -s "${origin}/v1/sections"`} />
        </div>

        <div className="endpoint-card">
          <h3>GET /v1/meta &amp; GET /health</h3>
          <p className="small muted">
            Return service health, endpoint inventory, source URLs, SHA-256 checksums, and MoSPI GSDD 2026 Category A attribution.
          </p>
          <CodeSnippet label="cURL" code={`curl -s "${origin}/v1/meta"`} />
        </div>
      </section>

      <section className="panel">
        <h2>Attribution &amp; Scope Boundaries</h2>
        <p className="small">
          Data is sourced from {ATTRIBUTION_SHORT} under{' '}
          <a href={POLICY_URL} target="_blank" rel="noreferrer">
            MoSPI Copyright Policy
          </a>
          . The JSON schema and bidirectional index are adapted for API delivery and do not imply endorsement by MoSPI or the Government of India.
        </p>
        <p className="small muted">
          Not provided: direct 6-digit to 5-digit Sub-Class concordance (official concordance is 4-digit Class level), CIN/GSTIN/Udyam entity filings, or non-Indian UN ISIC Rev. 5 tables.
        </p>
      </section>
      <section className="panel">
        <h2>Machine-Readable Specifications</h2>
        <p>
          Download the <a href="/openapi.json">OpenAPI 3.1 specification</a> (<code>/openapi.json</code>) or the{' '}
          <a href="/llms.txt">LLMs index</a> (<code>/llms.txt</code>).
        </p>
      </section>
    </div>
  );
}
