// The header's short film: the calendar as a flat map, then the camera swings
// down and the land rises. It plays once and stays on the last frame.
import { COLS, ROWS, picture, viewAt } from './camera.mjs';
import { TONES, engrave } from './engrave.mjs';
import { png } from './png.mjs';
import { relief } from './relief.mjs';

const FRAMES = 16;
const HOLD = 0.6; // seconds on the map before it moves
const LENGTH = 1.7;
export const CELL = 2; // px per cell, so 423 cells fill the 846 px column
export const LANDED = HOLD + LENGTH; // when the labels may appear

const ease = t => 1 - (1 - t) ** 3;

/** Everything the camera sees, once for both themes. The last view is the finished one. */
export function shoot(days, frames = FRAMES) {
  const land = relief(days);
  const views = Array.from({ length: frames }, (_, i) => viewAt(land, frames === 1 ? 1 : ease(i / (frames - 1))));
  return { land, view: views.at(-1), pictures: views.map(view => ({ cells: picture(land, view), lift: view.lift })) };
}

export const FILM_CSS =
  '@keyframes film{from{transform:none}}@keyframes show{from{opacity:0}}' +
  '.f{image-rendering:auto}@media(min-width:846px){.f{image-rendering:pixelated}}' +
  `.n{animation:show .5s ${LANDED}s backwards}` +
  '@media(prefers-reduced-motion:reduce){.f,.n{animation:none!important}}';

/** The frames stacked in one image that steps upwards behind a window. */
export function film({ land, pictures }, theme, isLight) {
  const pixels = pictures.flatMap(({ cells, lift }) => engrave(cells, land, lift, isLight));
  const strip = png(pixels, COLS, TONES.map(tone => theme[tone])).toString('base64');
  const steps = pictures.length - 1;
  const motion = steps > 0 ? `transform:translateY(${-steps * ROWS}px);animation:film ${LENGTH}s steps(${steps}) ${HOLD}s backwards` : '';
  return (
    `<svg width="${COLS * CELL}" height="${ROWS * CELL}" viewBox="0 0 ${COLS} ${ROWS}">` +
    `<image class="f" width="${COLS}" height="${ROWS * pictures.length}" style="${motion}" href="data:image/png;base64,${strip}"/></svg>`
  );
}
