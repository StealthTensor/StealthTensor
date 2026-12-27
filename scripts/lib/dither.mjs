// Turns a grid of light values into 1-bit dots, then into compact SVG paths.

export const CELL = 3; // px per cell; a dot is CELL - 1 wide, so dots never touch
const DOT = CELL - 1;

// The standard 8 x 8 Bayer matrix, as thresholds in 0..1.
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52,
  20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45,
  5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
].map(rank => (rank + 0.5) / 64);

export const threshold = (col, row) => BAYER[(row & 7) * 8 + (col & 7)];

/**
 * Samples every cell. `sample(col, row)` returns null for empty space or
 * { light: 0..1, tone, group? }; a cell becomes a dot when its light beats the
 * threshold. Returns dots as { col, row, tone, group }.
 */
export function ditherGrid(cols, rows, sample) {
  const dots = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const cell = sample(col, row);
      if (cell && cell.light > threshold(col, row)) {
        dots.push({ col, row, tone: cell.tone, group: cell.group ?? '' });
      }
    }
  }
  return dots;
}

/**
 * One path per key. Neighbouring dots on a row share one dashed line, since a
 * dash pattern restarts on every subpath: a run of n dots costs a few bytes.
 */
export function dotPaths(dots, keyOf, { x0 = 0, y0 = 0 } = {}) {
  const runs = new Map();
  for (const dot of dots) {
    const key = keyOf(dot);
    const list = runs.get(key) ?? [];
    const last = list.at(-1);
    if (last && last.row === dot.row && last.col + last.length === dot.col) last.length += 1;
    else list.push({ row: dot.row, col: dot.col, length: 1 });
    runs.set(key, list);
  }
  return new Map([...runs].map(([key, list]) => [key, pathData(list, x0, y0)]));
}

function pathData(list, x0, y0) {
  let penX = 0;
  let penY = 0;
  let data = '';
  for (const { row, col, length } of list) {
    const x = x0 + col * CELL;
    const y = y0 + row * CELL + DOT / 2;
    const width = length * CELL - 1;
    data += `m${x - penX} ${y - penY}h${width}`;
    penX = x + width;
    penY = y;
  }
  return data;
}

export const DOT_STROKE = `stroke-width="${DOT}" stroke-dasharray="${DOT} ${CELL - DOT}" fill="none"`;
