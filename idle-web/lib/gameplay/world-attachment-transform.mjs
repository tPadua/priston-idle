// Equipment GLBs use the same normalized model-local world units as the
// rendered character. Convert only the source X/Y/Z basis order to web X/Z/Y;
// scaling this matrix by fONE again would shrink already-normalized equipment.
export function sourceHandMatrixToWebElements(source) {
  if (!Array.isArray(source) || source.length !== 16 || !source.every(Number.isFinite)) {
    throw new TypeError('Source hand transform must contain 16 finite matrix values');
  }

  // Input is the source runtime's row-major matrix. The output uses Three's
  // column-major element order and conjugates the basis by the Y/Z swap.
  return [
    source[0], source[2], source[1], 0,
    source[8], source[10], source[9], 0,
    source[4], source[6], source[5], 0,
    source[12], source[14], source[13], 1,
  ];
}
