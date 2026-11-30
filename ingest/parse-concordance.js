const MAPPING_TOKEN_RE = /^(\d{4})(\(p\))?$/i;
const ROW_START_RE = /^(\d{4})\s+(.+)$/;
const PAGE_NUM_RE = /^\d{3}$/;

function parseMappingExpression(raw) {
  const compact = String(raw ?? '').replace(/\s+/g, '');
  if (!compact) throw new Error('Empty NIC concordance mapping expression');
  const tokens = compact.split('+');
  const mappings = [];
  for (const token of tokens) {
    const match = token.match(MAPPING_TOKEN_RE);
    if (!match) {
      throw new Error(`Invalid NIC-2008 concordance token "${token}" in "${raw}"`);
    }
    mappings.push({
      nic2008_class: match[1],
      is_partial: Boolean(match[2]),
    });
  }
  return { raw_mapping: compact, mappings };
}

function splitPageColumns(pageText) {
  const lines = pageText.split(/\r?\n/);
  let splitX = null;
  let headerIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const matches = [...lines[i].matchAll(/NIC\s+2025/g)];
    if (matches.length >= 2) {
      splitX = matches[1].index - 2;
      headerIdx = i;
      break;
    }
  }
  if (splitX === null) return [];

  let bodyStart = headerIdx + 1;
  while (
    bodyStart < lines.length &&
    (!lines[bodyStart].trim() || (/\bCode\b/.test(lines[bodyStart]) && !/^\s*\d{4}\b/.test(lines[bodyStart])))
  ) {
    bodyStart++;
  }

  const bodyLines = lines.slice(bodyStart);
  return [
    bodyLines.map((ln) => ln.slice(0, splitX).trim()),
    bodyLines.map((ln) => ln.slice(splitX).trim()),
  ];
}

export function parseConcordanceText(text) {
  const pages = String(text ?? '').split('\f');
  const rawEntries = [];

  for (const page of pages) {
    const columns = splitPageColumns(page);
    for (const colLines of columns) {
      for (const line of colLines) {
        if (!line || line === 'Code' || PAGE_NUM_RE.test(line)) continue;
        const match = line.match(ROW_START_RE);
        if (match) {
          rawEntries.push({ nic2025_class: match[1], raw: match[2].trim() });
        } else if (rawEntries.length > 0) {
          rawEntries[rawEntries.length - 1].raw += line;
        }
      }
    }
  }

  if (rawEntries.length === 0) {
    throw new Error('No concordance rows parsed from PDF text');
  }

  const seen = new Set();
  return rawEntries.map((entry) => {
    if (seen.has(entry.nic2025_class)) {
      throw new Error(`Duplicate NIC-2025 concordance row for class ${entry.nic2025_class}`);
    }
    seen.add(entry.nic2025_class);
    const parsed = parseMappingExpression(entry.raw);
    return {
      nic2025_class: entry.nic2025_class,
      raw_mapping: parsed.raw_mapping,
      mappings: parsed.mappings,
    };
  });
}

export function buildCrosswalkIndex(entries) {
  const nic2025_to_nic2008 = {};
  const nic2008_to_nic2025 = {};

  for (const entry of entries) {
    nic2025_to_nic2008[entry.nic2025_class] = {
      raw_mapping: entry.raw_mapping,
      mappings: entry.mappings,
    };
    for (const m of entry.mappings) {
      if (!nic2008_to_nic2025[m.nic2008_class]) {
        nic2008_to_nic2025[m.nic2008_class] = { mappings: [] };
      }
      nic2008_to_nic2025[m.nic2008_class].mappings.push({
        nic2025_class: entry.nic2025_class,
        is_partial: m.is_partial,
        raw_mapping: entry.raw_mapping,
      });
    }
  }

  return { nic2025_to_nic2008, nic2008_to_nic2025 };
}
