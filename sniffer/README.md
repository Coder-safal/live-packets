# Sniffer (C engine)

Captures network packets via libpcap, parses L2/L3/L4 headers, and POSTs
JSON packet records to the Node.js backend at `127.0.0.1:4000/ingest`.

## Build

```bash
sudo apt install libpcap-dev
make
```

## Run

Live capture (requires root):
```bash
sudo ./sniffer            # auto-pick first device
sudo ./sniffer eth0       # specific interface
```

Mock mode (no privileges, generates synthetic packets for UI development):
```bash
./sniffer --mock
```

## Output schema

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
