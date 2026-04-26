# Network Packet Sniffer

A learning-focused, end-to-end packet sniffer system. A C engine captures and
parses live traffic, a Node.js backend buffers and streams it, and an Electron
desktop UI renders it in real time. Memory-only — no database.

## Architecture

```
 ┌────────────────────┐    HTTP POST       ┌──────────────────────┐
 │   C Sniffer (libpcap) │  /ingest         │  Node.js Backend      │
 │   - capture           ├─────────────────▶│  - express + socket.io│
 │   - parse Eth/IP/L4   │                  │  - ring buffer (1000) │
 │   - emit JSON         │                  │  - rolling stats      │
 └────────────────────┘                     └──────────┬───────────┘
                                                       │ WebSocket
                                                       ▼
                                            ┌──────────────────────┐
                                            │  Electron Desktop UI  │
                                            │  - live table         │
                                            │  - details panel      │
                                            │  - stats + filters    │
                                            └──────────────────────┘
```

## Repo layout

```
network-sniffer/
├── sniffer/      C engine — libpcap capture, JSON formatter, HTTP poster
├── server/       Node.js backend — Express + Socket.IO + ring buffer
└── desktop/      Electron UI — live table, details, stats, filters
```

## Setup

### 1. Backend

```bash
cd server
npm install
npm start            # http://127.0.0.1:4000
```

### 2. Desktop UI

```bash
cd desktop
npm install
npm start
```

### 3. Sniffer engine

Live (requires libpcap + root):

```bash
cd sniffer
sudo apt install libpcap-dev
make
sudo ./sniffer            # auto-pick interface
sudo ./sniffer eth0       # named interface
```

No root / no real traffic? Use mock mode:

```bash
./sniffer --mock
```

## Packet schema

Every packet flowing through the system is a JSON object with the same shape:

```json
{
  "timestamp": "2026-04-12T10:21:33.412Z",
  "protocol":  "TCP",
  "src_ip":    "192.168.1.10",
  "dest_ip":   "8.8.8.8",
  "src_port":  54221,
  "dest_port": 443,
  "info":      "seq=... ack=... win=... flags=0x18"
}
```

## Backend API

| Method | Path     | Purpose                           |
| ------ | -------- | --------------------------------- |
| POST   | /ingest  | C engine pushes a packet here     |
| GET    | /packets | Snapshot of latest 1000 packets   |
| GET    | /stats   | Counters + packets-per-second     |
| POST   | /clear   | Reset buffer + stats              |
| GET    | /health  | Liveness                          |

WebSocket events: `snapshot` (on connect), `packet` (per packet),
`stats` (every 1s), `cleared`.

## Features

- Live capture of IPv4 over Ethernet (TCP / UDP / ICMP)
- Lightweight protocol classification (DNS / HTTP / HTTPS via well-known ports)
- In-memory ring buffer, capped at 1000 packets
- Real-time WebSocket fanout
- Desktop UI: table view, details panel, stats bar, protocol/port/IP filters,
  pause/resume and clear controls
- Mock mode for development without privileges

## Usage tips

- Start the backend first, then the desktop UI, then the sniffer.
- Use the **Pause** button when scrolling is too fast to read — the buffer
  keeps filling in the background.
- The **Clear** button wipes both client and server state.
- Filters compose: protocol + port + partial-IP-match all apply together.

## Future improvements

- DNS query/response parsing (decode names from UDP/53 payloads)
- HTTP request line parsing (method, host, path)
- ARP spoof detection (MAC→IP map drift over time)
- Persistent capture: write a `.pcap` from the C engine for offline analysis
- BPF filter support (`-f "tcp port 443"`) wired through to `pcap_compile`
- Per-flow grouping in the UI (5-tuple rollups)
- Geo-IP enrichment for external destinations
- Authentication on `/ingest` if the backend is exposed beyond localhost

## Design principles

- **Modular** — three boundaries with one wire format between them.
- **Real-time** — no polling on the UI side; everything is event-driven.
- **Memory-only** — the system is a live observation tool, not a logger.
- **Separation of concerns** — capture vs. transport vs. presentation.
