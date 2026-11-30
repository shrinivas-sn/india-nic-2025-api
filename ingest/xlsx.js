import fs from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';

const EOCD_SIG = 0x06054b50;
const CD_SIG = 0x02014b50;
const LFH_SIG = 0x04034b50;

function readZipEntries(buf) {
  let eocdOffset = -1;
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === EOCD_SIG) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Invalid XLSX/ZIP: End of central directory not found');

  const cdCount = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const entries = new Map();
  let ptr = cdOffset;

  for (let i = 0; i < cdCount; i++) {
    if (buf.readUInt32LE(ptr) !== CD_SIG) throw new Error('Invalid ZIP central directory header');
    const compression = buf.readUInt16LE(ptr + 10);
    const compressedSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const lfhOffset = buf.readUInt32LE(ptr + 42);
    const name = buf.subarray(ptr + 46, ptr + 46 + nameLen).toString('utf8');
    ptr += 46 + nameLen + extraLen + commentLen;

    if (buf.readUInt32LE(lfhOffset) !== LFH_SIG) throw new Error(`Invalid ZIP local file header for ${name}`);
    const lfhNameLen = buf.readUInt16LE(lfhOffset + 26);
    const lfhExtraLen = buf.readUInt16LE(lfhOffset + 28);
    const dataStart = lfhOffset + 30 + lfhNameLen + lfhExtraLen;
    const raw = buf.subarray(dataStart, dataStart + compressedSize);
    const content = compression === 0 ? raw : compression === 8 ? inflateRawSync(raw) : null;
    if (!content) throw new Error(`Unsupported ZIP compression method ${compression} for ${name}`);
    entries.set(name, content.toString('utf8'));
  }

  return entries;
}

const XML_NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeXml(text) {
  return String(text).replace(/&(#x[0-9a-f]+|#[0-9]+|amp|lt|gt|quot|apos);/gi, (full, ent) => {
    const low = ent.toLowerCase();
    if (low in XML_NAMED) return XML_NAMED[low];
    const cp = low.startsWith('#x') ? parseInt(low.slice(2), 16) : parseInt(low.slice(1), 10);
    return Number.isFinite(cp) && cp <= 0x10ffff ? String.fromCodePoint(cp) : full;
  });
}

function parseSharedStrings(xml) {
  if (!xml) return [];
  const strings = [];
  for (const [, inner] of xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
    const parts = [];
    for (const [, text] of inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) {
      parts.push(decodeXml(text));
    }
    strings.push(parts.join(''));
  }
  return strings;
}

function parseWorksheet(xml, sharedStrings) {
  const rows = [];
  for (const [, rowInner] of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const rowObj = {};
    for (const [, attrs, cellInner] of rowInner.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      if (!cellInner) continue;
      const refMatch = attrs.match(/\br="([A-Z]+)\d+"/);
      if (!refMatch) continue;
      const col = refMatch[1];
      const typeMatch = attrs.match(/\bt="([^"]+)"/);
      const type = typeMatch ? typeMatch[1] : '';

      let value = '';
      if (type === 'inlineStr') {
        const parts = [];
        for (const [, t] of cellInner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) parts.push(decodeXml(t));
        value = parts.join('');
      } else {
        const vMatch = cellInner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
        if (vMatch) {
          const rawVal = decodeXml(vMatch[1]);
          value = type === 's' ? (sharedStrings[Number(rawVal)] ?? '') : rawVal;
        }
      }
      rowObj[col] = value;
    }
    rows.push(rowObj);
  }
  return rows;
}

export async function readXlsxRows(filePath, sheetPath = 'xl/worksheets/sheet1.xml') {
  const buf = await fs.readFile(filePath);
  const entries = readZipEntries(buf);
  const sheetXml = entries.get(sheetPath);
  if (!sheetXml) throw new Error(`Worksheet ${sheetPath} not found in ${filePath}`);
  const sharedStrings = parseSharedStrings(entries.get('xl/sharedStrings.xml'));
  return parseWorksheet(sheetXml, sharedStrings);
}
