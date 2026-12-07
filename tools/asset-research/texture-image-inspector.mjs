import zlib from 'node:zlib';

const alphaStats = () => ({min: 255, max: 0, transparent: 0, intermediate: false, count: 0,
  add(value) { this.min = Math.min(this.min, value); this.max = Math.max(this.max, value); this.transparent += value < 255 ? 1 : 0; this.intermediate ||= value > 0 && value < 255; this.count++; },
  result(hasAlpha) { return {hasAlpha, alphaMin: hasAlpha && this.count ? this.min : 255, alphaMax: hasAlpha && this.count ? this.max : 255,
    alphaCoverage: hasAlpha && this.count ? this.transparent / this.count : 0, alphaSampleCount: this.count, hasIntermediateAlpha: this.intermediate}; }
});

const result = (format, width, height, channels, stats, extra = {}) => ({format, width, height, channels,
  ...stats.result(channels === 2 || channels === 4), decodeStatus: 'DECODED', ...extra});
const unsupported = (format, width = null, height = null, channels = null, reason = 'unsupported encoding') => ({format, width, height, channels,
  hasAlpha: null, alphaMin: null, alphaMax: null, alphaCoverage: null, alphaSampleCount: 0, hasIntermediateAlpha: null,
  decodeStatus: 'UNSUPPORTED', decodeReason: reason});
const failure = (format, error) => ({format, width: null, height: null, channels: null, hasAlpha: null, alphaMin: null, alphaMax: null,
  alphaCoverage: null, alphaSampleCount: 0, hasIntermediateAlpha: null, decodeStatus: 'DECODE_FAILED', decodeReason: String(error?.message ?? error)});

function inspectBmp(bytes) {
  if (bytes.length < 54) throw new Error('BMP header too short');
  let magic = bytes.subarray(0, 2).toString('ascii'), fileHeader = Buffer.from(bytes.subarray(0, 14));
  if (magic === 'A8') { for (let i = 0; i < 14; i++) fileHeader[i] = (fileHeader[i] - i * i) & 255; }
  else if (magic !== 'BM') throw new Error(`unsupported BMP wrapper ${magic}`);
  const dataOffset = fileHeader.readUInt32LE(10), dibSize = bytes.readUInt32LE(14);
  if (dibSize < 40 || 14 + dibSize > bytes.length) throw new Error('unsupported DIB header');
  const width = bytes.readInt32LE(18), rawHeight = bytes.readInt32LE(22), height = Math.abs(rawHeight), planes = bytes.readUInt16LE(26), bitDepth = bytes.readUInt16LE(28), compression = bytes.readUInt32LE(30);
  if (width <= 0 || height <= 0 || planes !== 1) throw new Error('invalid BMP dimensions/planes');
  if (compression !== 0 || ![24, 32].includes(bitDepth)) return unsupported('BMP', width, height, bitDepth / 8, `compression ${compression}, bit depth ${bitDepth}`);
  const bytesPerPixel = bitDepth / 8, stride = Math.floor((width * bitDepth + 31) / 32) * 4;
  if (dataOffset + stride * height > bytes.length) throw new Error('truncated BMP pixel array');
  const stats = alphaStats();
  if (bytesPerPixel === 4) for (let y = 0; y < height; y++) {
    const row = dataOffset + (rawHeight < 0 ? y : height - 1 - y) * stride;
    for (let x = 0; x < width; x++) stats.add(bytes[row + x * 4 + 3]);
  }
  const a8Opaque = magic === 'A8' && bytesPerPixel === 4 && stats.count > 0 && stats.max === 0;
  if (a8Opaque) { stats.min = stats.max = 255; stats.transparent = 0; stats.intermediate = false; }
  return result('BMP', width, height, bytesPerPixel === 4 && !a8Opaque ? 4 : 3, stats, {wrapper: magic, bitDepth, compression,
    hasAlpha: bytesPerPixel === 4 && !a8Opaque, alphaMin: bytesPerPixel === 4 && !a8Opaque ? stats.min : 255,
    alphaMax: bytesPerPixel === 4 && !a8Opaque ? stats.max : 255, alphaCoverage: bytesPerPixel === 4 && !a8Opaque ? stats.transparent / Math.max(1, stats.count) : 0,
    alphaSampleCount: bytesPerPixel === 4 && !a8Opaque ? stats.count : 0, hasIntermediateAlpha: bytesPerPixel === 4 && !a8Opaque ? stats.intermediate : false});
}

