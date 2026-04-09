/*
 * Network Sniffer Backend (scaffold)
 *
 * Minimal Express server. Endpoints will fill in as the rest of the
 * pipeline lands.
 *
 *   GET /health    liveness
 *   GET /packets   placeholder, returns empty list for now
 */

const express = require('express');
const cors = require('cors');

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;

const app = express();
app.use(cors());
app.use(express.json({ limit: '64kb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));

app.get('/packets', (_req, res) => {
  res.json({ packets: [], capacity: 1000 });
});

app.listen(PORT, () => {
  console.log(`[server] listening on http://127.0.0.1:${PORT}`);
});
