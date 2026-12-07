export function toBrowserWaveContainer(value) {
  const source = Buffer.isBuffer(value) ? value : Buffer.from(value);
  if (source.length < 12 || source.toString('ascii', 0, 4) !== 'JODO' || source.toString('ascii', 8, 12) !== 'WAVE') {
    return source;
  }

  const browserWave = Buffer.from(source);
  browserWave.write('RIFF', 0, 'ascii');
  return browserWave;
}
