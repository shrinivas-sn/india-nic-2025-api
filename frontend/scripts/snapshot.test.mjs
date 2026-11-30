import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scriptsDir = fileURLToPath(new URL('.', import.meta.url));
const snapshotPath = path.resolve(scriptsDir, '../src/generated/snapshot.json');

test('build-snapshot generates verified NIC-2025 snapshot data', () => {
  execFileSync(process.execPath, ['build-snapshot.mjs'], { cwd: scriptsDir, stdio: 'pipe' });
  const snap = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
  assert.equal(snap.sections.length, 22);
  assert.equal(snap.meta.counts.nic2025.subclasses, 1887);
  assert.equal(snap.meta.counts.nic2008.total_codes, 2049);
  assert.equal(snap.crosswalk_stats.total_nic2025_classes, 463);
  assert.ok(snap.featured_records.length >= 20);
  assert.ok(snap.sample_crosswalks.length >= 6);
});
