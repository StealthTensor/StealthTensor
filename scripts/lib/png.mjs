// A small PNG writer: four colours, two bits a pixel, the first one clear.
import { crc32, deflateSync } from 'node:zlib';

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};

/** `pixels` holds indexes 0..3 into `palette`, four '#rrggbb' colours. */
export function png(pixels, width, palette) {
  const height = pixels.length / width;
  const stride = Math.ceil(width / 4) + 1;
  const rows = Buffer.alloc(stride * height);
  pixels.forEach((value, i) => {
    const col = i % width;
    rows[Math.floor(i / width) * stride + 1 + (col >> 2)] |= value << (6 - 2 * (col & 3));
  });
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([2, 3, 0, 0, 0], 8); // two bits deep, indexed colour
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('PLTE', Buffer.from(palette.map(colour => colour.slice(1)).join(''), 'hex')),
    chunk('tRNS', Buffer.from([0])),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
