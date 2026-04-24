/*
 * Renderer logic.
 * Connects to the backend via WebSocket, renders the live packet table,
 * details panel, stats bar, and filter controls.
 */

const BACKEND = window.snifferConfig.backendUrl;

const els = {
  dot:        document.getElementById('conn-dot'),
  protoF:     document.getElementById('proto-filter'),
  portF:      document.getElementById('port-filter'),
  ipF:        document.getElementById('ip-filter'),
  pauseBtn:   document.getElementById('pause-btn'),
  clearBtn:   document.getElementById('clear-btn'),
  body:       document.getElementById('packets-body'),
  details:    document.getElementById('details-body'),
  sTotal:     document.getElementById('s-total'),
  sPps:       document.getElementById('s-pps'),
  sTcp:       document.getElementById('s-tcp'),
  sUdp:       document.getElementById('s-udp'),
  sDns:       document.getElementById('s-dns'),
  sIcmp:      document.getElementById('s-icmp'),
  sBuffer:    document.getElementById('s-buffer'),
};

const MAX_RENDERED = 1000;
let packets = [];
let selectedId = null;
let paused = false;

function passesFilter(p) {
  const proto = els.protoF.value;
  if (proto && p.protocol !== proto) return false;

  const port = els.portF.value;
  if (port) {
    const n = Number(port);
    if (p.src_port !== n && p.dest_port !== n) return false;
  }

  const ip = els.ipF.value.trim();
  if (ip && !p.src_ip.includes(ip) && !p.dest_ip.includes(ip)) return false;

  return true;
}

function fmtTime(iso) {
  return iso ? iso.slice(11, 23) : '';
}

function renderRow(p) {
  const tr = document.createElement('tr');
  tr.dataset.id = p.id;
  if (p.id === selectedId) tr.classList.add('selected');
  tr.innerHTML = `
    <td>${p.id}</td>
    <td>${fmtTime(p.timestamp)}</td>
    <td><span class="proto ${p.protocol}">${p.protocol}</span></td>
    <td>${p.src_ip}</td>
    <td>${p.dest_ip}</td>
    <td>${p.src_port || ''}</td>
    <td>${p.dest_port || ''}</td>
  `;
  tr.addEventListener('click', () => selectPacket(p.id));
  return tr;
}

function rerender() {
  const visible = packets.filter(passesFilter);
  els.body.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (const p of visible.slice(-MAX_RENDERED)) {
    frag.appendChild(renderRow(p));
  }
  els.body.appendChild(frag);
  els.sBuffer.textContent = `${packets.length}/1000`;
  scrollToBottom();
}

function appendPacket(p) {
  packets.push(p);
  if (packets.length > 1000) packets.shift();
  if (paused) return;

  if (passesFilter(p)) {
    if (els.body.children.length >= MAX_RENDERED) {
      els.body.removeChild(els.body.firstChild);
    }
    els.body.appendChild(renderRow(p));
    scrollToBottom();
  }
  els.sBuffer.textContent = `${packets.length}/1000`;
}

function scrollToBottom() {
  const wrap = els.body.parentElement.parentElement;
  wrap.scrollTop = wrap.scrollHeight;
}

function selectPacket(id) {
  selectedId = id;
  for (const row of els.body.querySelectorAll('tr')) {
    row.classList.toggle('selected', Number(row.dataset.id) === id);
  }
  const p = packets.find((x) => x.id === id);
  if (!p) return;
  els.details.innerHTML = `
    <div class="row"><span class="k">id</span><span class="v">${p.id}</span></div>
    <div class="row"><span class="k">timestamp</span><span class="v">${p.timestamp}</span></div>
    <div class="row"><span class="k">protocol</span><span class="v">${p.protocol}</span></div>
    <div class="row"><span class="k">src</span><span class="v">${p.src_ip}:${p.src_port}</span></div>
    <div class="row"><span class="k">dest</span><span class="v">${p.dest_ip}:${p.dest_port}</span></div>
    <div class="row"><span class="k">info</span><span class="v">${escapeHtml(p.info || '')}</span></div>
    <pre>${escapeHtml(JSON.stringify(p, null, 2))}</pre>
  `;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function applyStats(s) {
  els.sTotal.textContent = s.total ?? 0;
  els.sPps.textContent   = s.pps ?? 0;
  els.sTcp.textContent   = s.protocols?.TCP   ?? 0;
  els.sUdp.textContent   = s.protocols?.UDP   ?? 0;
  els.sDns.textContent   = s.protocols?.DNS   ?? 0;
  els.sIcmp.textContent  = s.protocols?.ICMP  ?? 0;
}

els.protoF.addEventListener('change', rerender);
els.portF.addEventListener('input',   rerender);
els.ipF.addEventListener('input',     rerender);

els.pauseBtn.addEventListener('click', () => {
  paused = !paused;
  els.pauseBtn.textContent = paused ? 'Resume' : 'Pause';
  els.pauseBtn.classList.toggle('active', paused);
  if (!paused) rerender();
});

els.clearBtn.addEventListener('click', async () => {
  packets = [];
  selectedId = null;
  els.body.innerHTML = '';
  els.details.innerHTML = '<p class="hint">Select a packet to inspect.</p>';
  try {
    await fetch(`${BACKEND}/clear`, { method: 'POST' });
  } catch (e) {
    console.warn('clear failed', e);
  }
});

const { io } = require('socket.io-client');
const socket = io(BACKEND, { transports: ['websocket'] });

socket.on('connect',    () => els.dot.classList.add('on'));
socket.on('disconnect', () => els.dot.classList.remove('on'));

socket.on('snapshot', ({ packets: list, stats }) => {
  packets = list || [];
  if (stats) applyStats(stats);
  rerender();
});

socket.on('packet', appendPacket);
socket.on('stats',  applyStats);
socket.on('cleared', () => {
  packets = [];
  els.body.innerHTML = '';
  els.details.innerHTML = '<p class="hint">Select a packet to inspect.</p>';
  els.sBuffer.textContent = '0/1000';
});
