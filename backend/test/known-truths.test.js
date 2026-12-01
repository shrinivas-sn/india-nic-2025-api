import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

async function getJson(server, path) {
  const { port } = server.address();
  const res = await fetch(`http://127.0.0.1:${port}${path}`);
  return { status: res.status, json: await res.json() };
}

describe('known-truths (independent secondary sources)', () => {
  let server;

  before(async () => {
    const { app } = createApp({ rateLimit: false, quiet: true });
    server = app.listen(0, '127.0.0.1');
    await new Promise((r) => server.once('listening', r));
  });

  after(async () => {
    await new Promise((r) => server.close(r));
  });

  // Source: https://unstats.un.org/unsd/classifications/Econ/Download/In%20Text/ISIC_Rev_5_english_structure.csv
  // Quote: "\"A\",\"Agriculture, forestry and fishing\""
  it('Section A is Agriculture, forestry and fishing', async () => {
    const { status, json } = await getJson(server, '/v1/sections');
    assert.equal(status, 200);
    const secA = json.data.find((s) => s.code === 'A');
    assert.ok(secA);
    assert.match(secA.description, /agriculture, forestry and fishing/i);
  });

  // Source: https://unstats.un.org/unsd/classifications/Econ/Download/In%20Text/ISIC_Rev_5_english_structure.csv
  // Quote: "\"0112\",\"Growing of rice\""
  it('Class 0112 is Growing of rice', async () => {
    const { status, json } = await getJson(server, '/v1/nic2025/0112');
    assert.equal(status, 200);
    assert.match(json.data.description, /growing of rice/i);
  });

  // Source: https://unstats.un.org/unsd/classifications/Econ/Download/In%20Text/ISIC_Rev_5_english_structure.csv
  // Quote: "\"1071\",\"Manufacture of bakery products\""
  it('Class 1071 is Manufacture of bakery products', async () => {
    const { status, json } = await getJson(server, '/v1/nic2025/1071');
    assert.equal(status, 200);
    assert.match(json.data.description, /manufacture of bakery products/i);
  });

  // Source: https://unstats.un.org/unsd/classifications/Econ/Download/In%20Text/ISIC_Rev_5_english_structure.csv
  // Quote: "\"4711\",\"Non-specialized retail sale with food, beverages or tobacco predominating\""
  it('Class 4711 is Non-specialized retail sale with food, beverages or tobacco predominating', async () => {
    const { status, json } = await getJson(server, '/v1/nic2025/4711');
    assert.equal(status, 200);
    assert.match(json.data.description, /non-speciali[sz]ed retail sale/i);
  });

  // Source: https://unstats.un.org/unsd/classifications/Econ/Download/In%20Text/ISIC_Rev_5_english_structure.csv
  // Quote: "\"8610\",\"Hospital activities\""
  it('Class 8610 is Hospital activities', async () => {
    const { status, json } = await getJson(server, '/v1/nic2025/8610');
    assert.equal(status, 200);
    assert.match(json.data.description, /hospital activities/i);
  });
});
