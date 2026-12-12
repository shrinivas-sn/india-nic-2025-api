# India NIC-2025 Industry Classification & Crosswalk API

Free, keyless REST API and interactive developer portal serving India's **National Industrial Classification 2025 (NIC-2025)** (aligned with UN ISIC Rev. 5), the legacy **NIC-2008** hierarchy, and MoSPI's **4-digit NIC-2025 ↔ NIC-2008 concordance crosswalk**.

## Dataset Coverage

Parsed directly from the National Statistics Office (NSO), Ministry of Statistics and Programme Implementation (MoSPI), Government of India:

- **NIC-2025 (`NIC_2025.xlsx`)**: 22 Sections (`A–V`), 86 Divisions (2-digit), 257 Groups (3-digit), 463 Classes (4-digit, with 434 explanatory `includes`/`excludes` notes), and **1,887 six-digit Sub-Classes** (`2,693` numeric codes total).
- **NIC-2008 (`NIC_2008.xlsx`)**: 88 Divisions, 238 Groups, 419 Classes, and 1,304 five-digit Sub-Classes (`2,049` codes total).
- **Concordance (`NIC_2025_Final.pdf`, Part III)**: Bidirectional 4-digit mapping across all 463 NIC-2025 Classes and 419 NIC-2008 Classes, preserving `(p)` partial-split markers and `+` multi-class aggregations.

## API Endpoints (`/v1`)

No API key or authentication is required. CORS is enabled for all origins (`*`). Default rate limit: `100` requests per `15` minutes per IP per server instance.

| Method | Path | Description |
|---|---|---|
| `GET` | `/`, `/health` | Service status, dataset coverage, endpoints list, attribution |
| `GET` | `/v1/nic2025` | Search & filter NIC-2025 (`?q=`, `?section=`, `?division=`, `?level=2\|3\|4\|6`, `?limit=`, `?offset=`) |
| `GET` | `/v1/nic2025/:code` | Lookup Section (`A–V`) or `2/3/4/6`-digit code with hierarchy, notes, and NIC-2008 crosswalk |
| `GET` | `/v1/nic2008` | Search & filter legacy NIC-2008 (`?q=`, `?level=2\|3\|4\|5`, `?limit=`, `?offset=`) |
| `GET` | `/v1/nic2008/:code` | Lookup `2/3/4/5`-digit NIC-2008 code with forward NIC-2025 crosswalk |
| `GET` | `/v1/crosswalk` | Bidirectional concordance (`?from=nic2008\|nic2025&code=...`, resolves 5/6-digit codes via 4-digit Class) |
| `GET` | `/v1/sections` | List all 22 Sections (`A–V`) and 86 Divisions with counts |
| `GET` | `/v1/meta` | Upstream MoSPI URLs, SHA-256 digests, `Last-Modified` timestamps, and attribution |

## Local Development & Verification

```bash
npm install
npm test
npm run build
```

Generate the OpenGraph social preview image (`frontend/public/og-image.png`):

```bash
node frontend/scripts/og-image.mjs
```

Run the full verification suite (ingest + backend tests, frontend SSR/snapshot tests, SSG build, post-build check, and SEO audit):

```bash
npm run verify
```

Re-run MoSPI data ingestion (requires `pdftotext` from Poppler / Xpdf):

```bash
npm run ingest
```

## Not Provided

- Direct 6-digit to 5-digit Sub-Class concordance (MoSPI publishes official concordance strictly at the 4-digit Class level).
- Company-level CIN, GSTIN, or Udyam registration filings mapped to NIC codes.
- Global UN ISIC Rev. 5 tables outside India's NIC-2025 adaptation.

## Attribution & License

Data sourced from the **National Statistics Office (NSO), Ministry of Statistics and Programme Implementation (MoSPI), Government of India** (`https://www.mospi.gov.in/`) and classified as **Category A** under MoSPI's **Guidelines for Statistical Data Dissemination (GSDD) 2026** (`https://www.mospi.gov.in/CopyrightPolicy`), which permits free access, reproduction, adaptation, and commercial or non-commercial reuse with attribution. The JSON indexes and bidirectional crosswalk provided here are adapted from MoSPI's official workbooks and publication PDF for API delivery and do not imply endorsement or association by MoSPI or the Government of India.

## Licence

Code: MIT (see LICENSE). Data: MoSPI Copyright Policy (mospi.gov.in/CopyrightPolicy) / GSDD 2026 Category A: free access, reproduction, adaptation, and reuse with attribution

Attribution: National Statistics Office (NSO), Ministry of Statistics and Programme Implementation (MoSPI), Government of India (mospi.gov.in) — GSDD 2026 Category A

<!-- identity:start -->
## Built by

Built and maintained by [Shrinivas Nemagoudar](https://www.shrinivasn.com/) ([GitHub](https://github.com/shrinivas-sn)). Why this API exists, and how to report a bug, a data error or a feature request: [About page](https://india-nic-2025-api.vercel.app/about).
More free India data APIs by Shrinivas Nemagoudar: [23 more on the About page](https://india-nic-2025-api.vercel.app/about#more-apis).
<!-- identity:end -->
