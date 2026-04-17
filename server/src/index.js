/*
 * Network Sniffer Backend
 *
 *   POST /ingest    accept packet from C engine
 *   GET  /packets   return latest snapshot (up to 1000)
 *   GET  /stats     return rolling stats
 *   POST /clear     wipe in-memory state
 *
 * Real-time fanout via Socket.IO event "packet".
 */

const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const RingBuffer = require('./ringBuffer');
const Stats = require('./stats');
const { validatePacket } = require('./validate');

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;
const CAPACITY = 1000;

const app = express();
app.use(cors());
app.use(express.json({ limit: '64kb' }));

const buffer = new RingBuffer(CAPACITY);
const stats = new Stats();

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

let nextId = 1;

app.post('/ingest', (req, res) => {
  const err = validatePacket(req.body);
  if (err) return res.status(400).json({ error: err });

  const packet = { id: nextId++, ...req.body };
  buffer.push(packet);
  stats.record(packet);
  io.emit('packet', packet);
  res.status(204).end();
});

app.get('/packets', (_req, res) => {
  res.json({ packets: buffer.toArray(), capacity: CAPACITY });
});

app.get('/stats', (_req, res) => {
  res.json(stats.snapshot());
});

app.post('/clear', (_req, res) => {
  buffer.clear();
  stats.reset();
  io.emit('cleared');
  res.status(204).end();
});

app.get('/health', (_req, res) => res.json({ ok: true, count: buffer.size }));

io.on('connection', (socket) => {
  socket.emit('snapshot', { packets: buffer.toArray(), stats: stats.snapshot() });
});

setInterval(() => io.emit('stats', stats.snapshot()), 1000);

server.listen(PORT, () => {
  console.log(`[server] listening on http://127.0.0.1:${PORT}`);
});
