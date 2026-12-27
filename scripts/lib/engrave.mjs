// Turns what the camera sees into four flat colours: light becomes dot
// density, with contour lines and strata drawn in, as on an engraved map.
import { COLS } from './camera.mjs';
import { threshold } from './dither.mjs';

export const TONES = ['ground', 'ink', 'mid', 'accent']; // a cell holds an index into this
const CONTOUR = 2.1; // height between contour lines
const STRATUM = 1.3;
const RIDGE = 2.2; // a jump in distance this big is the edge of a ridge
const CAP = { reach: 2.4, from: 0.5 }; // how much of the highest summit is coloured

const clamp = value => Math.min(1, Math.max(0, value));
const crosses = (a, b, gap) => Math.floor((a + 20) / gap) !== Math.floor((b + 20) / gap);

function wall(cell, under) {
  if (cell.below < 0.45) return 0.95;
  const isStratum = under && under.kind === cell.kind && crosses(cell.z, under.z, STRATUM);
  return (cell.kind === 'front' ? 0.3 : 0.1) + (isStratum ? 0.32 : 0);
}

function slope(cell, above, left) {
  const isRidge = !above || (above.kind === 'land' && above.distance - cell.distance > RIDGE);
  if (isRidge) return 1;
  const light = 0.03 + 0.74 * cell.sun ** 1.25 + 0.12 * cell.level;
  const isContour = [above, left].some(near => near?.kind === 'land' && crosses(near.z, cell.z, CONTOUR));
  if (!isContour) return light;
  return light > 0.42 ? light - 0.4 : light + 0.33;
}

/** One picture as tone indexes. On light paper the same light is drawn as ink left out. */
export function engrave(cells, { busiest }, lift, isLight) {
  const isCap = cell =>
    busiest && Math.hypot(cell.x - busiest.x, (cell.y - busiest.y) / 2) < CAP.reach && cell.z > CAP.from * busiest.z * lift;
  return cells.map((cell, i) => {
    if (!cell) return 0;
    const [col, row] = [i % COLS, Math.floor(i / COLS)];
    let light;
    let tone;
    if (cell.kind !== 'land') {
      light = wall(cell, cells[i + COLS]);
      if (isLight) light = 0.35 + 0.5 * (1 - light);
      tone = 'mid';
    } else {
      light = slope(cell, row > 0 ? cells[i - COLS] : null, col > 0 ? cells[i - 1] : null);
      if (isLight) light = 0.06 + 0.9 * (1 - light);
      tone = (isLight ? light : cell.sun) > 0.5 ? 'ink' : 'mid';
      if (isCap(cell)) [light, tone] = [0.4 + 0.6 * light, 'accent'];
    }
    return clamp(light) > threshold(col, row) ? TONES.indexOf(tone) : 0;
  });
}
