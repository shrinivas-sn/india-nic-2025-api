# Candidate: India NIC-2025 Industry Classification & Crosswalk API

Date: 2026-11-28
Researched by: api-idea-scout (discovery mode). Area: business registries, MSME/Udyam, fintech KYB, and macro statistics.

## Idea

A free, keyless REST API serving India's newly published **National Industrial Classification 2025 (NIC-2025)** (aligned with UN ISIC Rev. 5), the complete **NIC-2008** hierarchy (2,050 codes), and the official **NIC-2025 ↔ NIC-2008 4-digit concordance crosswalk** from MoSPI / NSO.

Problem it solves: Every Indian MSME Udyam registration, MCA company incorporation, GST/startup onboarding, and B2B fintech KYB form asks for official NIC activity codes (5-digit in NIC-2008, now **6-digit Sub-Classes** in NIC-2025). MoSPI published NIC-2025 on `2025-11-18` (covering digital platforms, UPI/fintech, EVs, renewable energy, and gig economy updates), creating a migration gap between legacy NIC-2008 codes and NIC-2025 codes.

## Gates

- `dedupe-gate`: `proceed` (confidence `0.92`, distinct from `gst-hsn-sac` and all 30 logged ideas).
- `prescreen-gate`: `ask-user` (`1:unsure 2:pass 5:unsure`, advisory; resolved below).

## Data source

Primary authority: National Statistics Office (NSO), Ministry of Statistics and Programme Implementation (MoSPI), Government of India (`https://www.mospi.gov.in/`).

Verified downloadable files (tested live `2026-11-28` and re-verified `2026-11-30`, HTTP 200, no auth/CAPTCHA):
- NIC-2025 Official Excel (discovered via `https://www.mospi.gov.in/CODEFINDER2025`, a Flourish embed, not an API): `https://www.mospi.gov.in/uploads/publications_reports/publications_reports1763618655097_29a4a622-fa4c-47e9-abba-b549e27a1bbb_NIC_2025.xlsx` (`213,156` bytes, `Last-Modified: Thu, 20 Nov 2025 06:04:15 GMT`, sheet `All`, `3,150` rows with columns `Group | Class | Sub-Class | Description`, covering 22 Sections `A–V`, 87 Divisions, 258 Groups, 463 4-digit Classes with `includes`/`excludes` notes, and 1,887 **6-digit** Sub-Classes up to `990000`).
- NIC-2025 Official Book & Concordance PDF (322 PDF pages): `https://www.mospi.gov.in/uploads/publications_reports/publications_reports1763457214315_c3e5d4f3-8e25-4775-85e3-ad42d571652f_NIC_2025_Final.pdf` (`5,143,225` bytes, `Last-Modified: Tue, 18 Nov 2025 09:13:34 GMT`)
  - Part II Structure: Broad Structure (book pp. 15–29) and Detailed Structure (book pp. 30–231; 2/3/4/6-digit hierarchy + `includes`/`excludes` notes)
  - Part III Concordance Tables (book pp. 232–238, PDF idx 256+): `CONCORDANCE BETWEEN 4-DIGIT INDUSTRY CLASSES OF NIC-2025 AND NIC-2008` (clean text layer, e.g., `0113 -> 0113+0128(p)`, `0330 -> 0311(p)+0312(p)+0321(p)+0322(p)`, `2611 -> 2610(p)`, `2619 -> 2610(p)`)
  - Part IV Explanatory Notes (book pp. 239–291)
- NIC-2008 Excel file: `https://www.mospi.gov.in/uploads/documents/publicDocuments/1760616763355-NIC_2008.xlsx` (`77,938` bytes, `Last-Modified: Thu, 16 Oct 2025 12:12:43 GMT`, `2,050` structured rows with `niccode` and `nicdesc` from `01` to `99000`)
- Official finder pages: `https://www.mospi.gov.in/CODEFINDER2025` (Flourish table) and `https://www.mospi.gov.in/nic-2008-codefinder`

## License findings (criterion 1)

MoSPI Copyright Policy directly verified via Firecrawl on `https://www.mospi.gov.in/CopyrightPolicy` (`2026-11-30`, CamelCase route):

