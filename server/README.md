# Server (Node.js + Express + Socket.IO)

In-memory ingest layer. Accepts packets from the C sniffer, keeps the latest
1000 in a ring buffer, and broadcasts each one over a WebSocket so the
Electron UI can render it instantly. No database.

## Run

```bash
npm install
npm start          # listens on http://127.0.0.1:4000
```

## HTTP

| Method | Path      | Purpose                          |
| ------ | --------- | -------------------------------- |
| POST   | /ingest   | C engine pushes a packet         |
| GET    | /packets  | Snapshot of buffer (latest 1000) |
| GET    | /stats    | Counters + packets/sec           |
| POST   | /clear    | Reset buffer + stats             |
| GET    | /health   | Liveness                         |

## WebSocket events

- `snapshot` — sent on connect: `{ packets, stats }`
- `packet`   — every new packet
- `stats`    — rolling stats, every 1s
- `cleared`  — buffer was wiped
