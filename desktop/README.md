# Desktop (Electron)

Desktop UI for the live packet feed. Connects to the backend via WebSocket,
renders the table, details panel, stats bar, and filter controls.

## Run

```bash
npm install
npm start
```

Override the backend URL:

```bash
SNIFFER_BACKEND=http://192.168.1.50:4000 npm start
```

## Layout

```
┌──────── topbar (status + filters + pause/clear) ────────┐
│ stats: total | pps | TCP | UDP | DNS | ICMP | buffer    │
├─────────── packet table (live) ──────┬─── details ──────┤
│                                      │                  │
└──────────────────────────────────────┴──────────────────┘
```
