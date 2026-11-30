# Decisions Log

Decisions for `india-nic-2025-api`. Written before the code that follows them.

## 2026-11-30 — Scaffold & Hub Conventions

- **Project location:** `E:\OSC\api-projects\projects\india-nic-2025-api\` (slug `india-nic-2025`), standalone git repo on `main`, matching sibling repos (`india-gi-tags-api`, `india-petroleum-api`, `ev-charging-stations-api`, `gst-hsn-sac-api`) inside the consolidated `E:\OSC\api-projects\` hub.
- **Tech stack:** Node.js >=22 + Express 5 (`"type": "module"`), `cors`, `express-rate-limit`, React 18 + Vite 5 + `react-router-dom@^6.28.0` per `CONVENTIONS.md` and `SEO-AND-INDEXING-GUIDE.md`.

## 2026-11-30 — Design Decisions (Stage 4a & 4b)

- **Source & Ingestion Strategy:** Ingest directly from MoSPI's three official NIC files verified live (`2026-11-30`):
  - `NIC_2025.xlsx` (`213,156` bytes, sheet `All`, `3,150` rows: `22` Sections `A–V`, `86` Divisions, `257` Groups, `463` 4-digit Classes, `1,887` 6-digit Sub-Classes, `434` explanatory `includes`/`excludes` note blocks).
  - `NIC_2008.xlsx` (`77,938` bytes, sheet `NIC 2008`, `2,050` rows: `88` Divisions, `238` Groups, `419` Classes, `1,304` 5-digit Sub-Classes).
  - `NIC_2025_Final.pdf` Part III (book pp. 232–238, PDF pp. 257–263): `CONCORDANCE BETWEEN 4-DIGIT INDUSTRY CLASSES OF NIC-2025 AND NIC-2008`.
- **Attribution & Compliance (`MoSPI CopyrightPolicy` GSDD 2026 Category A):** Every API response `meta.attribution`, `/v1/meta`, `/docs`, `/status`, and `README.md` prominently acknowledges `"National Statistics Office (NSO), Ministry of Statistics and Programme Implementation (MoSPI), Government of India (mospi.gov.in) — GSDD 2026 Category A"` and notes that the API provides structured/cross-indexed JSON derived from MoSPI's files without implying MoSPI or Government of India endorsement.
- **Zero-Dependency OOXML + Column-Major PDF Concordance Parser:**
  - Read `.xlsx` files via Node's built-in `node:zlib` (`inflateRawSync`) + clean XML parsing (no native binaries or third-party spreadsheet bloat).
  - Extract Part III concordance via `pdftotext -table -f 257 -l 263`: inspection proved `-layout` vertically misaligns wrapped right-column rows (`0330`, `2593`), whereas `-table` preserves exact column coordinates; splitting each page into left-column then right-column (skipping header lines above each column's `Code` sub-header) handles cross-column wraps (`4772` bottom-left wrapping onto `4799(p)` top-right) with `463/463` 100% Class coverage and `0` invalid NIC-2008 references.
- **Storage Choice:** Committed normalized JSON (`data/nic/*.json`, loaded into `Map` indexes in `<15 ms`). Justification: NIC classifications change ~every 15–17 years with rare corrigenda; static JSON needs zero external DB, avoids `better-sqlite3` native ABI issues on Vercel Serverless (`bom1`), and gives deterministic diffs.
- **API Endpoints (`/v1`):**
  - `GET /`, `GET /health`: API info, coverage counts, endpoints list, attribution, rate limit (`100 req / 15 min / IP`), status `operational`.
  - `GET /v1/nic2025`: Search & filter (`?q=`, `?section=`, `?division=`, `?level=2|3|4|6`, `?limit=`, `?offset=`). Returns `400` on invalid params/arrays and `404` with valid options on unknown `section`/`division`.
  - `GET /v1/nic2025/:code`: Lookup Section (`A–V`) or `2/3/4/6`-digit code with hierarchy breadcrumbs, children, explanatory note, and NIC-2008 crosswalk.
  - `GET /v1/nic2008`: Search & filter legacy NIC-2008 (`?q=`, `?level=2|3|4|5`, `?limit=`, `?offset=`).
  - `GET /v1/nic2008/:code`: Lookup `2/3/4/5`-digit NIC-2008 code with hierarchy, children, and forward NIC-2025 crosswalk.
  - `GET /v1/crosswalk`: Bidirectional concordance (`?from=nic2008|nic2025&code=...`), returning `400 MISSING_PARAM` when required filters are omitted, `404` with valid values for unknown `from`, and automatic 4-digit Class prefix resolution when a 5/6-digit code is queried.
  - `GET /v1/sections`: All 22 Sections (`A–V`) and 86 Divisions with code counts.
  - `GET /v1/meta`: Provenance (source URLs, SHA-256 digests, `Last-Modified`, counts, GSDD 2026 attribution).
- **Visual Identity (Industrial Registry Blueprint & Crosswalk Ledger):**
  - Differentiated from `CODEFINDER2025`, `worldoftaxonomy.ai`, `olaw.in`, `instafinancials.com`, and all sibling APIs: cool drafting canvas (`#F3F5F8`), crisp card surface (`#FFFFFF`), recessed header (`#EAEFF5`), Prussian blueprint ink (`#0F1B2D`), steel slate (`#475569`), deep teal-cyan accent (`#0E5A6F`), calibration amber (`#B45309`) for `(p)` partial-split badges, hairline border (`#CBD5E1`). Typography: `Space Grotesk` (headings), `IBM Plex Sans` (body), `IBM Plex Mono` (codes, formulas, JSON). Light-mode only.
- **Implementation Workflow Choice (Stage 4b/4c):** Executing the bite-sized TDD plan directly in-session (`executing-plans` + `test-driven-development`), committing each verified unit cleanly on `main`.

## 2026-11-30 — Quality Gates & Verification Audit (Stage 4d & 4e)

- **Quality Gates (real-data-gate, no-ai-slop, no-ai-slop-writing, security/code-reviewer, prod-bug-auditor) — attempt 1: STARTED**


