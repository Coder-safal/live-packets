const REQUIRED = ['timestamp', 'protocol', 'src_ip', 'dest_ip'];

function validatePacket(p) {
  if (!p || typeof p !== 'object') return 'not an object';
  for (const k of REQUIRED) {
    if (!(k in p)) return `missing field: ${k}`;
  }
  if (typeof p.src_port !== 'number') p.src_port = 0;
  if (typeof p.dest_port !== 'number') p.dest_port = 0;
  if (typeof p.info !== 'string') p.info = '';
  return null;
}

module.exports = { validatePacket };
