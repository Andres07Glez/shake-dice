/**
 * Genera `assets/images/glow.png`, un resplandor redondo (blanco con transparencia radial) que los temas
 * tiñen para el foco del fondo de vidrio y la luz bajo los dados planos. Es una imagen propia, sin
 * licencias de terceros. Uso: node scripts/make-glow.js
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const SIZE = 256;

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(zlib.crc32(body), body.length + 4);
  return out;
}

// Cada fila lleva delante su byte de filtro (0 = sin filtro).
const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE);
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const r = Math.hypot(x - (SIZE - 1) / 2, y - (SIZE - 1) / 2) / (SIZE / 2);
    const fall = Math.max(0, 1 - r);
    const alpha = Math.round(255 * fall * fall * (3 - 2 * fall));
    const at = y * (SIZE * 4 + 1) + 1 + x * 4;
    raw[at] = 255;
    raw[at + 1] = 255;
    raw[at + 2] = 255;
    raw[at + 3] = alpha;
  }
}

const header = Buffer.alloc(13);
header.writeUInt32BE(SIZE, 0);
header.writeUInt32BE(SIZE, 4);
header[8] = 8; // bits por canal
header[9] = 6; // RGBA

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', header),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

const target = path.join(__dirname, '..', 'assets', 'images', 'glow.png');
fs.writeFileSync(target, png);
console.log(`${target}: ${png.length} bytes`);
