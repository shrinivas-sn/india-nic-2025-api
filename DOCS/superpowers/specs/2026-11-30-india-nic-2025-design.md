# Design Spec: India NIC-2025 Industry Classification & Crosswalk API

Date: 2026-11-30
Status: Approved (autonomous pipeline per `api-idea-scout` §4)
Research basis: `DOCS/RESEARCH.md`

## 1. Problem & Goal

Provide a free, keyless, CORS-enabled REST API and interactive developer portal for India's **National Industrial Classification 2025 (NIC-2025)** (aligned with UN ISIC Rev. 5, published by MoSPI on `2025-11-18`), the legacy **NIC-2008** taxonomy, and MoSPI's official **NIC-2025 ↔ NIC-2008 4-digit concordance crosswalk**. Indian MSME Udyam registrations, MCA incorporations, GST/startup onboarding, and B2B KYB workflows require official NIC activity codes (5-digit in NIC-2008, now **6-digit Sub-Classes** in NIC-2025), yet MoSPI only publishes static Excel workbooks and a 322-page PDF (`CODEFINDER2025` is a Flourish embed, `worldoftaxonomy.ai` lacks NIC-2025, and `olaw.in` / `instafinancials.com` require paid/registered API keys).

## 2. Data Model & Ingestion Architecture

- **Authoritative MoSPI sources (`https://www.mospi.gov.in/`):**
  1. `NIC_2025.xlsx` (`3,150` rows, sheet `All`): `22` Sections (`A–V`), `86` Divisions (2-digit), `257` Groups (3-digit), `463` Classes (4-digit), `1,887` Sub-Classes (6-digit), and `434` explanatory `includes`/`excludes` note blocks.
  2. `NIC_2008.xlsx` (`2,050` rows, sheet `NIC 2008`): `88` Divisions (2-digit), `238` Groups (3-digit), `419` Classes (4-digit), and `1,304` Sub-Classes (5-digit), totaling `2,049` codes.
  3. `NIC_2025_Final.pdf` Part III (book pp. 232–238, PDF pp. 257–263): `463` 4-digit NIC-2025 ↔ NIC-2008 concordance rows including `(p)` partial-split markers and `+` multi-class aggregations.
