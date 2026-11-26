import zlib from 'node:zlib';
import fs from 'node:fs';

export function createPng(width, height, drawFn) {
  // 1. Buffer for raw RGBA scanlines (width * 4 + 1 filter byte per line)
  const lineStride = width * 4;
  const rawData = Buffer.alloc((lineStride + 1) * height);

  for (let y = 0; y < height; y++) {
    const lineOffset = y * (lineStride + 1);
    rawData[lineOffset] = 0; // Filter type: None
    for (let x = 0; x < width; x++) {
      const pixelOffset = lineOffset + 1 + x * 4;
      const rgba = drawFn(x, y);
      rawData[pixelOffset] = rgba[0];     // R
      rawData[pixelOffset + 1] = rgba[1]; // G
      rawData[pixelOffset + 2] = rgba[2]; // B
      rawData[pixelOffset + 3] = rgba[3]; // A
    }
  }

  // 2. Compress IDAT
  const compressed = zlib.deflateSync(rawData);

  // Helper: Chunk writer with CRC32
  function makeChunk(type, data) {
    const len = data.length;
    const buf = Buffer.alloc(12 + len);
    buf.writeUInt32BE(len, 0);
    buf.write(type, 4, 4, 'ascii');
    data.copy(buf, 8);

    // CRC32 over type + data
    const crc = crc32(buf.subarray(4, 8 + len));
    buf.writeUInt32BE(crc, 8 + len);
    return buf;
  }

  // 3. IHDR Chunk
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // 8 bits per channel
  ihdrData[9] = 6; // RGBA color type
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // no interlace

  const ihdrChunk = makeChunk('IHDR', ihdrData);
  const idatChunk = makeChunk('IDAT', compressed);
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

// Standard PNG CRC32 table
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
