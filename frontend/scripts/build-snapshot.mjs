import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NicService } from '../../backend/src/nic-service.js';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outPath = path.join(frontendDir, 'src', 'generated', 'snapshot.json');

const nic = new NicService();
const sections = nic.listSections();

const featuredCodes = [
  '011101',
  '011201',
  '107601',
  '261101',
  '261901',
  '291001',
  '351101',
  '351201',
  '477201',
  '479001',
  '582101',
  '621101',
  '621901',
  '631001',
  '641901',
  '649901',
  '721001',
  '851001',
  '861001',
  '961001',
];

const featuredRecords = [];
const seen = new Set();
for (const code of featuredCodes) {
  if (nic.nic2025Map.has(code) && !seen.has(code)) {
    seen.add(code);
    featuredRecords.push(nic.getNic2025(code));
  }
}
for (const r of nic.nic2025) {
  if (featuredRecords.length >= 25) break;
  if (r.level === 6 && !seen.has(r.code)) {
    seen.add(r.code);
    featuredRecords.push(nic.getNic2025(r.code));
  }
}

const cwEntries = Object.entries(nic.crosswalkData.nic2025_to_nic2008);
let exactOneToOne = 0;
let multiOrPartial = 0;
for (const [, val] of cwEntries) {
  if (val.mappings.length === 1 && !val.mappings[0].is_partial) exactOneToOne++;
  else multiOrPartial++;
}

const sampleCrosswalkPairs = [
  { from: 'nic2008', code: '2610' },
  { from: 'nic2008', code: '6201' },
  { from: 'nic2008', code: '3510' },
  { from: 'nic2025', code: '4772' },
  { from: 'nic2025', code: '0330' },
  { from: 'nic2025', code: '011101' },
].map((pair) => nic.crosswalk(pair));

const snapshot = {
  meta: nic.provenance(),
  sections,
  crosswalk_stats: {
    total_nic2025_classes: cwEntries.length,
    exact_one_to_one: exactOneToOne,
    split_or_aggregated: multiOrPartial,
  },
  featured_records: featuredRecords,
  sample_crosswalks: sampleCrosswalkPairs,
};

await fs.mkdir(path.dirname(outPath), { recursive: true });
await fs.writeFile(outPath, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(
  `[snapshot] Wrote ${featuredRecords.length} featured records, ${sections.length} sections, ${exactOneToOne} 1:1 + ${multiOrPartial} split/aggregated crosswalk classes.`,
);
