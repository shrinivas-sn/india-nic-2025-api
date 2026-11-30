import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';

const projectDir = fileURLToPath(new URL('../..', import.meta.url));

async function request(server, reqPath, headers = {}) {
  const { port } = server.address();
  const res = await fetch(`http://127.0.0.1:${port}${reqPath}`, { headers });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-JSON response
  }
  return { status: res.status, headers: res.headers, text, json };
}

test('API contract: health, NIC-2025 search/lookup, NIC-2008, crosswalk, sections, meta, CORS, errors, and rate-limit', async (t) => {
  const { app } = createApp({ rateLimitMax: 250, quiet: true });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  // Root & /health
  for (const p of ['/', '/health']) {
    const r = await request(server, p);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('access-control-allow-origin'), '*');
    assert.equal(r.json.success, true);
    assert.equal(r.json.data.status, 'operational');
    assert.equal(r.json.data.coverage.nic2025.subclasses, 1887);
    assert.match(r.json.meta.attribution, /MoSPI/);
  }

  // /v1/nic2025 search + 6-digit filter
  const searchRes = await request(server, '/v1/nic2025?q=wheat&level=6&limit=10');
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.json.success, true);
  assert.ok(searchRes.json.data.some((row) => row.code === '011101' && row.description === 'Growing of wheat'));

  // /v1/nic2025 validation: 400 on bad level & array query, 404 on unknown section/division
  const badLevel = await request(server, '/v1/nic2025?level=9');
  assert.equal(badLevel.status, 400);
  assert.equal(badLevel.json.error.code, 'INVALID_PARAM');

  const arrParam = await request(server, '/v1/nic2025?q=a&q=b');
  assert.equal(arrParam.status, 400);
  assert.equal(arrParam.json.error.code, 'INVALID_PARAM');

  const badSection = await request(server, '/v1/nic2025?section=Z');
  assert.equal(badSection.status, 404);
  assert.equal(badSection.json.error.code, 'UNKNOWN_SECTION');
  assert.match(badSection.json.error.message, /A/);

  const badDiv = await request(server, '/v1/nic2025?division=00');
  assert.equal(badDiv.status, 404);
  assert.equal(badDiv.json.error.code, 'UNKNOWN_DIVISION');

  // /v1/nic2025/:code (6-digit Sub-Class + 4-digit Class + Section)
  const sub6 = await request(server, '/v1/nic2025/011101');
  assert.equal(sub6.status, 200);
  assert.equal(sub6.json.data.code, '011101');
  assert.equal(sub6.json.data.level, 6);
  assert.equal(sub6.json.data.hierarchy.section.code, 'A');
  assert.equal(sub6.json.data.hierarchy.class.code, '0111');
  assert.ok(sub6.json.data.crosswalk.mappings.length >= 1);
  assert.ok(sub6.json.data.class_explanatory_note);

  const secA = await request(server, '/v1/nic2025/A');
  assert.equal(secA.status, 200);
  assert.equal(secA.json.data.code, 'A');
  assert.ok(secA.json.data.children.length >= 1);

  const missing25 = await request(server, '/v1/nic2025/999999');
  assert.equal(missing25.status, 404);

  // /v1/nic2008 & /v1/nic2008/:code
  const search08 = await request(server, '/v1/nic2008?q=wheat&level=5');
  assert.equal(search08.status, 200);
  assert.ok(search08.json.data.some((row) => row.code === '01111'));

  const lookup08 = await request(server, '/v1/nic2008/2610');
  assert.equal(lookup08.status, 200);
  assert.deepEqual(
    lookup08.json.data.crosswalk.mappings.map((m) => m.nic2025_class),
    ['2611', '2619'],
  );

  // /v1/crosswalk bidirectional & missing param validation
  const cwMissing = await request(server, '/v1/crosswalk');
  assert.equal(cwMissing.status, 400);
  assert.equal(cwMissing.json.error.code, 'MISSING_PARAM');

  const cwBadFrom = await request(server, '/v1/crosswalk?from=isic4&code=0111');
  assert.equal(cwBadFrom.status, 404);
  assert.match(cwBadFrom.json.error.message, /nic2008/);

  const cw25to08 = await request(server, '/v1/crosswalk?from=nic2025&code=4772');
  assert.equal(cw25to08.status, 200);
  assert.deepEqual(
    cw25to08.json.data.mappings.map((m) => m.nic2008_class),
    ['4772', '4789', '4791', '4799'],
  );

  const cwSub6 = await request(server, '/v1/crosswalk?from=nic2025&code=011101');
  assert.equal(cwSub6.status, 200);
  assert.equal(cwSub6.json.data.resolved_via_class, '0111');
  assert.equal(cwSub6.json.data.mappings[0].nic2008_class, '0111');

  const cw08to25 = await request(server, '/v1/crosswalk?from=nic2008&code=2610');
  assert.equal(cw08to25.status, 200);
  assert.deepEqual(
    cw08to25.json.data.mappings.map((m) => m.nic2025_class),
    ['2611', '2619'],
  );
  assert.ok(cw08to25.json.data.mappings[0].subclasses.length >= 1);

  // /v1/sections & /v1/meta
  const sectionsRes = await request(server, '/v1/sections');
  assert.equal(sectionsRes.status, 200);
  assert.equal(sectionsRes.json.data.length, 22);

  const metaRes = await request(server, '/v1/meta');
  assert.equal(metaRes.status, 200);
  assert.equal(metaRes.json.data.counts.nic2025.classes, 463);
  assert.equal(metaRes.json.data.counts.nic2008.total_codes, 2049);

  // Unknown /v1 and /v1/* routes return JSON 404 even with Accept: text/html
  for (const p of ['/v1', '/v1/does-not-exist']) {
    const unknownV1 = await request(server, p, { Accept: 'text/html' });
    assert.equal(unknownV1.status, 404);
    assert.equal(unknownV1.json.success, false);
    assert.equal(unknownV1.json.error.code, 'NOT_FOUND');
  }

  // Manifest + DocsPage route parity
  const manifest = JSON.parse(await fs.readFile(path.join(projectDir, 'api.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 1);
  assert.equal(manifest.slug, 'india-nic-2025');
  const docsSrc = await fs.readFile(path.join(projectDir, 'frontend', 'src', 'pages', 'DocsPage.jsx'), 'utf8');
  const expectedApiRoutes = [
    '/health',
    '/v1/nic2025?q=wheat&level=6',
    '/v1/nic2025/011101',
    '/v1/nic2008?q=wheat&level=5',
    '/v1/nic2008/2610',
    '/v1/crosswalk?from=nic2008&code=2610',
    '/v1/sections',
    '/v1/meta',
  ];
  for (const routePath of expectedApiRoutes) {
    const basePath = routePath.split('?')[0].replace(/\/(011101|2610)$/, '/:code');
    assert.ok(docsSrc.includes(basePath), `DocsPage.jsx missing ${basePath}`);
    const res = await request(server, routePath);
    assert.equal(res.status, 200, `API route ${routePath} failed with ${res.status}`);
  }
  for (const route of manifest.routes.filter((r) => r.kind === 'api')) {
    const res = await request(server, route.path);
    assert.equal(res.status, 200, `manifest route ${route.path} failed with ${res.status}`);
  }
});

test('Rate limiter returns 429 RATE_LIMITED envelope once limit exceeded', async (t) => {
  const { app } = createApp({ rateLimitMax: 2, quiet: true });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  assert.equal((await request(server, '/health')).status, 200);
  assert.equal((await request(server, '/health')).status, 200);
  const limited = await request(server, '/health');
  assert.equal(limited.status, 429);
  assert.equal(limited.json.success, false);
  assert.equal(limited.json.error.code, 'RATE_LIMITED');
});
