/*
 * Renderer logic.
 * Connects to the backend via WebSocket and renders the live packet table.
 */

const BACKEND = window.snifferConfig.backendUrl;

const els = {
  dot:  document.getElementById('conn-dot'),
  body: document.getElementById('packets-body'),
};

const MAX_RENDERED = 1000;
let packets = [];

function fmtTime(iso) {
  return iso ? iso.slice(11, 23) : '';
}

function renderRow(p) {
  const tr = document.createElement('tr');
  tr.dataset.id = p.id;
  tr.innerHTML = `
    <td>${p.id}</td>
    <td>${fmtTime(p.timestamp)}</td>
    <td><span class="proto ${p.protocol}">${p.protocol}</span></td>
    <td>${p.src_ip}</td>
    <td>${p.dest_ip}</td>
    <td>${p.src_port || ''}</td>
    <td>${p.dest_port || ''}</td>
  `;
  return tr;
}

function rerender() {
  els.body.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (const p of packets.slice(-MAX_RENDERED)) {
    frag.appendChild(renderRow(p));
  }
  els.body.appendChild(frag);
  scrollToBottom();
}

function appendPacket(p) {
  packets.push(p);
  if (packets.length > 1000) packets.shift();

  if (els.body.children.length >= MAX_RENDERED) {
    els.body.removeChild(els.body.firstChild);
  }
  els.body.appendChild(renderRow(p));
  scrollToBottom();
}

function scrollToBottom() {
  const wrap = els.body.parentElement.parentElement;
  wrap.scrollTop = wrap.scrollHeight;
}

const { io } = require('socket.io-client');
const socket = io(BACKEND, { transports: ['websocket'] });

socket.on('connect',    () => els.dot.classList.add('on'));
socket.on('disconnect', () => els.dot.classList.remove('on'));

socket.on('snapshot', ({ packets: list }) => {
  packets = list || [];
  rerender();
});

socket.on('packet', appendPacket);
