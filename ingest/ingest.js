import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { readXlsxRows } from './xlsx.js';
import { parseNic2025Rows } from './parse-nic2025.js';
import { parseNic2008Rows } from './parse-nic2008.js';
import { parseConcordanceText, buildCrosswalkIndex } from './parse-concordance.js';

const execFileAsync = promisify(execFile);
const projectDir = fileURLToPath(new URL('..', import.meta.url));

export const ATTRIBUTION =
  'National Statistics Office (NSO), Ministry of Statistics and Programme Implementation (MoSPI), Government of India (mospi.gov.in) — GSDD 2026 Category A';

export const DISCLAIMER =
  'Structured JSON index and bidirectional crosswalk adapted from official MoSPI NIC-2025 and NIC-2008 files under GSDD 2026 Category A; does not imply endorsement or association by MoSPI or the Government of India.';

export const SOURCES = {
  nic2025_xlsx: {
    filename: 'NIC_2025.xlsx',
    url: 'https://www.mospi.gov.in/uploads/publications_reports/publications_reports1763618655097_29a4a622-fa4c-47e9-abba-b549e27a1bbb_NIC_2025.xlsx',
    last_modified: 'Thu, 20 Nov 2025 06:04:15 GMT',
  },
  nic2008_xlsx: {
    filename: 'NIC_2008.xlsx',
    url: 'https://www.mospi.gov.in/uploads/documents/publicDocuments/1760616763355-NIC_2008.xlsx',
    last_modified: 'Thu, 16 Oct 2025 12:12:43 GMT',
  },
  nic2025_pdf: {
    filename: 'NIC_2025_Final.pdf',
    url: 'https://www.mospi.gov.in/uploads/publications_reports/publications_reports1763457214315_c3e5d4f3-8e25-4775-85e3-ad42d571652f_NIC_2025_Final.pdf',
    last_modified: 'Tue, 18 Nov 2025 09:13:34 GMT',
  },
};

function parseCliArgs(argv) {
  const args = { rawDir: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--raw-dir' && argv[i + 1]) args.rawDir = path.resolve(argv[++i]);
  }
  return args;
}

