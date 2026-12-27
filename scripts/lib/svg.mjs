// SVG building blocks: embedded fonts, text, rules and the document shell.
import { readFileSync } from 'node:fs';

const FONT_DIR = new URL('../../fonts/', import.meta.url);
const embed = (family, file, weight) => {
  const data = readFileSync(new URL(file, FONT_DIR)).toString('base64');
  return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${data}) format('woff2')}`;
};
const FONTS = {
  sans: embed('Instrument Sans', 'instrument-sans.woff2', '400 700'),
  mono: embed('Departure Mono', 'departure-mono.woff2', 400),
};
const FALLBACK = { sans: "'Instrument Sans',system-ui,sans-serif", mono: "'Departure Mono',ui-monospace,monospace" };

const SANS_WIDTHS = JSON.parse(readFileSync(new URL('instrument-sans.widths.json', FONT_DIR), 'utf8'));
export const WIDTH = 846; // the exact width of a README column, so cells land on pixels
const WIDEST = 1;
export const MONO = 11; // Departure Mono is a pixel font: 11 px is its native size
export const monoWidth = (content, size = MONO) => (content.length * size * 7) / 11;
export const sansWidth = (content, size) =>
  [...content].reduce((sum, char) => sum + (SANS_WIDTHS[char] ?? WIDEST), 0) * size;

/** The text, or as much of it as fits the width, ending in dots. */
export function truncate(content, size, width) {
  if (sansWidth(content, size) <= width) return content;
  let kept = content;
  while (kept && sansWidth(`${kept}...`, size) > width) kept = kept.slice(0, -1);
  return `${kept}...`;
}

export const escapeXml = value =>
  String(value).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

function breakLines(content, width, size) {
  const out = [''];
  for (const word of content.split(' ')) {
    const next = out.at(-1) ? `${out.at(-1)} ${word}` : word;
    if (sansWidth(next, size) <= width || !out.at(-1)) out[out.length - 1] = next;
    else out.push(word);
  }
  return out;
}

/**
 * Breaks text into lines that fit, then narrows the measure as far as it goes
 * without adding a line, so no word is left alone at the end. Throws when the
 * text needs more than `lines`.
 */
export function wrap(content, width, size, lines) {
  let best = breakLines(content, width, size);
  if (best.length > lines) throw new Error(`"${content}" needs ${best.length} lines, only ${lines} fit`);
  const fits = (candidate, limit) => candidate.length === best.length && candidate.every(line => sansWidth(line, size) <= limit);
  for (let limit = width - size; limit > 0; limit -= size) {
    const candidate = breakLines(content, limit, size);
    if (!fits(candidate, limit)) break;
    best = candidate;
  }
  return best;
}

const text = family => (x, y, content, { size = MONO, fill, anchor, weight, tracking } = {}) => {
  const extra = [
    anchor && `text-anchor="${anchor}"`,
    weight && `font-weight="${weight}"`,
    tracking && `letter-spacing="${tracking}em"`,
  ].filter(Boolean);
  return `<text x="${x}" y="${y}" font-family="${FALLBACK[family]}" font-size="${size}" fill="${fill}" ${extra.join(' ')} xml:space="preserve">${escapeXml(content)}</text>`;
};
export const mono = text('mono');
export const sans = text('sans');

export const block = (lines, x, y, leading, draw) => lines.map((line, i) => draw(x, y + i * leading, line)).join('');
export const rect = (x, y, width, height, fill) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;

/** Hairlines on the named edges, so neighbouring panels share one line. */
export function edges(width, height, colour, sides) {
  const lines = {
    top: rect(0, 0, width, 1, colour),
    left: rect(0, 0, 1, height, colour),
    right: rect(width - 1, 0, 1, height, colour),
    bottom: rect(0, height - 1, width, 1, colour),
  };
  return sides.map(side => lines[side]).join('');
}

/** The edges a half-width panel draws: the right one of a pair closes the row. */
export const sidesOf = index => (index % 2 === 0 ? ['top', 'left'] : ['top', 'left', 'right']);

/**
 * Two layouts in one file. A media query inside an SVG image sees the size
 * the image is shown at, so small screens get larger type and less of it.
 */
export function twoSizes(breakpoint, large, small) {
  return {
    css: `.s{display:none}@media(max-width:${breakpoint}px){.l{display:none}.s{display:inline}}`,
    body: `<g class="l">${large}</g><g class="s">${small}</g>`,
  };
}

export function document({ width, height, title, theme, fonts, css = '', body }) {
  const faces = fonts.map(name => FONTS[name]).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img"><title>${escapeXml(title)}</title><style>${faces}${css}</style>${rect(0, 0, width, height, theme.ground)}${body}</svg>\n`;
}
