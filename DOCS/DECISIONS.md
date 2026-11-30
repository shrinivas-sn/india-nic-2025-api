# Decisions Log

Decisions for `india-nic-2025-api`. Written before the code that follows them.

## 2026-11-30 — Scaffold & Hub Conventions

- **Project location:** `E:\OSC\api-projects\projects\india-nic-2025-api\` (slug `india-nic-2025`), standalone git repo on `main`, matching sibling repos (`india-gi-tags-api`, `india-petroleum-api`, `ev-charging-stations-api`, `gst-hsn-sac-api`) inside the consolidated `E:\OSC\api-projects\` hub.
- **Tech stack:** Node.js >=22 + Express 5 (`"type": "module"`), `cors`, `express-rate-limit`, React 18 + Vite 5 + `react-router-dom@^6.28.0` per `CONVENTIONS.md` and `SEO-AND-INDEXING-GUIDE.md`.
