import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { ApiError, NicService } from './nic-service.js';

const NAME = 'India NIC-2025 Industry Classification & Crosswalk API (MoSPI)';
export const ATTRIBUTION_FALLBACK =
  'National Statistics Office (NSO), Ministry of Statistics and Programme Implementation (MoSPI), Government of India (mospi.gov.in) — GSDD 2026 Category A';

const ENDPOINTS = [
  'GET /health',
  'GET /v1/nic2025[?q=&section=&division=&level=2|3|4|6&limit=&offset=]',
  'GET /v1/nic2025/:code',
  'GET /v1/nic2008[?q=&level=2|3|4|5&limit=&offset=]',
  'GET /v1/nic2008/:code',
  'GET /v1/crosswalk?from=nic2008|nic2025&code=...',
  'GET /v1/sections',
  'GET /v1/meta',
];

const distDir = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
const PAGES = ['/', '/docs', '/playground', '/status', '/guides'];

export function createApp(options = {}) {
  const app = express();
  const nic = options.nicService ?? new NicService({ dataDir: options.dataDir });

  app.set('trust proxy', options.trustProxy ?? 1);
  app.disable('x-powered-by');
  app.use(cors({ origin: '*', methods: ['GET', 'HEAD', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Accept'] }));

  const limiter =
    options.rateLimit !== false
      ? rateLimit({
          windowMs: 15 * 60 * 1000,
          limit: options.rateLimitMax ?? 100,
          standardHeaders: false,
          legacyHeaders: false,
          handler: (req, res) =>
            res.set('Retry-After', String(Math.ceil((req.rateLimit.resetTime - Date.now()) / 1000))).status(429).json({
              success: false,
              error: {
                code: 'RATE_LIMITED',
                message: 'Too many requests. The limit is 100 requests per 15 minutes per IP address on each server instance.',
              },
            }),
        })
      : (req, res, next) => next();

  const ok = (res, data, meta = {}) => {
    const { fetched_at, attribution, disclaimer } = nic.meta;
    res.status(200).json({
      success: true,
      data,
      meta: {
        ...meta,
        attribution: attribution ?? ATTRIBUTION_FALLBACK,
        disclaimer,
        latest_fetched_at: fetched_at,
      },
    });
  };

  const info = (req, res) =>
    ok(res, {
      name: NAME,
      description:
        "Free, keyless REST API for India's National Industrial Classification 2025 (NIC-2025, 6-digit Sub-Classes), NIC-2008 hierarchy, and MoSPI's 4-digit concordance crosswalk.",
      coverage: nic.coverage(),
      endpoints: ENDPOINTS,
      rate_limit: '100 requests per 15 minutes per IP address, counted on each server instance',
      status: 'operational',
    });

  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir, { index: false }));
    const sendPage = (file) => (req, res, next) =>
      req.accepts(['json', 'html']) === 'html' ? res.sendFile(path.join(distDir, file)) : next();
    for (const page of PAGES) app.get(page, sendPage(page === '/' ? 'index.html' : `${page.slice(1)}/index.html`));
    app.get('/guides/:id', (req, res, next) =>
      req.accepts(['json', 'html']) === 'html' &&
      /^[a-z0-9-]+$/.test(req.params.id) &&
      fs.existsSync(path.join(distDir, 'guides', req.params.id, 'index.html'))
        ? res.sendFile(path.join(distDir, 'guides', req.params.id, 'index.html'))
        : next(),
    );
  }

  app.get('/', limiter, info);
  app.get('/health', limiter, info);

  const v1 = express.Router();
  v1.use(limiter);

  v1.get('/nic2025', (req, res) => {
    const result = nic.queryNic2025(req.query);
    ok(res, result.items, {
      count: result.items.length,
      total_matched: result.total_matched,
      ...result.filters,
    });
  });

  v1.get('/nic2025/:code', (req, res) => {
    const record = nic.getNic2025(req.params.code);
    ok(res, record, { count: 1 });
  });

  v1.get('/nic2008', (req, res) => {
    const result = nic.queryNic2008(req.query);
    ok(res, result.items, {
      count: result.items.length,
      total_matched: result.total_matched,
      ...result.filters,
    });
  });

  v1.get('/nic2008/:code', (req, res) => {
    const record = nic.getNic2008(req.params.code);
    ok(res, record, { count: 1 });
  });

  v1.get('/crosswalk', (req, res) => {
    const mapping = nic.crosswalk(req.query);
    ok(res, mapping, { count: mapping.mappings.length });
  });

  v1.get('/sections', (req, res) => {
    const sections = nic.listSections();
    ok(res, sections, { count: sections.length });
  });

  v1.get('/meta', (req, res) => {
    ok(res, nic.provenance(), { count: nic.nic2025.length });
  });

  app.use('/v1', v1);

  app.use((req, res) => {
    if (
      req.accepts(['json', 'html']) === 'html' &&
      req.path !== '/v1' &&
      !req.path.startsWith('/v1/') &&
      fs.existsSync(path.join(distDir, '404.html'))
    ) {
      return res.status(404).sendFile(path.join(distDir, '404.html'));
    }
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: `Route '${req.method} ${req.path}' not found. See GET /health for the endpoint list.` },
    });
  });

  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    if (err instanceof ApiError) {
      return res.status(err.status).json({
        success: false,
        error: { code: err.code, message: err.message, ...err.extra },
      });
    }
    if (!options.quiet) console.error(err);
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected internal server error occurred.' },
    });
  });

  return { app, nic };
}
