import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const crc = bytes => { let value = ~0; for (const byte of bytes) { value ^= byte; for (let i = 0; i < 8; i++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1; } return (~value) >>> 0; };
const chunk = (type, bytes) => { const result = Buffer.alloc(12 + bytes.length); result.writeUInt32BE(bytes.length); result.write(type, 4); bytes.copy(result, 8); result.writeUInt32BE(crc(result.subarray(4, 8 + bytes.length)), 8 + bytes.length); return result; };

export function decodeTextureA8(source, output) {
  const bytes = fs.readFileSync(source), magic = bytes.subarray(0, 2).toString('ascii');
  let width, height, payloadOffset, pixelBytes, topDown, wrapper, rowStride, rle = false;
  if (magic === 'G8' || (path.extname(source).toLowerCase() === '.tga' && magic !== 'A8' && magic !== 'BM')) {
    if (bytes.length < 18) throw Error('TGA header too short');
    const header = Buffer.from(bytes.subarray(0, 18));
    if (magic === 'G8') for (let index = 0; index < 18; index++) header[index] = (header[index] - index * index) & 255;
    width = header.readUInt16LE(12); height = header.readUInt16LE(14);
    pixelBytes = header[16] / 8; topDown = Boolean(header[17] & 0x20);
    if ((magic !== 'G8' && (header[1] !== 0 || ![2, 10].includes(header[2]))) || ![3, 4].includes(pixelBytes)) throw Error('unsupported source TGA layout');
    rle = header[2] === 10;
    payloadOffset = magic === 'G8' ? 18 : 18 + header[0]; rowStride = width * pixelBytes; wrapper = magic === 'G8' ? 'G8/TGA' : 'TGA';
  } else if (magic === 'A8' || magic === 'BM') {
    if (bytes.length < 54) throw Error('BMP header too short');
    const bits = bytes.readUInt16LE(28);
    const prefixedDib = magic === 'A8' && bytes.readUInt32LE(14) === 40
      && bytes.readUInt16LE(26) === 1 && [24, 32].includes(bits) && bytes.readUInt32LE(30) === 0;
    const header = Buffer.from(bytes.subarray(0, 14));
    if (magic === 'A8' && !prefixedDib) {
      for (let index = 0; index < 14; index++) header[index] = (header[index] - index * index) & 255;
    }
    // Some Original-client A8 textures use a 14-byte signature prefix followed
    // by a conventional DIB. Keep the prior encrypted-file-header variant too.
    if (magic === 'BM' && header.subarray(0, 2).toString('ascii') !== 'BM') throw Error('invalid BMP magic');
    if ((!prefixedDib && header.readUInt32LE(2) !== bytes.length) || bytes.readUInt32LE(14) !== 40 || bytes.readUInt16LE(26) !== 1 || ![24, 32].includes(bits) || bytes.readUInt32LE(30) !== 0) throw Error('invalid 24/32-bit DIB header');
    width = bytes.readInt32LE(18); const rawHeight = bytes.readInt32LE(22); height = Math.abs(rawHeight);
    pixelBytes = bits / 8; topDown = rawHeight < 0; payloadOffset = prefixedDib ? 54 : header.readUInt32LE(10); rowStride = Math.floor((width * pixelBytes + 3) / 4) * 4; wrapper = prefixedDib ? 'A8/DIB-prefix' : magic;
  } else throw Error(`unsupported texture wrapper ${magic}`);
  if (width <= 0 || height <= 0 || payloadOffset < 18 || (!rle && payloadOffset + rowStride * height > bytes.length)) throw Error('invalid source-exact texture payload');
  let pixelData = bytes;
  if (rle) {
    pixelData = Buffer.alloc(width * height * pixelBytes); let read = payloadOffset; let written = 0;
    while (written < pixelData.length) { if (read >= bytes.length) throw Error('truncated RLE TGA payload'); const packet = bytes[read++]; const count = (packet & 0x7f) + 1; if (written + count * pixelBytes > pixelData.length) throw Error('RLE TGA pixel count overflow'); if (packet & 0x80) { if (read + pixelBytes > bytes.length) throw Error('truncated RLE TGA pixel'); const pixel = bytes.subarray(read, read + pixelBytes); read += pixelBytes; for (let i = 0; i < count; i++) { pixel.copy(pixelData, written); written += pixelBytes; } } else { const length = count * pixelBytes; if (read + length > bytes.length) throw Error('truncated raw TGA packet'); bytes.copy(pixelData, written, read, read + length); read += length; written += length; } }
  }
  const alphaOpaque = magic === 'A8' && pixelBytes === 4 && (() => { for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (pixelData[y * rowStride + x * pixelBytes + 3] !== 0) return false; return true; })();
  const rows = [];
  for (let y = 0; y < height; y++) {
    const raw = pixelData.subarray((rle ? (topDown ? y : height - 1 - y) : payloadOffset + (topDown ? y : height - 1 - y) * rowStride));
    const row = Buffer.alloc(width * 4 + 1);
    for (let x = 0; x < width; x++) { row[1 + x * 4] = raw[x * pixelBytes + 2]; row[2 + x * 4] = raw[x * pixelBytes + 1]; row[3 + x * 4] = raw[x * pixelBytes]; row[4 + x * 4] = pixelBytes === 4 ? (alphaOpaque ? 255 : raw[x * pixelBytes + 3]) : 255; }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  const png = Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'binary'), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
  fs.mkdirSync(path.dirname(output), {recursive: true}); fs.writeFileSync(output, png);
  return {sourcePath: source, sourceSHA256: sha(bytes), width, height, bitDepth: pixelBytes * 8, wrapper, innerFormat: wrapper === 'A8' ? `${pixelBytes * 8}-bit DIB` : wrapper.includes('TGA') ? 'true-color TGA' : `${pixelBytes * 8}-bit DIB`, payloadOffset, rowStride, orientation: topDown ? 'top-down' : 'bottom-up', alphaOpaque, outputPath: output, outputSHA256: sha(png), pngSize: png.length, decoderVersion: '1.1.1'};
}