function inspectTga(bytes) {
  if (bytes.length < 18) throw new Error('TGA header too short');
  let header = Buffer.from(bytes.subarray(0, 18)), wrapper = 'TGA';
  const isG8 = bytes.subarray(0, 2).toString('ascii') === 'G8';
  if (isG8) { wrapper = 'G8/TGA'; for (let i = 0; i < 18; i++) header[i] = (header[i] - i * i) & 255; }
  // G8 replaces the first two bytes of the ordinary TGA header with its magic.
  // The native converter likewise treats this as a fixed 18-byte header, not an ID field.
  const idLength = isG8 ? 0 : header[0], colorMapType = header[1], imageType = header[2], colorMapOrigin = header.readUInt16LE(3), colorMapLength = header.readUInt16LE(5), colorMapDepth = header[7];
  const width = header.readUInt16LE(12), height = header.readUInt16LE(14), bitDepth = header[16], descriptor = header[17];
  if (!width || !height) throw new Error('invalid TGA dimensions');
  if (![1, 2, 3, 9, 10, 11].includes(imageType)) return unsupported('TGA', width, height, null, `image type ${imageType}`);
  const rle = imageType >= 9, baseType = rle ? imageType - 8 : imageType;
  const indexed = baseType === 1, gray = baseType === 3, trueColor = baseType === 2;
  if (!(indexed || gray || trueColor)) return unsupported('TGA', width, height, null, `image type ${imageType}`);
  if (indexed && colorMapType !== 1) throw new Error('indexed TGA missing color map');
  const start = 18 + idLength + (indexed ? colorMapLength * Math.ceil(colorMapDepth / 8) : 0);
  if (start > bytes.length) throw new Error('truncated TGA header/palette');
  const entryBytes = Math.ceil(bitDepth / 8), paletteEntryBytes = Math.ceil(colorMapDepth / 8);
  const channelDepth = indexed ? colorMapDepth : bitDepth;
  const hasAlpha = gray ? bitDepth === 16 : channelDepth === 32 || (channelDepth === 16 && (descriptor & 0x0f) > 0);
  const channels = gray ? (bitDepth === 16 ? 2 : 1) : (channelDepth === 32 ? 4 : channelDepth === 24 ? 3 : channelDepth === 16 ? (hasAlpha ? 4 : 3) : 1);
  if (![1, 2, 3, 4].includes(entryBytes) || (indexed && ![2, 3, 4].includes(paletteEntryBytes))) return unsupported('TGA', width, height, channels, `pixel depth ${bitDepth}, palette depth ${colorMapDepth}`);
  const stats = alphaStats(), total = width * height;
  const addPixelAlpha = (pixel, indexPixel = null) => {
    if (!hasAlpha) return;
    if (indexed) {
      const paletteIndex = bitDepth === 16 ? bytes.readUInt16LE(pixel) : bytes.readUInt8(pixel);
      const slot = paletteIndex - colorMapOrigin;
      if (slot < 0 || slot >= colorMapLength) throw new Error('TGA palette index outside palette');
      stats.add(bytes[start - colorMapLength * paletteEntryBytes + slot * paletteEntryBytes + paletteEntryBytes - 1]);
    } else if (gray) stats.add(bytes[pixel + 1]);
    else if (bitDepth === 32) stats.add(bytes[pixel + 3]);
    else stats.add((bytes.readUInt16LE(pixel) & 0x8000) ? 255 : 0);
  };
  let cursor = start, written = 0;
  if (!rle) {
    if (cursor + total * entryBytes > bytes.length) throw new Error('truncated TGA pixels');
    for (; written < total; written++, cursor += entryBytes) addPixelAlpha(cursor, entryBytes);
  } else while (written < total) {
    if (cursor >= bytes.length) throw new Error('truncated TGA RLE packets');
    const packet = bytes[cursor++], count = (packet & 0x7f) + 1, run = Boolean(packet & 0x80);
    if (written + count > total) throw new Error('TGA RLE pixel count overflow');
    if (run) { if (cursor + entryBytes > bytes.length) throw new Error('truncated TGA RLE run'); for (let i = 0; i < count; i++) addPixelAlpha(cursor, entryBytes); cursor += entryBytes; }
    else { if (cursor + count * entryBytes > bytes.length) throw new Error('truncated TGA RLE packet'); for (let i = 0; i < count; i++) addPixelAlpha(cursor + i * entryBytes, entryBytes); cursor += count * entryBytes; }
    written += count;
  }
  return result('TGA', width, height, channels, stats, {wrapper, imageType, bitDepth, descriptor});
}

