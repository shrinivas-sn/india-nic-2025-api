import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultDataDir = fileURLToPath(new URL('../../data/nic', import.meta.url));
const VALID_LEVELS_25 = new Set([2, 3, 4, 6]);
const VALID_LEVELS_08 = new Set([2, 3, 4, 5]);
const VALID_CROSSWALK_SOURCES = ['nic2008', 'nic2025'];

export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function singleParam(val, name) {
  if (val === undefined) return undefined;
  if (Array.isArray(val)) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must not be repeated.`);
  }
  const s = String(val).trim();
  return s === '' ? undefined : s;
}

function parseLimitOffset(query) {
  const rawLimit = singleParam(query.limit, 'limit');
  const rawOffset = singleParam(query.offset, 'offset');
  let limit = 50;
  let offset = 0;

  if (rawLimit !== undefined) {
    if (!/^\d+$/.test(rawLimit)) {
      throw new ApiError(400, 'INVALID_PARAM', "Parameter 'limit' must be a positive integer between 1 and 100.");
    }
    limit = Number(rawLimit);
    if (limit < 1 || limit > 100) {
      throw new ApiError(400, 'INVALID_PARAM', "Parameter 'limit' must be between 1 and 100.");
    }
  }

  if (rawOffset !== undefined) {
    if (!/^\d+$/.test(rawOffset)) {
      throw new ApiError(400, 'INVALID_PARAM', "Parameter 'offset' must be a non-negative integer.");
    }
    offset = Number(rawOffset);
  }

  return { limit, offset };
}

export class NicService {
  constructor({ dataDir = defaultDataDir } = {}) {
    this.dataDir = dataDir;
    this.nic2025 = readJson(path.join(dataDir, 'nic2025.json'));
    this.nic2008 = readJson(path.join(dataDir, 'nic2008.json'));
    this.crosswalkData = readJson(path.join(dataDir, 'crosswalk.json'));
    this.sections = readJson(path.join(dataDir, 'sections.json'));
    this.meta = readJson(path.join(dataDir, 'meta.json'));

    this.sectionMap = new Map(this.sections.map((s) => [s.code, s]));
    this.nic2025Map = new Map(this.nic2025.map((r) => [r.code, r]));
    this.nic2008Map = new Map(this.nic2008.map((r) => [r.code, r]));

    this.divisionSet = new Set(this.nic2025.filter((r) => r.level === 2).map((r) => r.code));
    this.nic2025Children = new Map();
    for (const r of this.nic2025) {
      if (!this.nic2025Children.has(r.parent_code)) this.nic2025Children.set(r.parent_code, []);
      this.nic2025Children.get(r.parent_code).push({
        code: r.code,
        level: r.level,
        level_name: r.level_name,
        description: r.description,
      });
    }

    this.nic2008Children = new Map();
    for (const r of this.nic2008) {
      const parent = r.parent_code || 'ROOT';
      if (!this.nic2008Children.has(parent)) this.nic2008Children.set(parent, []);
      this.nic2008Children.get(parent).push({
        code: r.code,
        level: r.level,
        level_name: r.level_name,
        description: r.description,
      });
    }
  }

  coverage() {
    return this.meta.counts;
  }

  provenance() {
    return {
      dataset: this.meta.dataset,
      standard_alignment: this.meta.standard_alignment,
      published_date: this.meta.published_date,
      fetched_at: this.meta.fetched_at,
      copyright_policy_url: this.meta.copyright_policy_url,
      attribution: this.meta.attribution,
      disclaimer: this.meta.disclaimer,
      sources: this.meta.sources,
      counts: this.meta.counts,
    };
  }

  listSections() {
    return this.sections;
  }

  queryNic2025(query = {}) {
    const q = singleParam(query.q, 'q');
    const sectionRaw = singleParam(query.section, 'section');
    const divisionRaw = singleParam(query.division, 'division');
    const levelRaw = singleParam(query.level, 'level');
    const { limit, offset } = parseLimitOffset(query);

    let section;
    if (sectionRaw !== undefined) {
      section = sectionRaw.toUpperCase();
      if (!this.sectionMap.has(section)) {
        const valid = [...this.sectionMap.keys()].join(', ');
        throw new ApiError(404, 'UNKNOWN_SECTION', `Unknown NIC-2025 section '${sectionRaw}'. Valid sections: ${valid}.`);
      }
    }

    let division;
    if (divisionRaw !== undefined) {
      if (!/^\d{2}$/.test(divisionRaw)) {
        throw new ApiError(400, 'INVALID_PARAM', "Parameter 'division' must be a 2-digit division code (e.g. '01', '62').");
      }
      if (!this.divisionSet.has(divisionRaw)) {
        const valid = [...this.divisionSet].slice(0, 20).join(', ');
        throw new ApiError(
          404,
          'UNKNOWN_DIVISION',
          `Unknown NIC-2025 division '${divisionRaw}'. Valid 2-digit divisions include: ${valid} (see GET /v1/sections for all 86).`,
        );
      }
      division = divisionRaw;
    }

    let level;
    if (levelRaw !== undefined) {
      if (!/^\d+$/.test(levelRaw) || !VALID_LEVELS_25.has(Number(levelRaw))) {
        throw new ApiError(400, 'INVALID_PARAM', "Parameter 'level' for NIC-2025 must be one of: 2, 3, 4, 6.");
      }
      level = Number(levelRaw);
    }

    const qLower = q ? q.toLowerCase() : null;
    const matched = this.nic2025.filter((item) => {
      if (section && item.section !== section) return false;
      if (division && item.division !== division) return false;
      if (level && item.level !== level) return false;
      if (qLower) {
        const hay = `${item.code} ${item.description} ${item.section_title} ${item.explanatory_note || ''}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });

    const items = matched.slice(offset, offset + limit);
    return {
      items,
      total_matched: matched.length,
      filters: {
        ...(q ? { q } : {}),
        ...(section ? { section } : {}),
        ...(division ? { division } : {}),
        ...(level ? { level } : {}),
        limit,
        offset,
      },
    };
  }

  #enrichNic2025Crosswalk(classCode) {
    if (!classCode) return null;
    const entry = this.crosswalkData.nic2025_to_nic2008[classCode];
    if (!entry) return null;
    return {
      raw_mapping: entry.raw_mapping,
      mappings: entry.mappings.map((m) => {
        const target = this.nic2008Map.get(m.nic2008_class);
        return {
          nic2008_class: m.nic2008_class,
          is_partial: m.is_partial,
          description: target ? target.description : null,
          subclasses: this.nic2008Children.get(m.nic2008_class) || [],
        };
      }),
    };
  }

  #enrichNic2008Crosswalk(classCode) {
    if (!classCode) return null;
    const entry = this.crosswalkData.nic2008_to_nic2025[classCode];
    if (!entry) return { mappings: [] };
    return {
      mappings: entry.mappings.map((m) => {
        const target = this.nic2025Map.get(m.nic2025_class);
        return {
          nic2025_class: m.nic2025_class,
          is_partial: m.is_partial,
          raw_mapping: m.raw_mapping,
          description: target ? target.description : null,
          section: target ? target.section : null,
          subclasses: this.nic2025Children.get(m.nic2025_class) || [],
        };
      }),
    };
  }

  getNic2025(rawCode) {
    const code = String(rawCode ?? '').trim().toUpperCase();
    if (/^[A-Z]$/.test(code)) {
      const sec = this.sectionMap.get(code);
      if (!sec) {
        const valid = [...this.sectionMap.keys()].join(', ');
        throw new ApiError(404, 'NOT_FOUND', `NIC-2025 section '${code}' not found. Valid sections: ${valid}.`);
      }
      return {
        code: sec.code,
        level: 1,
        level_name: 'Section',
        description: sec.description,
        counts: sec.counts,
        children: this.nic2025Children.get(sec.code) || [],
      };
    }

    if (!/^\d{2,6}$/.test(code) || ![2, 3, 4, 6].includes(code.length)) {
      throw new ApiError(
        400,
        'INVALID_CODE',
        `Invalid NIC-2025 code '${rawCode}'. Expected Section letter (A-V) or 2, 3, 4, or 6-digit code.`,
      );
    }

    const record = this.nic2025Map.get(code);
    if (!record) {
      throw new ApiError(404, 'NOT_FOUND', `NIC-2025 code '${code}' not found.`);
    }

    const sec = this.sectionMap.get(record.section);
    const div = this.nic2025Map.get(record.division);
    const grp = record.group ? this.nic2025Map.get(record.group) : null;
    const cls = record.class_code ? this.nic2025Map.get(record.class_code) : null;

    return {
      ...record,
      ...(record.level === 6 && cls?.explanatory_note ? { class_explanatory_note: cls.explanatory_note } : {}),
      hierarchy: {
        section: sec ? { code: sec.code, description: sec.description } : null,
        division: div ? { code: div.code, description: div.description } : null,
        group: grp ? { code: grp.code, description: grp.description } : null,
        class: cls ? { code: cls.code, description: cls.description } : null,
      },
      children: this.nic2025Children.get(code) || [],
      crosswalk: record.class_code ? this.#enrichNic2025Crosswalk(record.class_code) : null,
    };
  }

  queryNic2008(query = {}) {
    const q = singleParam(query.q, 'q');
    const levelRaw = singleParam(query.level, 'level');
    const { limit, offset } = parseLimitOffset(query);

    let level;
    if (levelRaw !== undefined) {
      if (!/^\d+$/.test(levelRaw) || !VALID_LEVELS_08.has(Number(levelRaw))) {
        throw new ApiError(400, 'INVALID_PARAM', "Parameter 'level' for NIC-2008 must be one of: 2, 3, 4, 5.");
      }
      level = Number(levelRaw);
    }

    const qLower = q ? q.toLowerCase() : null;
    const matched = this.nic2008.filter((item) => {
      if (level && item.level !== level) return false;
      if (qLower) {
        if (!item.code.includes(qLower) && !item.description.toLowerCase().includes(qLower)) return false;
      }
      return true;
    });

    return {
      items: matched.slice(offset, offset + limit),
      total_matched: matched.length,
      filters: {
        ...(q ? { q } : {}),
        ...(level ? { level } : {}),
        limit,
        offset,
      },
    };
  }

  getNic2008(rawCode) {
    const code = String(rawCode ?? '').trim();
    if (!/^\d{2,5}$/.test(code)) {
      throw new ApiError(400, 'INVALID_CODE', `Invalid NIC-2008 code '${rawCode}'. Expected a 2, 3, 4, or 5-digit code.`);
    }
    const record = this.nic2008Map.get(code);
    if (!record) {
      throw new ApiError(404, 'NOT_FOUND', `NIC-2008 code '${code}' not found.`);
    }

    const div = this.nic2008Map.get(record.division);
    const grp = record.group ? this.nic2008Map.get(record.group) : null;
    const cls = record.class_code ? this.nic2008Map.get(record.class_code) : null;

    return {
      ...record,
      hierarchy: {
        division: div ? { code: div.code, description: div.description } : null,
        group: grp ? { code: grp.code, description: grp.description } : null,
        class: cls ? { code: cls.code, description: cls.description } : null,
      },
      children: this.nic2008Children.get(code) || [],
      crosswalk: record.class_code ? this.#enrichNic2008Crosswalk(record.class_code) : null,
    };
  }

  crosswalk(query = {}) {
    const fromRaw = singleParam(query.from, 'from');
    const codeRaw = singleParam(query.code, 'code');

    if (!fromRaw || !codeRaw) {
      throw new ApiError(
        400,
        'MISSING_PARAM',
        "Both 'from' (nic2008|nic2025) and 'code' query parameters are required. Example: /v1/crosswalk?from=nic2008&code=2610",
      );
    }

    const from = fromRaw.toLowerCase();
    if (!VALID_CROSSWALK_SOURCES.includes(from)) {
      throw new ApiError(
        404,
        'INVALID_SOURCE',
        `Unknown crosswalk source '${fromRaw}'. Valid values: ${VALID_CROSSWALK_SOURCES.join(', ')}.`,
      );
    }

    if (from === 'nic2025') {
      if (!/^\d{4}$|^\d{6}$/.test(codeRaw)) {
        throw new ApiError(
          400,
          'INVALID_PARAM',
          `Invalid NIC-2025 code '${codeRaw}' for crosswalk. Concordance operates on 4-digit Classes (or 6-digit Sub-Classes resolved via their 4-digit Class).`,
        );
      }
      const sourceRecord = this.nic2025Map.get(codeRaw);
      if (!sourceRecord) {
        throw new ApiError(404, 'NOT_FOUND', `NIC-2025 code '${codeRaw}' not found.`);
      }
      const classCode = codeRaw.slice(0, 4);
      const cw = this.#enrichNic2025Crosswalk(classCode);
      return {
        from: 'nic2025',
        to: 'nic2008',
        queried_code: codeRaw,
        resolved_via_class: codeRaw.length === 6 ? classCode : null,
        source_record: {
          code: sourceRecord.code,
          level: sourceRecord.level,
          level_name: sourceRecord.level_name,
          description: sourceRecord.description,
          section: sourceRecord.section,
        },
        raw_mapping: cw?.raw_mapping ?? null,
        mappings: cw?.mappings ?? [],
      };
    }

    if (!/^\d{4,5}$/.test(codeRaw)) {
      throw new ApiError(
        400,
        'INVALID_PARAM',
        `Invalid NIC-2008 code '${codeRaw}' for crosswalk. Concordance operates on 4-digit Classes (or 5-digit Sub-Classes resolved via their 4-digit Class).`,
      );
    }
    const sourceRecord = this.nic2008Map.get(codeRaw);
    if (!sourceRecord) {
      throw new ApiError(404, 'NOT_FOUND', `NIC-2008 code '${codeRaw}' not found.`);
    }
    const classCode = codeRaw.slice(0, 4);
    const cw = this.#enrichNic2008Crosswalk(classCode);
    return {
      from: 'nic2008',
      to: 'nic2025',
      queried_code: codeRaw,
      resolved_via_class: codeRaw.length === 5 ? classCode : null,
      source_record: {
        code: sourceRecord.code,
        level: sourceRecord.level,
        level_name: sourceRecord.level_name,
        description: sourceRecord.description,
      },
      mappings: cw.mappings,
    };
  }
}
