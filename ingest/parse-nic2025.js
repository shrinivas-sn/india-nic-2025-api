const SECTION_RE = /^SECTION\s+([A-V])\s*:\s*(.+)$/i;
const DIVISION_RE = /^DIVISION\s+(\d{2})\s*:\s*(.+)$/i;
const GROUP_RE = /^\d{3}$/;
const CLASS_RE = /^\d{4}$/;
const SUBCLASS_RE = /^\d{6}$/;

function cleanText(value) {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function parseNic2025Rows(rows) {
  if (!Array.isArray(rows) || rows.length < 2) {
    throw new Error('NIC-2025 sheet is empty or missing header row');
  }

  const header = rows[0];
  if (
    cleanText(header.A) !== 'Group' ||
    cleanText(header.B) !== 'Class' ||
    cleanText(header.C) !== 'Sub-Class' ||
    cleanText(header.D) !== 'Description'
  ) {
    throw new Error(`Unexpected NIC-2025 header columns: ${JSON.stringify(header)}`);
  }

  const sections = [];
  const records = [];
  let currentSection = null;
  let currentDivision = null;
  let currentGroup = null;
  let currentClass = null;

  for (let idx = 1; idx < rows.length; idx++) {
    const row = rows[idx];
    const colA = cleanText(row.A);
    const colB = cleanText(row.B);
    const colC = cleanText(row.C);
    const colD = cleanText(row.D);

    if (!colA && !colB && !colC && !colD) continue;

    const secMatch = colA.match(SECTION_RE);
    if (secMatch && !colB && !colC) {
      const code = secMatch[1].toUpperCase();
      const title = cleanText(secMatch[2]);
      currentSection = { code, description: title, divisions: [] };
      sections.push(currentSection);
      currentDivision = null;
      currentGroup = null;
      currentClass = null;
      continue;
    }

    const divMatch = colB.match(DIVISION_RE);
    if (divMatch && !colA && !colC) {
      if (!currentSection) throw new Error(`NIC-2025 row ${idx + 1}: Division ${divMatch[1]} appeared before Section`);
      const code = divMatch[1];
      const title = cleanText(divMatch[2]);
      currentDivision = {
        code,
        level: 2,
        level_name: 'Division',
        description: title,
        section: currentSection.code,
        section_title: currentSection.description,
        division: code,
        group: null,
        class_code: null,
        parent_code: currentSection.code,
        explanatory_note: null,
      };
      records.push(currentDivision);
      currentSection.divisions.push({ code, description: title });
      currentGroup = null;
      currentClass = null;
      continue;
    }

    if (GROUP_RE.test(colA) && !colB && !colC && colD) {
      if (!currentDivision) throw new Error(`NIC-2025 row ${idx + 1}: Group ${colA} appeared before Division`);
      currentGroup = {
        code: colA,
        level: 3,
        level_name: 'Group',
        description: colD,
        section: currentSection.code,
        section_title: currentSection.description,
        division: currentDivision.code,
        group: colA,
        class_code: null,
        parent_code: currentDivision.code,
        explanatory_note: null,
      };
      records.push(currentGroup);
      currentClass = null;
      continue;
    }

    if (!colA && CLASS_RE.test(colB) && !colC && colD) {
      if (!currentGroup) throw new Error(`NIC-2025 row ${idx + 1}: Class ${colB} appeared before Group`);
      currentClass = {
        code: colB,
        level: 4,
        level_name: 'Class',
        description: colD,
        section: currentSection.code,
        section_title: currentSection.description,
        division: currentDivision.code,
        group: currentGroup.code,
        class_code: colB,
        parent_code: currentGroup.code,
        explanatory_note: null,
      };
      records.push(currentClass);
      continue;
    }

    if (!colA && !colB && !colC && colD) {
      if (!currentClass) throw new Error(`NIC-2025 row ${idx + 1}: Explanatory note appeared without active Class`);
      currentClass.explanatory_note = currentClass.explanatory_note
        ? `${currentClass.explanatory_note}\n\n${colD}`
        : colD;
      continue;
    }

    if (!colA && !colB && SUBCLASS_RE.test(colC) && colD) {
      if (!currentClass) throw new Error(`NIC-2025 row ${idx + 1}: Sub-Class ${colC} appeared before Class`);
      records.push({
        code: colC,
        level: 6,
        level_name: 'Sub-Class',
        description: colD,
        section: currentSection.code,
        section_title: currentSection.description,
        division: currentDivision.code,
        group: currentGroup.code,
        class_code: currentClass.code,
        parent_code: currentClass.code,
        explanatory_note: null,
      });
      continue;
    }

    throw new Error(`Unexpected NIC-2025 row ${idx + 1}: ${JSON.stringify(row)}`);
  }

  return { records, sections };
}