const paeth = (a, b, c) => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
function inspectPng(bytes) {
  if (bytes.length < 33 || bytes.toString('ascii', 1, 4) !== 'PNG') throw new Error('invalid PNG signature');
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0, palette = null, transparency = null; const idat = [];
  for (let p = 8; p + 12 <= bytes.length;) { const length = bytes.readUInt32BE(p), type = bytes.toString('ascii', p + 4, p + 8), start = p + 8, end = start + length; if (end + 4 > bytes.length) throw new Error('truncated PNG chunk');
    if (type === 'IHDR') { width = bytes.readUInt32BE(start); height = bytes.readUInt32BE(start + 4); bitDepth = bytes[start + 8]; colorType = bytes[start + 9]; interlace = bytes[start + 12]; }
    else if (type === 'PLTE') palette = bytes.subarray(start, end);
    else if (type === 'tRNS') transparency = bytes.subarray(start, end);
    else if (type === 'IDAT') idat.push(bytes.subarray(start, end));
    p = end + 4; if (type === 'IEND') break;
  }
  const components = ({0: 1, 2: 3, 3: 1, 4: 2, 6: 4})[colorType];
  if (!width || !height || !components) throw new Error('invalid PNG dimensions/color type');
  if (interlace !== 0 || ![1, 2, 4, 8, 16].includes(bitDepth)) return unsupported('PNG', width, height, components, `interlace ${interlace}, bit depth ${bitDepth}`);
  const hasAlpha = colorType === 4 || colorType === 6 || (colorType === 3 && Boolean(transparency?.length)) || ([0, 2].includes(colorType) && Boolean(transparency?.length));
  const bytesPerPixel = Math.max(1, Math.ceil(components * bitDepth / 8)), rowBytes = Math.ceil(width * components * bitDepth / 8);
  const raw = zlib.inflateSync(Buffer.concat(idat)); if (raw.length < height * (rowBytes + 1)) throw new Error('truncated PNG image data');
  const stats = alphaStats(); let previous = Buffer.alloc(rowBytes), cursor = 0;
  const sampleAt = (row, index) => bitDepth === 16 ? row.readUInt16BE(index * 2) : bitDepth === 8 ? row[index] : ((row[Math.floor(index * bitDepth / 8)] >> (8 - bitDepth - (index * bitDepth % 8))) & ((1 << bitDepth) - 1));
  const normalizeSample = value => bitDepth === 16 ? Math.round(value * 255 / 65535) : bitDepth === 8 ? value : Math.round(value * 255 / ((1 << bitDepth) - 1));
  for (let y = 0; y < height; y++) { const filter = raw[cursor++], scan = Buffer.from(raw.subarray(cursor, cursor + rowBytes)); cursor += rowBytes;
    if (filter > 4) throw new Error(`invalid PNG filter ${filter}`);
    for (let i = 0; i < rowBytes; i++) { const left = i >= bytesPerPixel ? scan[i - bytesPerPixel] : 0, up = previous[i], upperLeft = i >= bytesPerPixel ? previous[i - bytesPerPixel] : 0;
      scan[i] = (scan[i] + (filter === 1 ? left : filter === 2 ? up : filter === 3 ? Math.floor((left + up) / 2) : filter === 4 ? paeth(left, up, upperLeft) : 0)) & 255; }
    if (hasAlpha) for (let x = 0; x < width; x++) { let a = 255;
      if (colorType === 6) a = normalizeSample(sampleAt(scan, x * 4 + 3));
      else if (colorType === 4) a = normalizeSample(sampleAt(scan, x * 2 + 1));
      else if (colorType === 3) { const paletteIndex = sampleAt(scan, x); a = transparency && paletteIndex < transparency.length ? transparency[paletteIndex] : 255; }
      else if (colorType === 0) { const key = transparency?.length >= 2 ? transparency.readUInt16BE(0) : null; if (key !== null && sampleAt(scan, x) === key) a = 0; }
      else if (colorType === 2 && transparency?.length >= 6) { const key = [transparency.readUInt16BE(0), transparency.readUInt16BE(2), transparency.readUInt16BE(4)]; if (key.every((v, c) => sampleAt(scan, x * 3 + c) === v)) a = 0; }
      stats.add(a);
    }
    previous = scan;
  }
  return result('PNG', width, height, hasAlpha ? (components === 1 ? 2 : components === 3 ? 4 : components) : components, stats, {bitDepth, colorType});
}

