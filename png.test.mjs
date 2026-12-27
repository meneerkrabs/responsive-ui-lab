import assert from 'node:assert/strict';
import test from 'node:test';
import { deflateSync } from 'node:zlib';
import { decodePng, diffRatio } from './png.mjs';

function png(width, height, pixel) {
  const chunk = (type, data) => {
    const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
    return Buffer.concat([length, Buffer.from(type, "ascii"), data, Buffer.alloc(4)]); // CRC is not checked
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6;
  const rows = [];
  for (let y = 0; y < height; y++) {
    rows.push(Buffer.from([y % 2 ? 2 : 0])); // alternate filters None/Up
    const row = Buffer.alloc(width * 4);
    for (let x = 0; x < width; x++) {
      const [r, g, b] = pixel(x, y);
      const above = y ? pixel(x, y - 1) : [0, 0, 0];
      const raw = y % 2 ? [r - above[0], g - above[1], b - above[2], 0] : [r, g, b, 255];
      raw.forEach((v, i) => { row[x * 4 + i] = v & 0xff; });
    }
    rows.push(row);
  }
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", header), chunk("IDAT", deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
}

test("the PNG reader decodes filtered rows and the diff counts changed pixels only", () => {
  const base = (x, y) => [x * 10, y * 20, 100];
  const a = png(8, 4, base);
  const decoded = decodePng(a);
  assert.equal(decoded.width, 8);
  assert.deepEqual([...decoded.pixels.subarray((3 * 8 + 5) * 4, (3 * 8 + 5) * 4 + 3)], [50, 60, 100]);
  assert.equal(diffRatio(a, png(8, 4, base)), 0);
  assert.equal(diffRatio(a, png(8, 4, (x, y) => (x === 2 && y === 1 ? [255, 255, 255] : base(x, y)))), 1 / 32);
  assert.equal(diffRatio(a, png(8, 4, (x, y) => [x * 10 + 5, y * 20, 100])), 0, "small colour noise is not a change");
  assert.equal(diffRatio(a, png(4, 4, base)), 1, "a size change is a full change");
});

test('rejects invalid input and respects a strict tolerance', () => {
  assert.throws(() => decodePng(Buffer.alloc(8)), /not a PNG/);
  const a = png(1, 1, () => [0,0,0]);
  assert.equal(diffRatio(a, png(1, 1, () => [1,0,0]), { tolerance: 0 }), 1);
  assert.throws(() => diffRatio(a, a, { tolerance: NaN }), /tolerance/);
  assert.throws(() => decodePng(a.subarray(0, -12)), /incomplete/);
});
