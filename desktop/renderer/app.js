/*
 * Renderer (scaffold).
 * Connects to the backend via WebSocket and toggles a status indicator.
 * Table and details views land in upcoming commits.
 */

const BACKEND = window.snifferConfig.backendUrl;

const dot = document.getElementById('conn-dot');
const status = document.getElementById('status');

const { io } = require('socket.io-client');
const socket = io(BACKEND, { transports: ['websocket'] });

socket.on('connect', () => {
  dot.classList.add('on');
  status.textContent = `Connected to ${BACKEND}`;
});

socket.on('disconnect', () => {
  dot.classList.remove('on');
  status.textContent = 'Disconnected';
});