function inspectJpeg(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('invalid JPEG signature');
  const sof = new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
  for (let p = 2; p + 4 < bytes.length;) { if (bytes[p] !== 0xff) { p++; continue; } while (bytes[p] === 0xff) p++; const marker = bytes[p++]; if (marker === 0xd9 || marker === 0xda) break; if ([0xd8,0x01,0xd0,0xd1,0xd2,0xd3,0xd4,0xd5,0xd6,0xd7].includes(marker)) continue; if (p + 2 > bytes.length) break; const length = bytes.readUInt16BE(p); if (length < 2 || p + length > bytes.length) break; if (sof.has(marker)) { const height = bytes.readUInt16BE(p + 3), width = bytes.readUInt16BE(p + 5), channels = bytes[p + 7], stats = alphaStats(); return result('JPEG', width, height, channels, stats, {precision: bytes[p + 2]}); } p += length; }
  throw new Error('JPEG dimensions not found');
}

function inspectDds(bytes) {
  if (bytes.length < 128 || bytes.toString('ascii', 0, 4) !== 'DDS ') throw new Error('invalid DDS header');
  const height = bytes.readUInt32LE(12), width = bytes.readUInt32LE(16), pfFlags = bytes.readUInt32LE(80), fourCC = bytes.toString('ascii', 84, 88).replaceAll('\0', ''), bitDepth = bytes.readUInt32LE(88), alphaMask = bytes.readUInt32LE(104);
  if (!width || !height) throw new Error('invalid DDS dimensions');
  const stats = alphaStats();
  const blockFormat = ({DXT1:'BC1', DXT2:'BC2', DXT3:'BC2', DXT4:'BC3', DXT5:'BC3'})[fourCC];
  if (blockFormat) { const blockBytes = blockFormat === 'BC1' ? 8 : 16, blockColumns = Math.ceil(width / 4), blockRows = Math.ceil(height / 4); let cursor = 128;
    for (let by = 0; by < blockRows; by++) for (let bx = 0; bx < blockColumns; bx++, cursor += blockBytes) { if (cursor + blockBytes > bytes.length) throw new Error('truncated DDS blocks');
      for (let py = 0; py < 4; py++) for (let px = 0; px < 4; px++) { const x = bx * 4 + px, y = by * 4 + py; if (x >= width || y >= height) continue; let a = 255;
        if (blockFormat === 'BC1') { const c0 = bytes.readUInt16LE(cursor), c1 = bytes.readUInt16LE(cursor + 2), selectors = bytes.readUInt32LE(cursor + 4), selector = (selectors >>> ((py * 4 + px) * 2)) & 3; if (c0 <= c1 && selector === 3) a = 0; }
        else if (blockFormat === 'BC2') { const nibble = (bytes[cursor + Math.floor((py * 4 + px) / 2)] >>> (((py * 4 + px) % 2) * 4)) & 15; a = nibble * 17; }
        else { const a0 = bytes[cursor], a1 = bytes[cursor + 1]; const table = a0 > a1 ? [a0,a1,Math.round((6*a0+1*a1)/7),Math.round((5*a0+2*a1)/7),Math.round((4*a0+3*a1)/7),Math.round((3*a0+4*a1)/7),Math.round((2*a0+5*a1)/7),Math.round((1*a0+6*a1)/7)] : [a0,a1,Math.round((4*a0+1*a1)/5),Math.round((3*a0+2*a1)/5),Math.round((2*a0+3*a1)/5),Math.round((1*a0+4*a1)/5),0,255]; let selectors = 0n; for (let i = 0; i < 6; i++) selectors |= BigInt(bytes[cursor + 2 + i]) << BigInt(i * 8); a = table[Number((selectors >> BigInt((py * 4 + px) * 3)) & 7n)]; }
        stats.add(a);
      }
    }
    return result('DDS', width, height, 4, stats, {fourCC, bitDepth, blockFormat});
  }
  const channels = bitDepth ? Math.ceil(bitDepth / 8) : 4;
  return unsupported('DDS', width, height, channels, `unhandled pixel format ${fourCC || bitDepth}`);
}