async function resolveSourceFile(spec, workDir, rawDir) {
  if (rawDir) {
    const localPath = path.join(rawDir, spec.filename);
    const bytes = await fs.readFile(localPath);
    return {
      path: localPath,
      sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
      bytes: bytes.length,
      last_modified: spec.last_modified,
    };
  }

  const res = await fetch(spec.url, {
    headers: { 'User-Agent': 'india-nic-2025-api-ingest/1.0' },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`Failed to fetch ${spec.url}: HTTP ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  const outPath = path.join(workDir, spec.filename);
  await fs.writeFile(outPath, bytes);
  return {
    path: outPath,
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    bytes: bytes.length,
    last_modified: res.headers.get('last-modified') || spec.last_modified,
  };
}

export async function runIngest({ rawDir = null, outDir = path.join(projectDir, 'data', 'nic') } = {}) {
  const workDir = rawDir || path.join(projectDir, 'data', 'raw');
  await fs.mkdir(workDir, { recursive: true });
  await fs.mkdir(outDir, { recursive: true });

  const [src2025, src2008, srcPdf] = await Promise.all([
    resolveSourceFile(SOURCES.nic2025_xlsx, workDir, rawDir),
    resolveSourceFile(SOURCES.nic2008_xlsx, workDir, rawDir),
    resolveSourceFile(SOURCES.nic2025_pdf, workDir, rawDir),
  ]);

  const [rows2025, rows2008, pdfExec] = await Promise.all([
    readXlsxRows(src2025.path),
    readXlsxRows(src2008.path),
    execFileAsync('pdftotext', ['-table', '-f', '257', '-l', '263', srcPdf.path, '-'], {
      maxBuffer: 10 * 1024 * 1024,
    }),
  ]);

  const { records: nic2025Records, sections } = parseNic2025Rows(rows2025);
  const nic2008Records = parseNic2008Rows(rows2008);
  const concordanceEntries = parseConcordanceText(pdfExec.stdout);

  const nic2025Classes = new Set(nic2025Records.filter((r) => r.level === 4).map((r) => r.code));
  const nic2008Classes = new Set(nic2008Records.filter((r) => r.level === 4).map((r) => r.code));
  const concordanceClasses = new Set(concordanceEntries.map((e) => e.nic2025_class));

  for (const code of nic2025Classes) {
    if (!concordanceClasses.has(code)) {
      throw new Error(`Concordance missing NIC-2025 class ${code}`);
    }
  }
  for (const code of concordanceClasses) {
    if (!nic2025Classes.has(code)) {
      throw new Error(`Concordance references unknown NIC-2025 class ${code}`);
    }
  }
  for (const entry of concordanceEntries) {
    for (const m of entry.mappings) {
      if (!nic2008Classes.has(m.nic2008_class)) {
        throw new Error(`Concordance ${entry.nic2025_class} references unknown NIC-2008 class ${m.nic2008_class}`);
      }
    }
  }

  const crosswalk = buildCrosswalkIndex(concordanceEntries);
  const sectionCounts = new Map();
  for (const r of nic2025Records) {
    if (!sectionCounts.has(r.section)) {
      sectionCounts.set(r.section, { divisions: 0, groups: 0, classes: 0, subclasses: 0 });
    }
    const counts = sectionCounts.get(r.section);
    if (r.level === 2) counts.divisions++;
    else if (r.level === 3) counts.groups++;
    else if (r.level === 4) counts.classes++;
    else if (r.level === 6) counts.subclasses++;
  }
  const enrichedSections = sections.map((sec) => ({
    ...sec,
    counts: sectionCounts.get(sec.code) || { divisions: 0, groups: 0, classes: 0, subclasses: 0 },
  }));

  const countByLevel25 = {
    sections: sections.length,
    divisions: nic2025Records.filter((r) => r.level === 2).length,
    groups: nic2025Records.filter((r) => r.level === 3).length,
    classes: nic2025Records.filter((r) => r.level === 4).length,
    subclasses: nic2025Records.filter((r) => r.level === 6).length,
    total_codes: nic2025Records.length,
    total_nodes_including_sections: nic2025Records.length + sections.length,
  };
  const countByLevel08 = {
    divisions: nic2008Records.filter((r) => r.level === 2).length,
    groups: nic2008Records.filter((r) => r.level === 3).length,
    classes: nic2008Records.filter((r) => r.level === 4).length,
    subclasses: nic2008Records.filter((r) => r.level === 5).length,
    total_codes: nic2008Records.length,
  };

  const meta = {
    dataset: 'India NIC-2025 Industry Classification & NIC-2008 Concordance',
    standard_alignment: 'UN ISIC Rev. 5',
    published_date: '2025-11-18',
    fetched_at: new Date().toISOString(),
    copyright_policy_url: 'https://www.mospi.gov.in/CopyrightPolicy',
    attribution: ATTRIBUTION,
    disclaimer: DISCLAIMER,
    sources: {
      nic2025_xlsx: { url: SOURCES.nic2025_xlsx.url, sha256: src2025.sha256, bytes: src2025.bytes, last_modified: src2025.last_modified },
      nic2008_xlsx: { url: SOURCES.nic2008_xlsx.url, sha256: src2008.sha256, bytes: src2008.bytes, last_modified: src2008.last_modified },
      nic2025_pdf: { url: SOURCES.nic2025_pdf.url, sha256: srcPdf.sha256, bytes: srcPdf.bytes, last_modified: srcPdf.last_modified },
    },
    counts: {
      nic2025: countByLevel25,
      nic2008: countByLevel08,
      crosswalk: {
        nic2025_classes_mapped: Object.keys(crosswalk.nic2025_to_nic2008).length,
        nic2008_classes_mapped: Object.keys(crosswalk.nic2008_to_nic2025).length,
      },
    },
  };

  await Promise.all([
    fs.writeFile(path.join(outDir, 'nic2025.json'), `${JSON.stringify(nic2025Records, null, 2)}\n`),
    fs.writeFile(path.join(outDir, 'nic2008.json'), `${JSON.stringify(nic2008Records, null, 2)}\n`),
    fs.writeFile(path.join(outDir, 'crosswalk.json'), `${JSON.stringify(crosswalk, null, 2)}\n`),
    fs.writeFile(path.join(outDir, 'sections.json'), `${JSON.stringify(enrichedSections, null, 2)}\n`),
    fs.writeFile(path.join(outDir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`),
  ]);

  return meta;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseCliArgs(process.argv.slice(2));
  const meta = await runIngest({ rawDir: args.rawDir });
  console.log(
    `[ingest] NIC-2025: ${meta.counts.nic2025.total_codes} codes (${meta.counts.nic2025.subclasses} 6-digit), NIC-2008: ${meta.counts.nic2008.total_codes} codes, Crosswalk: ${meta.counts.crosswalk.nic2025_classes_mapped} NIC-2025 classes -> ${meta.counts.crosswalk.nic2008_classes_mapped} NIC-2008 classes.`,
  );
}
