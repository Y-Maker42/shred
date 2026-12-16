// Draws the Shred app icons (a tilted dumbbell on a volt-green square). No extra tools needed.
// Run: node scripts/make-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../icons/', import.meta.url));
mkdirSync(out, { recursive: true });

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xFFFFFFFF; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}

const ANG = -0.6; // radians
const box = (u, v, cx, cy, hw, hh, r) => { const dx = Math.max(Math.abs(u - cx) - hw + r, 0), dy = Math.max(Math.abs(v - cy) - hh + r, 0); return dx * dx + dy * dy <= r * r; };
function dumbbell(u, v, s) {
  // rotate around centre, scale
  const x = (u - 0.5) / s, y = (v - 0.5) / s;
  const rx = x * Math.cos(ANG) - y * Math.sin(ANG), ry = x * Math.sin(ANG) + y * Math.cos(ANG);
  return box(rx, ry, 0, 0, 0.2, 0.035, 0.02) // handle
    || box(rx, ry, -0.22, 0, 0.045, 0.2, 0.03) || box(rx, ry, 0.22, 0, 0.045, 0.2, 0.03) // big plates
    || box(rx, ry, -0.315, 0, 0.035, 0.13, 0.025) || box(rx, ry, 0.315, 0, 0.035, 0.13, 0.025); // small plates
}

function draw(size, scale, rounded) {
  const SS = 4, raw = Buffer.alloc((size * 4 + 1) * size);
  const mix = (a, b, t) => a + (b - a) * t;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const u = (x + (sx + 0.5) / SS) / size, v = (y + (sy + 0.5) / SS) / size;
        if (rounded) { const R = 0.22, dx = Math.max(R - u, u - (1 - R), 0), dy = Math.max(R - v, v - (1 - R), 0); if (dx * dx + dy * dy > R * R) continue; }
        const t = (u + v) / 2;
        let cr = mix(0xd9, 0x8f, t), cg = mix(0xff, 0xe0, t), cb = mix(0x4a, 0x1c, t);
        if (dumbbell(u, v, scale)) { cr = 0x0b; cg = 0x0e; cb = 0x13; }
        r += cr; g += cg; b += cb; a += 255;
      }
      const n = SS * SS, o = y * (size * 4 + 1) + 1 + x * 4;
      const al = a / n;
      raw[o] = al ? r / (a / 255) : 0; raw[o + 1] = al ? g / (a / 255) : 0; raw[o + 2] = al ? b / (a / 255) : 0; raw[o + 3] = al;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

writeFileSync(out + 'icon-192.png', draw(192, 1, true));
writeFileSync(out + 'icon-512.png', draw(512, 1, true));
writeFileSync(out + 'icon-maskable-512.png', draw(512, 0.75, false));
writeFileSync(out + 'apple-touch-icon.png', draw(180, 0.9, false));

const deg = (ANG * 180) / Math.PI;
writeFileSync(out + 'icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9ff4a"/><stop offset="1" stop-color="#8fe01c"/></linearGradient></defs>
<rect width="100" height="100" rx="22" fill="url(#g)"/>
<g transform="translate(50 50) rotate(${-deg.toFixed(2)})" fill="#0b0e13">
<rect x="-20" y="-3.5" width="40" height="7" rx="2"/>
<rect x="-26.5" y="-20" width="9" height="40" rx="3"/><rect x="17.5" y="-20" width="9" height="40" rx="3"/>
<rect x="-35" y="-13" width="7" height="26" rx="2.5"/><rect x="28" y="-13" width="7" height="26" rx="2.5"/>
</g></svg>
`);
console.log('Icons written to', out);
