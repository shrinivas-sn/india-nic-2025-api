import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseNic2025Rows } from '../parse-nic2025.js';
import { parseNic2008Rows } from '../parse-nic2008.js';
import { parseConcordanceText, buildCrosswalkIndex } from '../parse-concordance.js';
import { readXlsxRows } from '../xlsx.js';

const rootDir = fileURLToPath(new URL('../../', import.meta.url));

test('parseNic2025Rows parses section, division, group, class, note, and 6-digit sub-class hierarchy', () => {
  const sampleRows = [
    { A: 'Group', B: 'Class', C: 'Sub-Class', D: 'Description' },
    { A: 'SECTION A: Agriculture, forestry and fishing', B: '', C: '', D: '' },
    { A: '', B: 'DIVISION 01: Crop and animal production, hunting and related service activities', C: '', D: '' },
    { A: '011', B: '', C: '', D: 'Growing of non-perennial crops' },
    { A: '', B: '0111', C: '', D: 'Growing of cereals (except rice), leguminous crops and oil seeds' },
    {
      A: '',
      B: '',
      C: '',
      D: 'This class includes all forms of growing of cereals.\n\nThis class excludes:\n-\tgrowing of rice, see 0112',
    },
    { A: '', B: '', C: '011101', D: 'Growing of wheat' },
    { A: '', B: '', C: '011102', D: 'Growing of Bajra and Jowar and other millets' },
  ];

  const { records, sections } = parseNic2025Rows(sampleRows);
  assert.equal(sections.length, 1);
  assert.equal(sections[0].code, 'A');
  assert.equal(sections[0].divisions.length, 1);
  assert.equal(sections[0].divisions[0].code, '01');

  const cls = records.find((r) => r.code === '0111');
  assert.equal(cls.level, 4);
  assert.equal(cls.level_name, 'Class');
  assert.equal(cls.section, 'A');
  assert.equal(cls.division, '01');
  assert.equal(cls.group, '011');
  assert.match(cls.explanatory_note, /This class includes/);
  assert.match(cls.explanatory_note, /-\s+growing of rice/);

  const sub = records.find((r) => r.code === '011101');
  assert.equal(sub.level, 6);
  assert.equal(sub.level_name, 'Sub-Class');
  assert.equal(sub.class_code, '0111');
  assert.equal(sub.description, 'Growing of wheat');
});

test('parseNic2025Rows throws on unexpected unparseable row', () => {
  assert.throws(
    () => parseNic2025Rows([{ A: 'Group', B: 'Class', C: 'Sub-Class', D: 'Description' }, { A: 'BAD', B: '', C: '', D: 'Oops' }]),
    /Unexpected NIC-2025 row/,
  );
});

test('parseNic2008Rows parses 2, 3, 4, and 5-digit hierarchy', () => {
  const sampleRows = [
    { A: 'niccode', B: 'nicdesc' },
    { A: '01', B: 'Crop and animal production, hunting and related service activities' },
    { A: '011', B: 'Growing of non-perennial crops' },
    { A: '0111', B: 'Growing of cereals (except rice), leguminous crops and oil seeds' },
    { A: '01111', B: 'Growing of wheat' },
  ];

  const records = parseNic2008Rows(sampleRows);
  assert.equal(records.length, 4);
  assert.deepEqual(
    records.map((r) => [r.code, r.level, r.level_name, r.parent_code]),
    [
      ['01', 2, 'Division', null],
      ['011', 3, 'Group', '01'],
      ['0111', 4, 'Class', '011'],
      ['01111', 5, 'Sub-Class', '0111'],
    ],
  );
});

test('parseConcordanceText handles wrapped multi-column rows, preamble filtering, and (p) partial markers', () => {
  const page1 = [
    'CONCORDANCE BETWEEN 4-DIGIT INDUSTRY CLASSES OF',
    '                    NIC-2025 AND NIC-2008',
    'The following table shows links between NIC-2025 and NIC-2008. (p) denotes part, + denotes',
    'and NIC-2008. (p) denotes part, + denotes aggregation of classes',
    'NIC 2025     NIC 2008 Code        NIC 2025     NIC 2008 Code',
    '',
    '  Code                              Code',
    '0113         0113+0128(p)         0330         0311(p)+0312(p)+0321(p)+',
    '0240         0240                              0322(p)',
    '                                  0510         0510',
    '                         232',
  ].join('\n');

  const page2 = [
    'NIC 2025     NIC 2008 Code        NIC 2025     NIC 2008 Code',
    '',
    '  Code                              Code',
    '4772         4772(p)+4789(p)+4791(p)+          4799(p)',
    '                                  4773         4773(p)+4789(p)',
    '                         235',
  ].join('\n');

  const rows = parseConcordanceText(`${page1}\f${page2}`);
  const by2025 = new Map(rows.map((r) => [r.nic2025_class, r]));

  assert.equal(by2025.get('0240').raw_mapping, '0240');
  assert.deepEqual(by2025.get('0113').mappings, [
    { nic2008_class: '0113', is_partial: false },
    { nic2008_class: '0128', is_partial: true },
  ]);
  assert.deepEqual(by2025.get('0330').mappings.map((m) => m.nic2008_class), ['0311', '0312', '0321', '0322']);
  assert.deepEqual(by2025.get('4772').mappings.map((m) => m.nic2008_class), ['4772', '4789', '4791', '4799']);
  assert.deepEqual(by2025.get('4773').mappings.map((m) => m.nic2008_class), ['4773', '4789']);
});

test('buildCrosswalkIndex builds bidirectional lookup maps', () => {
  const entries = parseConcordanceText(
    [
      'NIC 2025  NIC 2008 Code   NIC 2025  NIC 2008 Code',
      '  Code                      Code',
      '2611      2610(p)         2619      2610(p)',
    ].join('\n'),
  );
  const index = buildCrosswalkIndex(entries);
  assert.equal(index.nic2025_to_nic2008['2611'].mappings[0].nic2008_class, '2610');
  assert.deepEqual(
    index.nic2008_to_nic2025['2610'].mappings.map((m) => m.nic2025_class),
    ['2611', '2619'],
  );
});

test('readXlsxRows reads official NIC_2025.xlsx and NIC_2008.xlsx if present locally', async (t) => {
  const xlsx08 = path.join(rootDir, 'data', 'raw', 'NIC_2008.xlsx');
  const xlsx25 = path.join(rootDir, 'data', 'raw', 'NIC_2025.xlsx');
  try {
    const rows08 = await readXlsxRows(xlsx08);
    assert.equal(rows08.length, 2050);
    assert.equal(rows08[0].A, 'niccode');
    assert.equal(rows08[1].A, '01');

    const rows25 = await readXlsxRows(xlsx25);
    assert.equal(rows25.length, 3150);
    assert.equal(rows25[2].A, undefined);
    assert.match(rows25[2].B, /^DIVISION 01:/);
  } catch (err) {
    if (err.code === 'ENOENT') t.skip('raw xlsx files not present');
    else throw err;
  }
});
