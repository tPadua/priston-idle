#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const help = `PWeb player screenshot comparison (PNG only; no resizing or automatic alignment)

Usage:
  node tools/pweb-player-visual-compare.mjs official.png lab.png [options]

Options:
  --out DIR                    Output directory (default: pweb-player-visual-comparison)
  --crop-a x,y,w,h             Crop official image before comparison
  --crop-b x,y,w,h             Crop lab image before comparison
  --shift-b dx,dy              Move lab crop by this offset in the output frame
  --background-a r,g,b         Official background color used for silhouette masks
  --background-b r,g,b         Lab background color used for silhouette masks
  --mask-tolerance N           RGB channel distance threshold; default 14
  --edge-threshold N           Sobel magnitude threshold; default 72

Writes metrics.json, absolute-diff.png, overlay.png, edge-comparison.png,
silhouette-diff.png, alpha-diff.png, and a coarse perceptual-diff.png. Scores are evidence, not a parity verdict.`;

function fail(message) {console.error(`${message}\n\n${help}`);process.exit(2);}
function parseTuple(value, name, length) {
  const result = String(value).split(',').map(Number);
  if (result.length !== length || result.some(item => !Number.isFinite(item))) fail(`${name} must contain ${length} comma-separated numbers`);
  return result;
}

const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {let c = n;for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;crcTable[n] = c >>> 0;}
function crc32(buffer) {let c = 0xffffffff;for (const byte of buffer) c = crcTable[(c ^ byte) & 255] ^ (c >>> 8);return (c ^ 0xffffffff) >>> 0;}
function chunk(type, data) {
  const name = Buffer.from(type), length = Buffer.alloc(4), checksum = Buffer.alloc(4);
  length.writeUInt32BE(data.length);checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}
function encodePng(width, height, rgba) {
  const header = Buffer.alloc(13);header.writeUInt32BE(width, 0);header.writeUInt32BE(height, 4);header[8] = 8;header[9] = 6;
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) rgba.copy(raw, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function paeth(a, b, c) {const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;}
function decodePng(filename) {
  const source = fs.readFileSync(filename);
  if (source.length < 33 || !source.subarray(0, 8).equals(signature)) throw new Error(`${filename}: not a PNG`);
  let width, height, depth, type, interlace, palette, transparency, ended = false;
  const idat = [];
  for (let offset = 8; offset + 12 <= source.length;) {
    const size = source.readUInt32BE(offset), name = source.toString('ascii', offset + 4, offset + 8), data = source.subarray(offset + 8, offset + 8 + size);
    if (offset + 12 + size > source.length) throw new Error(`${filename}: truncated ${name} chunk`);
    if (name === 'IHDR') {width = data.readUInt32BE(0);height = data.readUInt32BE(4);depth = data[8];type = data[9];interlace = data[12];}
    else if (name === 'PLTE') palette = data;
    else if (name === 'tRNS') transparency = data;
    else if (name === 'IDAT') idat.push(data);
    else if (name === 'IEND') {ended = true;break;}
    offset += size + 12;
  }
  if (!ended || !width || !height || depth !== 8 || interlace !== 0) throw new Error(`${filename}: supports non-interlaced 8-bit PNG only`);
  const channels = ({0: 1, 2: 3, 3: 1, 4: 2, 6: 4})[type];
  if (!channels || (type === 3 && !palette)) throw new Error(`${filename}: unsupported PNG color type ${type}`);
  const bpp = channels, rowBytes = width * channels, decoded = zlib.inflateSync(Buffer.concat(idat));
  if (decoded.length !== height * (rowBytes + 1)) throw new Error(`${filename}: decompressed pixel length mismatch`);
  const raw = Buffer.alloc(height * rowBytes);
  for (let y = 0; y < height; y++) {
    const filter = decoded[y * (rowBytes + 1)], from = y * (rowBytes + 1) + 1, to = y * rowBytes;
    for (let x = 0; x < rowBytes; x++) {
      const value = decoded[from + x], left = x >= bpp ? raw[to + x - bpp] : 0, up = y > 0 ? raw[to + x - rowBytes] : 0, upperLeft = y > 0 && x >= bpp ? raw[to + x - rowBytes - bpp] : 0;
      raw[to + x] = (value + (filter === 1 ? left : filter === 2 ? up : filter === 3 ? Math.floor((left + up) / 2) : filter === 4 ? paeth(left, up, upperLeft) : filter === 0 ? 0 : (() => {throw new Error(`${filename}: unsupported PNG filter ${filter}`);})())) & 255;
    }
  }
  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const s = i * channels, d = i * 4;
    if (type === 6) {rgba[d] = raw[s];rgba[d + 1] = raw[s + 1];rgba[d + 2] = raw[s + 2];rgba[d + 3] = raw[s + 3];}
    else if (type === 2) {rgba[d] = raw[s];rgba[d + 1] = raw[s + 1];rgba[d + 2] = raw[s + 2];rgba[d + 3] = 255;}
    else if (type === 0) {rgba[d] = rgba[d + 1] = rgba[d + 2] = raw[s];rgba[d + 3] = 255;}
    else if (type === 4) {rgba[d] = rgba[d + 1] = rgba[d + 2] = raw[s];rgba[d + 3] = raw[s + 1];}
    else {const index = raw[s], p = index * 3;rgba[d] = palette[p];rgba[d + 1] = palette[p + 1];rgba[d + 2] = palette[p + 2];rgba[d + 3] = transparency?.[index] ?? 255;}
  }
  return {width, height, rgba};
}
function crop(image, tuple, name) {
  const [x, y, width, height] = tuple ?? [0, 0, image.width, image.height];
  if (![x, y, width, height].every(Number.isInteger) || x < 0 || y < 0 || width <= 0 || height <= 0 || x + width > image.width || y + height > image.height) fail(`${name} crop is outside its image or has invalid dimensions`);
  const data = Buffer.alloc(width * height * 4);
  for (let row = 0; row < height; row++) image.rgba.copy(data, row * width * 4, ((y + row) * image.width + x) * 4, ((y + row) * image.width + x + width) * 4);
  return {width, height, rgba: data};
}
function box(mask, width, height) {let minX = width, minY = height, maxX = -1, maxY = -1, count = 0;for (let i = 0; i < mask.length; i++) if (mask[i]) {const x = i % width, y = Math.floor(i / width);minX = Math.min(minX, x);minY = Math.min(minY, y);maxX = Math.max(maxX, x);maxY = Math.max(maxY, y);count++;}return count ? {x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1, pixels: count} : null;}
function estimateBackground(image) {const samples = [];for (const [x0, y0] of [[0, 0], [Math.max(0, image.width - 8), 0], [0, Math.max(0, image.height - 8)], [Math.max(0, image.width - 8), Math.max(0, image.height - 8)]]) for (let y = y0; y < Math.min(image.height, y0 + 8); y++) for (let x = x0; x < Math.min(image.width, x0 + 8); x++) {const i = (y * image.width + x) * 4;samples.push([image.rgba[i], image.rgba[i + 1], image.rgba[i + 2]]);}return [0, 1, 2].map(axis => {const values = samples.map(rgb => rgb[axis]).sort((a, b) => a - b);return values[Math.floor(values.length / 2)] ?? 0;});}
function maskFor(image, background, tolerance, shiftX = 0, shiftY = 0, outputWidth = image.width, outputHeight = image.height) {const mask = new Uint8Array(outputWidth * outputHeight);for (let y = 0; y < outputHeight; y++) for (let x = 0; x < outputWidth; x++) {const sourceX = x - shiftX, sourceY = y - shiftY;if (sourceX < 0 || sourceY < 0 || sourceX >= image.width || sourceY >= image.height) continue;const i = (sourceY * image.width + sourceX) * 4, distance = Math.max(Math.abs(image.rgba[i] - background[0]), Math.abs(image.rgba[i + 1] - background[1]), Math.abs(image.rgba[i + 2] - background[2]));mask[y * outputWidth + x] = image.rgba[i + 3] > 0 && distance > tolerance ? 1 : 0;}return mask;}
function sobelMask(mask, width, height, threshold) {const edge = new Uint8Array(mask.length), sample = (x, y) => x < 0 || y < 0 || x >= width || y >= height ? 0 : mask[y * width + x] * 255;for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {const gx = -sample(x - 1, y - 1) + sample(x + 1, y - 1) - 2 * sample(x - 1, y) + 2 * sample(x + 1, y) - sample(x - 1, y + 1) + sample(x + 1, y + 1), gy = -sample(x - 1, y - 1) - 2 * sample(x, y - 1) - sample(x + 1, y - 1) + sample(x - 1, y + 1) + 2 * sample(x, y + 1) + sample(x + 1, y + 1);edge[y * width + x] = Math.hypot(gx, gy) >= threshold ? 1 : 0;}return edge;}
function writeImage(directory, filename, width, height, pixels) {fs.writeFileSync(path.join(directory, filename), encodePng(width, height, pixels));}

const argv = process.argv.slice(2);
if (!argv.length || argv.includes('--help')) {console.log(help);process.exit(argv.includes('--help') ? 0 : 2);}
const positional = [], options = {};
for (let i = 0; i < argv.length; i++) {const item = argv[i];if (!item.startsWith('--')) {positional.push(item);continue;}const value = argv[++i];if (value === undefined) fail(`Missing value for ${item}`);options[item] = value;}
if (positional.length !== 2) fail('Provide exactly two PNG screenshot paths');
const official = decodePng(positional[0]), lab = decodePng(positional[1]);
const a = crop(official, options['--crop-a'] ? parseTuple(options['--crop-a'], '--crop-a', 4) : null, 'official'), b = crop(lab, options['--crop-b'] ? parseTuple(options['--crop-b'], '--crop-b', 4) : null, 'lab');
if (a.width !== b.width || a.height !== b.height) fail(`Crops must have equal dimensions (${a.width}×${a.height} vs ${b.width}×${b.height}); choose explicit crops instead of resizing`);
const [shiftX, shiftY] = options['--shift-b'] ? parseTuple(options['--shift-b'], '--shift-b', 2) : [0, 0];
if (!Number.isInteger(shiftX) || !Number.isInteger(shiftY)) fail('--shift-b values must be integer pixels');
const maskTolerance = Number(options['--mask-tolerance'] ?? 14), edgeThreshold = Number(options['--edge-threshold'] ?? 72);
if (!Number.isFinite(maskTolerance) || !Number.isFinite(edgeThreshold)) fail('mask and edge thresholds must be numbers');
const backgroundA = options['--background-a'] ? parseTuple(options['--background-a'], '--background-a', 3) : estimateBackground(a);
const backgroundB = options['--background-b'] ? parseTuple(options['--background-b'], '--background-b', 3) : estimateBackground(b);
const {width, height} = a, alignedB = Buffer.alloc(width * height * 4), diff = Buffer.alloc(width * height * 4), overlay = Buffer.alloc(width * height * 4), alphaDiff = Buffer.alloc(width * height * 4);
let sumSquares = 0, sumAbsolute = 0, maximum = 0, changedPixels = 0, alphaSquares = 0, alphaChangedPixels = 0, comparedChannels = 0;
for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
  const ai = (y * width + x) * 4, bx = x - shiftX, by = y - shiftY, bi = bx >= 0 && by >= 0 && bx < width && by < height ? (by * width + bx) * 4 : -1;
  for (let channel = 0; channel < 4; channel++) {
    const av = a.rgba[ai + channel], bv = bi < 0 ? 0 : b.rgba[bi + channel];alignedB[ai + channel] = bv;
    const delta = Math.abs(av - bv);if (channel < 3) {sumSquares += delta * delta;sumAbsolute += delta;comparedChannels++;maximum = Math.max(maximum, delta);if (delta) changedPixels++;}else {alphaSquares += delta * delta;if (delta) alphaChangedPixels++;}
    diff[ai + channel] = channel === 3 ? 255 : Math.min(255, delta * 4);overlay[ai + channel] = channel === 3 ? 255 : Math.round((av + bv) / 2);alphaDiff[ai + channel] = channel === 3 ? 255 : delta;
  }
  alphaDiff[ai + 3] = 255;
}
const shiftedB = {width, height, rgba: alignedB};
const maskA = maskFor(a, backgroundA, maskTolerance, 0, 0, width, height), maskB = maskFor(b, backgroundB, maskTolerance, shiftX, shiftY, width, height);
const boxA = box(maskA, width, height), boxB = box(maskB, width, height);
let intersection = 0, union = 0, maskDifference = 0;
const silhouette = Buffer.alloc(width * height * 4);
for (let i = 0; i < maskA.length; i++) {const av = maskA[i], bv = maskB[i];intersection += av && bv ? 1 : 0;union += av || bv ? 1 : 0;if (av !== bv) maskDifference++;silhouette[i * 4] = av && !bv ? 255 : av && bv ? 255 : 0;silhouette[i * 4 + 1] = av && bv ? 255 : 0;silhouette[i * 4 + 2] = bv && !av ? 255 : av && bv ? 255 : 0;silhouette[i * 4 + 3] = 255;}
const edgeA = sobelMask(maskA, width, height, edgeThreshold), edgeB = sobelMask(maskB, width, height, edgeThreshold);
let edgeUnion = 0, edgeIntersection = 0, edgeDifference = 0;const edges = Buffer.alloc(width * height * 4);
for (let i = 0; i < edgeA.length; i++) {const av = edgeA[i], bv = edgeB[i];edgeUnion += av || bv ? 1 : 0;edgeIntersection += av && bv ? 1 : 0;edgeDifference += av !== bv ? 1 : 0;edges[i * 4] = av ? 255 : 0;edges[i * 4 + 1] = av && bv ? 255 : 0;edges[i * 4 + 2] = bv ? 255 : 0;edges[i * 4 + 3] = 255;}
const perceptualDiff = Buffer.alloc(width * height * 4), blockSize = 8, blocks = [];
const linearLuminance = (pixels, index) => {const decode = value => {const sample = value / 255;return sample <= 0.04045 ? sample / 12.92 : ((sample + 0.055) / 1.055) ** 2.4;};return 0.2126 * decode(pixels[index]) + 0.7152 * decode(pixels[index + 1]) + 0.0722 * decode(pixels[index + 2]);};
for (let by = 0; by < height; by += blockSize) for (let bx = 0; bx < width; bx += blockSize) {
  let aTotal = 0, bTotal = 0, count = 0;
  for (let y = by; y < Math.min(height, by + blockSize); y++) for (let x = bx; x < Math.min(width, bx + blockSize); x++) {const index = (y * width + x) * 4;aTotal += linearLuminance(a.rgba, index);bTotal += linearLuminance(alignedB, index);count++;}
  blocks.push({a: aTotal / count, b: bTotal / count, x: bx, y: by, width: Math.min(blockSize, width - bx), height: Math.min(blockSize, height - by)});
}
const meanA = blocks.reduce((sum, block) => sum + block.a, 0) / blocks.length, meanB = blocks.reduce((sum, block) => sum + block.b, 0) / blocks.length;
let varianceA = 0, varianceB = 0, covariance = 0, blockLumAbs = 0;
for (const block of blocks) {const da = block.a - meanA, db = block.b - meanB;varianceA += da * da;varianceB += db * db;covariance += da * db;blockLumAbs += Math.abs(block.a - block.b);}
varianceA /= blocks.length;varianceB /= blocks.length;covariance /= blocks.length;blockLumAbs /= blocks.length;
const c1 = 0.01 ** 2, c2 = 0.03 ** 2, blockSsim = ((2 * meanA * meanB + c1) * (2 * covariance + c2)) / ((meanA ** 2 + meanB ** 2 + c1) * (varianceA + varianceB + c2));
for (const block of blocks) {const value = Math.min(255, Math.round(Math.abs(block.a - block.b) * 255));for (let y = block.y; y < block.y + block.height; y++) for (let x = block.x; x < block.x + block.width; x++) {const i = (y * width + x) * 4;perceptualDiff[i] = perceptualDiff[i + 1] = perceptualDiff[i + 2] = value;perceptualDiff[i + 3] = 255;}}
const outDir = path.resolve(options['--out'] ?? 'pweb-player-visual-comparison');fs.mkdirSync(outDir, {recursive: true});
writeImage(outDir, 'absolute-diff.png', width, height, diff);writeImage(outDir, 'overlay.png', width, height, overlay);writeImage(outDir, 'edge-comparison.png', width, height, edges);writeImage(outDir, 'silhouette-diff.png', width, height, silhouette);writeImage(outDir, 'alpha-diff.png', width, height, alphaDiff);writeImage(outDir, 'perceptual-diff.png', width, height, perceptualDiff);
const metrics = {images: {official: path.resolve(positional[0]), lab: path.resolve(positional[1])}, alignment: {cropOfficial: options['--crop-a'] ?? `0,0,${official.width},${official.height}`, cropLab: options['--crop-b'] ?? `0,0,${lab.width},${lab.height}`, shiftLab: [shiftX, shiftY], output: {width, height}, resized: false}, thresholds: {maskTolerance, edgeThreshold, backgroundOfficial: backgroundA, backgroundLab: backgroundB}, pixels: width * height, rgb: {mae: sumAbsolute / Math.max(1, comparedChannels), rmse: Math.sqrt(sumSquares / Math.max(1, comparedChannels)), maxAbsoluteError: maximum, changedPixels, changedPixelFraction: changedPixels / Math.max(1, width * height * 3)}, alpha: {rmse: Math.sqrt(alphaSquares / Math.max(1, width * height)), changedPixels: alphaChangedPixels}, perceptual: {method: 'Coarse 8×8 block-mean linear-light luminance SSIM; diagnostic approximation, not full SSIM', coarseLuminanceSsim8pxBlocks: blockSsim, meanAbsoluteBlockLuminanceDifference: blockLumAbs, output: 'perceptual-diff.png'}, silhouette: {officialForegroundPixels: boxA?.pixels ?? 0, labForegroundPixels: boxB?.pixels ?? 0, officialBoundingBox: boxA, labBoundingBox: boxB, boundingBoxDelta: boxA && boxB ? {x: boxB.x - boxA.x, y: boxB.y - boxA.y, width: boxB.width - boxA.width, height: boxB.height - boxA.height} : null, intersectionOverUnion: union ? intersection / union : null, differentPixels: maskDifference, differentPixelFraction: maskDifference / Math.max(1, width * height)}, edges: {officialEdgePixels: edgeA.reduce((sum, value) => sum + value, 0), labEdgePixels: edgeB.reduce((sum, value) => sum + value, 0), intersectionOverUnion: edgeUnion ? edgeIntersection / edgeUnion : null, differentPixels: edgeDifference, differentPixelFraction: edgeDifference / Math.max(1, width * height)}, interpretation: 'Metrics are diagnostics only. Review alignment, background, alpha/cutout, silhouette, edges, materials, and pose together; no score alone establishes PWeb parity.', outputs: ['absolute-diff.png', 'overlay.png', 'edge-comparison.png', 'silhouette-diff.png', 'alpha-diff.png', 'perceptual-diff.png']};
fs.writeFileSync(path.join(outDir, 'metrics.json'), `${JSON.stringify(metrics, null, 2)}\n`);
console.log(JSON.stringify({outDir, width, height, rgbRmse: metrics.rgb.rmse, silhouetteIoU: metrics.silhouette.intersectionOverUnion, edgeIoU: metrics.edges.intersectionOverUnion, outputFiles: metrics.outputs.length + 1}, null, 2));
