// Every panel below the header. Each is one image, so each can be one link.
import { ART, ART_COLS, ART_ROWS } from './art.mjs';
import { hex } from './cipher.mjs';
import { CELL, DOT_STROKE, ditherGrid, dotPaths } from './dither.mjs';
import { WIDTH, block, document, edges, mono, monoWidth, rect, sans, sidesOf, twoSizes, wrap } from './svg.mjs';

const HALF = WIDTH / 2;
const PAD = 20;
const HALF_SMALL = 240; // a half-width panel shown narrower than this is on a phone
const FULL_SMALL = 520;
const compact = count => (count >= 1000 ? `${Math.round(count / 1000)}k` : String(count));

export function upstream(entry, pull, index, theme) {
  const height = 98;
  const stars = `${compact(pull.stars)} stars`;
  const merged = new Date(`${pull.mergedAt}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const large =
    rect(PAD, 24, 6, 6, theme.accent) +
    mono(PAD + 14, 31, `merged into ${entry.project}`, { fill: theme.quiet }) +
    mono(HALF - PAD, 31, stars, { fill: theme.quiet, anchor: 'end' }) +
    sans(PAD, 58, entry.what, { size: 16, fill: theme.ink, weight: 500 }) +
    mono(PAD, 80, `#${entry.number}  +${pull.additions} -${pull.deletions}  ${merged}`, { fill: theme.quiet });
  const small =
    sans(PAD, 46, entry.short ?? entry.project, { size: 38, fill: theme.ink, weight: 600 }) +
    sans(PAD, 80, `merged PR, ${stars}`, { size: 28, fill: theme.quiet });
  const sizes = twoSizes(HALF_SMALL, large, small);
  return document({
    width: HALF,
    height,
    title: `Merged into ${entry.project}: ${entry.what}`,
    theme,
    fonts: ['sans', 'mono'],
    css: sizes.css,
    body: sizes.body + edges(HALF, height, theme.frame, sidesOf(index)),
  });
}

export function card(project, index, theme, isLight) {
  const FIGURE = ART_ROWS * CELL;
  const height = FIGURE + 98;
  const dots = ditherGrid(ART_COLS, ART_ROWS, ART[project.art]({ isLight }));
  const art = [...dotPaths(dots, dot => dot.tone)]
    .map(([tone, data]) => `<path stroke="${theme[tone]}" d="${data}"/>`)
    .join('');
  const what = wrap(project.what, HALF - 2 * PAD, 14, 2);
  const large =
    sans(PAD, FIGURE + 34, project.name, { size: 22, fill: theme.ink, weight: 600, tracking: -0.02 }) +
    mono(HALF - PAD, FIGURE + 32, project.tech, { fill: theme.quiet, anchor: 'end' }) +
    block(what, PAD, FIGURE + 58, 20, (x, y, line) => sans(x, y, line, { size: 14, fill: theme.quiet }));
  const small =
    sans(PAD, FIGURE + 46, project.name, { size: 42, fill: theme.ink, weight: 600, tracking: -0.02 }) +
    sans(PAD, FIGURE + 81, project.short, { size: 29, fill: theme.quiet });
  const sizes = twoSizes(HALF_SMALL, large, small);
  return document({
    width: HALF,
    height,
    title: `${project.name}: ${project.what}`,
    theme,
    fonts: ['sans', 'mono'],
    css: sizes.css,
    body: `<g ${DOT_STROKE}>${art}</g>` + rect(0, FIGURE, HALF, 1, theme.rule) + sizes.body + edges(HALF, height, theme.frame, sidesOf(index)),
  });
}

export function row(project, theme) {
  const height = 64; // shorter, and a phone's line height would open gaps between rows
  const large =
    sans(PAD, 38, project.name, { size: 17, fill: theme.ink, weight: 600, tracking: -0.01 }) +
    sans(WIDTH / 4 + PAD, 38, project.what, { size: 14, fill: theme.quiet }) +
    mono(WIDTH - PAD, 37, project.tech, { fill: theme.quiet, anchor: 'end' });
  const small =
    sans(PAD, 43, project.name, { size: 34, fill: theme.ink, weight: 600 }) +
    sans(WIDTH - PAD, 43, project.short, { size: 29, fill: theme.quiet, anchor: 'end' });
  const sizes = twoSizes(FULL_SMALL, large, small);
  return document({
    width: WIDTH,
    height,
    title: `${project.name}: ${project.what}`,
    theme,
    fonts: ['sans', 'mono'],
    css: sizes.css,
    body: sizes.body + edges(WIDTH, height, theme.frame, ['top', 'left', 'right']),
  });
}

/** The encoded bytes. The first one, lit, is the key. */
export function hexPanel(bytes, theme) {
  const PER_ROW = 32;
  const height = 76;
  const cell = monoWidth('00 ');
  const line = (start, y) => {
    const values = bytes.slice(start, start + PER_ROW);
    return (
      mono(PAD, y, start.toString(16).padStart(8, '0'), { fill: theme.quiet }) +
      values
        .map((byte, i) => mono(PAD + monoWidth('00000000  ') + i * cell + (i >= PER_ROW / 2 ? 7 : 0), y, hex(byte), {
          fill: start + i === 0 ? theme.accent : theme.ink,
        }))
        .join('')
    );
  };
  const SMALL_ROW = 16;
  const smallLine = (start, y) =>
    bytes
      .slice(start, start + SMALL_ROW)
      .map((byte, i) => mono(PAD + i * 51, y, hex(byte), { size: 33, fill: start + i === 0 ? theme.accent : theme.quiet }))
      .join('');
  const sizes = twoSizes(FULL_SMALL, line(0, 32) + line(PER_ROW, 54), smallLine(0, 34) + smallLine(SMALL_ROW, 66));
  return document({
    width: WIDTH,
    height,
    title: 'Sixty-four encoded bytes',
    theme,
    fonts: ['mono'],
    css: sizes.css,
    body: sizes.body + edges(WIDTH, height, theme.frame, ['top', 'left', 'right', 'bottom']),
  });
}
