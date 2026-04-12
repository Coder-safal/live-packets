/*
 * Network Sniffer Backend
 *
 *   POST /ingest   accept packet from C engine, validate, store in ring buffer
 *   GET  /packets  return latest snapshot (up to 1000)
 *   GET  /health   liveness
 */

const express = require('express');
const cors = require('cors');

const RingBuffer = require('./ringBuffer');
const { validatePacket } = require('./validate');

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;
const CAPACITY = 1000;

const app = express();
app.use(cors());
app.use(express.json({ limit: '64kb' }));

const buffer = new RingBuffer(CAPACITY);
let nextId = 1;

app.post('/ingest', (req, res) => {
  const err = validatePacket(req.body);
  if (err) return res.status(400).json({ error: err });

  const packet = { id: nextId++, ...req.body };
  buffer.push(packet);
  res.status(204).end();
});

app.get('/packets', (_req, res) => {
  res.json({ packets: buffer.toArray(), capacity: CAPACITY });
});

app.get('/health', (_req, res) => res.json({ ok: true, count: buffer.size }));

app.listen(PORT, () => {
  console.log(`[server] listening on http://127.0.0.1:${PORT}`);
});