function inspectTiff(bytes) {
  if (bytes.length < 8) throw new Error('TIFF header too short'); const little = bytes.toString('ascii',0,2) === 'II';
  if (!little && bytes.toString('ascii',0,2) !== 'MM') throw new Error('invalid TIFF byte order');
  const u16 = p => little ? bytes.readUInt16LE(p) : bytes.readUInt16BE(p), u32 = p => little ? bytes.readUInt32LE(p) : bytes.readUInt32BE(p);
  if (u16(2) !== 42) throw new Error('BigTIFF/unsupported TIFF version'); const ifd = u32(4); if (ifd + 2 > bytes.length) throw new Error('TIFF IFD outside file');
  const count = u16(ifd), tags = new Map(); for (let i = 0; i < count; i++) { const p = ifd + 2 + i * 12; if (p + 12 > bytes.length) throw new Error('truncated TIFF IFD'); const tag = u16(p), type = u16(p+2), n = u32(p+4); let value = u32(p+8); if (n === 1) value = type === 3 ? u16(p+8) : value; tags.set(tag,{type,count:n,value,at:p+8}); }
  const width = tags.get(256)?.value ?? null, height = tags.get(257)?.value ?? null, channels = tags.get(277)?.value ?? (tags.has(262) ? 1 : null), extra = tags.has(338);
  return unsupported('TIFF', width, height, channels, `pixel decode not implemented (compression ${tags.get(259)?.value ?? 'unknown'}, extraSamples ${extra})`);
}

export function inspectTextureBuffer(bytes, extension) {
  const ext = extension.toLowerCase();
  try { if (ext === '.bmp') return inspectBmp(bytes); if (ext === '.tga') return inspectTga(bytes); if (ext === '.png') return inspectPng(bytes);
    if (ext === '.jpg' || ext === '.jpeg') return inspectJpeg(bytes); if (ext === '.dds') return inspectDds(bytes); if (ext === '.tif' || ext === '.tiff') return inspectTiff(bytes);
    return unsupported(ext || 'UNKNOWN', null, null, null, 'format not in supported texture set');
  } catch (error) { return failure(ext, error); }
}
