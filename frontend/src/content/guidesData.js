import snapshot from '../generated/snapshot.json';

const n25 = snapshot.meta.counts.nic2025;
const n08 = snapshot.meta.counts.nic2008;
const cw = snapshot.crosswalk_stats;

export const GUIDES = [
  {
    id: 'nic-2025-6-digit-structure',
    title: 'How NIC-2025 Expands India from 5-Digit to 6-Digit Sub-Classes',
    seoTitle: 'NIC-2025 6-Digit Sub-Class Structure — India NIC-2025 API',
    summary: `Breakdown of MoSPI's ${n25.total_codes.toLocaleString('en-IN')} NIC-2025 codes across ${n25.sections} sections, ${n25.divisions} divisions, ${n25.classes} classes, and ${n25.subclasses.toLocaleString('en-IN')} 6-digit Sub-Classes.`,
    readTime: '4 min read',
    category: 'Classification Schema',
    date: '2026-11-30',
    keywords: ['NIC 2025', '6-digit sub-class', 'ISIC Rev. 5', 'MoSPI NIC code'],
    sections: [
      {
        heading: 'From 5-digit NIC-2008 to 6-digit NIC-2025',
        content: `MoSPI published NIC-2025 on 18 November 2025, aligned with UN ISIC Rev. 5. While NIC-2008 used ${n08.subclasses.toLocaleString('en-IN')} 5-digit Sub-Classes across ${n08.divisions} divisions, NIC-2025 expands leaf activities to ${n25.subclasses.toLocaleString('en-IN')} 6-digit Sub-Classes (up to 990000) under ${n25.classes} four-digit Classes, ${n25.groups} Groups, ${n25.divisions} Divisions, and ${n25.sections} alphabetical Sections (A through V). This API does not publish UN ISIC Rev. 5 global code tables outside India's NIC-2025 adaptation.`,
      },
      {
        heading: 'Searching 6-digit codes and class notes via REST',
        content: `In NIC_2025.xlsx, 432 of the ${n25.classes} four-digit Classes carry official "This class includes" and "This class excludes" notes (434 Class note blocks total; 31 Classes have no separate note). Querying any 6-digit Sub-Class via /v1/nic2025/:code returns its parent Section, Division, Group, Class, and inherited class explanatory note in one JSON payload.`,
        code: 'curl -s "https://india-nic-2025-api.vercel.app/v1/nic2025?q=wheat&level=6&limit=5"',
      },
      {
        heading: 'Inspecting full hierarchy for a 6-digit Sub-Class',
        content: `Pass a 6-digit Sub-Class code such as 011101 or 621101 directly to /v1/nic2025/:code to retrieve its ancestor tree and linked NIC-2008 4-digit equivalents.`,
        code: 'curl -s "https://india-nic-2025-api.vercel.app/v1/nic2025/011101"',
      },
    ],
  },
  {
    id: 'nic-2008-to-nic-2025-crosswalk',
    title: 'Migrating Legacy NIC-2008 Codes Using the 4-Digit Concordance',
    seoTitle: 'NIC-2008 to NIC-2025 Crosswalk Guide — India NIC-2025 API',
    summary: `How MoSPI's Part III concordance links ${cw.total_nic2025_classes} NIC-2025 classes to ${n08.classes} NIC-2008 classes, including ${cw.split_or_aggregated} split or aggregated mappings.`,
    readTime: '5 min read',
    category: 'Crosswalk Migration',
    date: '2026-11-30',
    keywords: ['NIC-2008 to NIC-2025', 'NIC crosswalk', 'concordance', 'Udyam KYB'],
    sections: [
      {
        heading: 'Exact 1:1 classes vs. partial (p) splits',
        content: `Out of ${cw.total_nic2025_classes} four-digit NIC-2025 Classes in Part III of NIC_2025_Final.pdf, ${cw.exact_one_to_one} map cleanly 1-to-1 to a single legacy NIC-2008 Class, while ${cw.split_or_aggregated} involve partial "(p)" splits or "+" aggregations across multiple classes. For instance, NIC-2008 class 2610 (electronic components) splits into NIC-2025 classes 2611 and 2619, and NIC-2025 class 0330 aggregates parts of 0311, 0312, 0321, and 0322.`,
      },
      {
        heading: 'Scope boundary: 4-digit Class concordance only',
        content: `MoSPI publishes official concordance strictly at the 4-digit Class level, so this API does not provide a 6-digit to 5-digit Sub-Class direct concordance. When you query /v1/crosswalk with a 5-digit NIC-2008 code (such as 01111) or a 6-digit NIC-2025 code (such as 011101), the API automatically resolves its 4-digit parent Class, reports resolved_via_class, and lists all candidate child Sub-Classes so onboarding forms can prompt the user to pick the exact leaf.`,
        code: 'curl -s "https://india-nic-2025-api.vercel.app/v1/crosswalk?from=nic2008&code=2610"',
      },
      {
        heading: 'Reverse lookup from NIC-2025 to NIC-2008',
        content: `For legacy reporting systems still expecting NIC-2008 codes, pass from=nic2025 with any 4-digit Class or 6-digit Sub-Class to inspect raw_mapping and is_partial flags.`,
        code: 'curl -s "https://india-nic-2025-api.vercel.app/v1/crosswalk?from=nic2025&code=4772"',
      },
    ],
  },
  {
    id: 'mospi-gsdd-attribution-and-provenance',
    title: 'MoSPI GSDD 2026 Category A Attribution and Dataset Provenance',
    seoTitle: 'MoSPI Attribution & Provenance — India NIC-2025 API',
    summary: `How official MoSPI workbooks and PDF Part III tables are verified via SHA-256 digests and redistributed under GSDD 2026 Category A.`,
    readTime: '4 min read',
    category: 'Data Provenance',
    date: '2026-11-30',
    keywords: ['MoSPI GSDD 2026', 'NIC 2025 provenance', 'SHA-256', 'open data India'],
    sections: [
      {
        heading: 'Redistribution terms under GSDD 2026 Category A',
        content: `Under MoSPI's Copyright Policy (mospi.gov.in/CopyrightPolicy), datasets owned by NSO/MoSPI classified as Category A under the Guidelines for Statistical Data Dissemination (GSDD) 2026 may be accessed, reproduced, redistributed, adapted, and reused for commercial or non-commercial purposes without registration or prior permission, provided the source is prominently acknowledged and adaptations state they do not imply endorsement by MoSPI or the Government of India.`,
      },
      {
        heading: 'Three verified upstream artifacts',
        content: `Ingestion verifies NIC_2025.xlsx (${n25.total_codes.toLocaleString('en-IN')} codes), NIC_2008.xlsx (${n08.total_codes.toLocaleString('en-IN')} codes), and Part III of NIC_2025_Final.pdf (${cw.total_nic2025_classes} concordance rows). The API does not include company-level CIN, GSTIN, or Udyam entity filings mapped to NIC codes.`,
        code: 'curl -s "https://india-nic-2025-api.vercel.app/v1/meta"',
      },
      {
        heading: 'Listing all 22 Sections and 86 Divisions',
        content: `Retrieve the complete Section A–V directory and per-section Division, Group, Class, and Sub-Class counts from /v1/sections.`,
        code: 'curl -s "https://india-nic-2025-api.vercel.app/v1/sections"',
      },
    ],
  },
];