> Material featured on this website, including datasets owned and produced by NSO/MoSPI and classified as "Category A" under the Guidelines for Statistical Data Dissemination (GSDD) 2026, may be accessed, reproduced, redistributed, adapted, and reused for commercial or non-commercial purposes without registration or prior permission, subject to proper attribution. Wherever published or shared, the source must be prominently acknowledged. Where data is modified or adapted: (a) the user must indicate that the data has been modified/adapted and not present it as official MoSPI statistics; (b) use shall not imply endorsement or association by MoSPI or the Government of India. *(Original Hindi text on `/CopyrightPolicy` cites GSDD 2026 Category A and aligns with MoSPI's previously verified NIC copyright notice.)*

Criterion 1: **pass**.

## Duplication check (criterion 2)

Checked across `public-apis`, GitHub, and live endpoints (`2026-11-28`):
- `public-apis/public-apis` README: zero entries for `NIC-2008`, `NIC-2025`, or Indian industrial classification.
- `worldoftaxonomy.ai` (`colaberry/WorldOfTaxonomy`, MIT): exposes `GET https://worldoftaxonomy.ai/api/v1/systems/nic_2008` (`2,070` codes, `source_date: 2025-01-15`), **but does not include `nic_2025`** (verified against `/api/v1/systems`).
- `olaw.in` (`https://olaw.in/api`): advertises `2,715` NIC 2025 codes, **but requires an API key** (`"integrate with Online Law via an API Key"`) and its API docs portal was offline (`"Under Maintenance"`) on `2026-11-28`.
- `instafinancials.com/insta-tools/NIC-Search-Tools.html`: web search tool, API requires API key registration.
- `nso-india/esankhyiki-mcp`: serves MoSPI macro datasets (PLFS/CPI/IIP), not a NIC code & crosswalk REST API.

Criterion 2: **pass** — no free, keyless REST API serves **NIC-2025** or the **NIC-2025 ↔ NIC-2008 concordance**.

## Update cadence (criterion 3)

- Classification standards update every ~15–17 years (NIC-2008, corrigendum 2011, NIC-2025 released `2025-11-18`).
- Quarterly/monthly check on MoSPI publications suffices; effectively static reference dataset with rare corrigenda.

Criterion 3: **pass**.

## Scope sketch (criterion 4)

5 endpoints matching `CONVENTIONS.md` (`/v1` prefix, embedded SQLite / flat JSON):
- `GET /v1/nic2025` — Search NIC-2025 codes (`?q=`, `?division=`, `?level=2|3|4|6`, `?limit=`)
- `GET /v1/nic2025/:code` — Full code details, parent hierarchy, explanatory notes, and mapped NIC-2008 equivalents
- `GET /v1/nic2008/:code` — Lookup legacy NIC-2008 code and forward-mapped NIC-2025 equivalents
- `GET /v1/crosswalk?from=nic2008|nic2025&code=...` — Direct bidirectional 4-digit concordance lookup
- `GET /v1/sections` — List all 22 top-level Sections (`A–V`) and 87 Divisions

Volume: ~2,050 NIC-2008 codes + 2,695+ NIC-2025 hierarchical entries (`3,150` rows in `NIC_2025.xlsx` including 1,887 6-digit Sub-Classes and 4-digit notes) + 463-class 4-digit concordance rows. Fits cleanly in SQLite or JSON, similar to `lgd-admin-hierarchy-api` / `gst-hsn-sac-api`.

Criterion 4: **pass**.

## Awesome-list fit (criterion 5)

Keyless, HTTPS, CORS-enabled, working root route returning 200, no auth required.

Criterion 5: **pass**.

## Scorecard

| # | Criterion | Result |
|---|---|---|
| 1 | Source and redistribution | **pass** — MoSPI permits free reproduction with attribution |
| 2 | Not already well-served | **pass** — `worldoftaxonomy.ai` lacks NIC-2025; `olaw.in` and `instafinancials` require API keys |
| 3 | Sane update cadence | **pass** — Static/corrigenda standard (released Nov 2025) |
| 4 | Buildable v1 scope | **pass** — ~4.7k total codes + crosswalk, 5 endpoints |
| 5 | Awesome-list fit | **pass** — Keyless, CORS, HTTPS, root route 200 |

## Verdict: go