- **Ingestion pipeline (`ingest/`):**
  - Downloads or reads `--raw-dir` files (`NIC_2025.xlsx`, `NIC_2008.xlsx`, `NIC_2025_Final.pdf`), records `Last-Modified`, `ETag`, byte sizes, and SHA-256 digests.
  - Parses both `.xlsx` OOXML workbooks directly using Node's built-in `node:zlib` (`inflateRawSync`) + XML parser (zero external binary/runtime dependencies).
  - Extracts Part III concordance via `pdftotext -table -f 257 -l 263` using column-major page splitting (left table top-to-bottom then right table top-to-bottom, skipping preamble headers before each column's `Code` sub-header) so multi-line wraps like `4772` → `4799(p)` attach losslessly to their parent row.
  - Validates `463/463` concordance coverage against `NIC_2025.xlsx` Classes, verifies every referenced NIC-2008 4-digit code exists in `NIC_2008.xlsx`, builds forward (`nic2025 -> nic2008`) and reverse (`nic2008 -> nic2025`) crosswalk maps, and writes normalized JSON files under `data/nic/`.
- **Storage justification:** Committed JSON (`data/nic/nic2025.json`, `data/nic/nic2008.json`, `data/nic/crosswalk.json`, `data/nic/sections.json`, `data/nic/meta.json`) loads into `Map` indexes in `<15 ms`, requires zero external DB or native SQLite compilation, and deploys deterministically on Vercel Serverless (`bom1`). Classification standards update roughly once every 15–17 years with rare corrigenda; a quarterly GitHub Actions check monitors upstream headers.

## 3. HTTP API Contract (`/v1`)

All responses follow `CONVENTIONS.md`:
- Success: `{ "success": true, "data": ..., "meta": { ..., "attribution": "...", "disclaimer": "...", "latest_fetched_at": "..." } }`
- Error: `{ "success": false, "error": { "code": "...", "message": "..." } }`
- Rate limit: `express-rate-limit`, `100` requests / `15` minutes / IP per server instance (`RATE_LIMITED` 429). `app.set('trust proxy', 1)`, `cors({ origin: '*' })`, `app.disable('x-powered-by')`.
- Routes:
  - `GET /`, `GET /health` → API info, coverage counts, endpoints list, GSDD 2026 Cat A attribution, status `operational`.
  - `GET /v1/nic2025` → Search/filter NIC-2025 (`q`, `section`, `division`, `level=2|3|4|6`, `limit` default `50` max `100`, `offset`). Unknown `section` or `division` returns `404` listing valid values; invalid `level`/`limit`/`offset` or array params return `400 INVALID_PARAM`.
  - `GET /v1/nic2025/:code` → Full NIC-2025 entry (`A–V` section or `2/3/4/6`-digit code) with `hierarchy` ancestors, `children`, `explanatory_note` (own 4-digit note or parent class note for 6-digit Sub-Classes), and `crosswalk` links to NIC-2008.
  - `GET /v1/nic2008` → Search/filter legacy NIC-2008 (`q`, `level=2|3|4|5`, `limit`, `offset`).
  - `GET /v1/nic2008/:code` → Legacy NIC-2008 entry (`2/3/4/5`-digit) with hierarchy, children, and forward-mapped `crosswalk` links to NIC-2025 (4-digit classes + 6-digit sub-classes).
  - `GET /v1/crosswalk` → Bidirectional concordance (`?from=nic2008|nic2025&code=...`). Missing `from` or `code` returns `400 MISSING_PARAM`; unknown `from` returns `404` listing valid values; accepts 4/5/6-digit codes (resolving 5/6-digit codes via their 4-digit Class prefix and marking `resolved_via_class`).
  - `GET /v1/sections` → All 22 Sections (`A–V`) with their 86 Divisions and code counts.
  - `GET /v1/meta` → Provenance (3 official MoSPI URLs, SHA-256 digests, `Last-Modified` timestamps, record counts, GSDD 2026 Category A attribution and adaptation notice).

## 4. Portal, Visual Identity & SEO Architecture

- **Visual Identity (Industrial Registry Blueprint & Crosswalk Ledger):**
  - Cool technical drafting canvas (`#F3F5F8`), crisp card surface (`#FFFFFF`), recessed table header (`#EAEFF5`), Prussian blueprint ink (`#0F1B2D`), steel slate muted text (`#475569`), deep industrial teal-cyan accent (`#0E5A6F`), calibration amber (`#B45309`) for partial `(p)` split tags, drafting hairline border (`#CBD5E1`). Light-mode only (`color-scheme: light`).
  - Typography: `Space Grotesk` (headings), `IBM Plex Sans` (body), `IBM Plex Mono` (NIC codes, crosswalk formulas, JSON).
- **Pages (`react-router-dom@^6.28.0`):**
  - `/` (`HomePage`): Left-aligned editorial header, interactive dual-mode **NIC-2025 Taxonomy & Crosswalk Explorer** (search 6-digit Sub-Classes, filter by Section `A–V` / Level, or inspect live 4-digit NIC-2008 ↔ NIC-2025 crosswalk splits), Section summary grid, and MoSPI GSDD 2026 attribution.
  - `/playground` (`PlaygroundPage`): Interactive query builder across `/v1/nic2025`, `/v1/nic2025/:code`, `/v1/nic2008/:code`, `/v1/crosswalk`, `/v1/sections`, `/v1/meta` using `CustomSelect`, `JsonViewer`, `CodeSnippet`.
  - `/docs` (`DocsPage`): Endpoint reference matching `api.json`, error codes, rate limit, MoSPI GSDD 2026 Category A attribution & disclaimer, and copyable cURL/JS/Python examples.
  - `/guides` & `/guides/:id` (`GuidesPage`): 3 fact-checked technical guides computed from verified dataset counts.
  - `/status` (`StatusPage`): Live `/health` + `/v1/meta` probe via `StatusBadge`, source SHA-256 digests, and dataset counts.
  - `404.html` (`NotFoundPage`): Real 404 page (`noindex`, no canonical).
- **SEO & Hosting (`vercel.json`):** `framework: "vite"`, `regions: ["bom1"]`, explicit rewrites (zero wildcard page catch-all), `prerender.mjs` generating `dist/**/index.html`, `dist/404.html`, `og-image.png`, `sitemap.xml`, `robots.txt`, and `verify-seo.mjs` passing with 0 errors and 0 warnings.
