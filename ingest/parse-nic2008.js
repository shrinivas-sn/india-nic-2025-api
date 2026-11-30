const CODE_RE = /^\d{2,5}$/;
const LEVEL_NAMES = {
  2: 'Division',
  3: 'Group',
  4: 'Class',
  5: 'Sub-Class',
};

function cleanText(value) {
  return String(value ?? '')
    .replace(/\r\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseNic2008Rows(rows) {
  if (!Array.isArray(rows) || rows.length < 2) {
    throw new Error('NIC-2008 sheet is empty or missing header row');
  }

  const header = rows[0];
  if (cleanText(header.A) !== 'niccode' || cleanText(header.B) !== 'nicdesc') {
    throw new Error(`Unexpected NIC-2008 header columns: ${JSON.stringify(header)}`);
  }

  const records = [];
  for (let idx = 1; idx < rows.length; idx++) {
    const code = cleanText(rows[idx].A);
    const description = cleanText(rows[idx].B);
    if (!code && !description) continue;
    if (!CODE_RE.test(code) || !description) {
      throw new Error(`Unexpected NIC-2008 row ${idx + 1}: ${JSON.stringify(rows[idx])}`);
    }

    const level = code.length;
    const parentCode = level > 2 ? code.slice(0, level - 1) : null;
    records.push({
      code,
      level,
      level_name: LEVEL_NAMES[level],
      description,
      division: code.slice(0, 2),
      group: level >= 3 ? code.slice(0, 3) : null,
      class_code: level >= 4 ? code.slice(0, 4) : null,
      parent_code: parentCode,
    });
  }

  return records;
}
