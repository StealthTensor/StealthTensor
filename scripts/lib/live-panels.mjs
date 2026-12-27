// Two half-width panels about what is current. Drawn by the daily build and,
// from the same code, by the live endpoint.
import { CELL, DOT_STROKE, ditherGrid, dotPaths } from './dither.mjs';
import { WIDTH, document, edges, mono, monoWidth, rect, sans, sansWidth, sidesOf, truncate, twoSizes } from './svg.mjs';

const HALF = WIDTH / 2;
const HEIGHT = 186;
const PAD = 20;
const HALF_SMALL = 240; // shown narrower than this, it is on a phone
const FIGURE_X = 134;
const LABEL_ROOM = FIGURE_X - PAD - 8; // left of the bars
const INNER = HALF - 2 * PAD;
const SHORT_NAMES = { 'Jupyter Notebook': 'Jupyter' };
export const ACTIVITY_DAYS = 30;

const dayMonth = iso => {
  const date = new Date(iso);
  return `${date.getUTCDate()} ${date.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })}`;
};

/** The repository pushed to last, leaving out the ones named in `hidden`. */
export const latestPush = (repos, hidden) =>
  repos.filter(repo => !hidden.includes(repo.name)).sort((a, b) => b.pushedAt.localeCompare(a.pushedAt))[0];

/** The `count` biggest languages, each as its share of all code. */
export function languageShares(repos, count) {
  const entries = repos.flatMap(repo => Object.entries(repo.languages));
  const all = entries.reduce((sum, [, size]) => sum + size, 0);
  const sizeOf = name => entries.filter(entry => entry[0] === name).reduce((sum, [, size]) => sum + size, 0);
  return [...new Set(entries.map(([name]) => name))]
    .map(name => ({ name, share: sizeOf(name) / all }))
    .sort((a, b) => b.share - a.share)
    .slice(0, count);
}

function drawDots(cols, rows, sample, theme, origin) {
  const paths = [...dotPaths(ditherGrid(cols, rows, sample), dot => dot.tone, origin)];
  return `<g ${DOT_STROKE}>${paths.map(([tone, data]) => `<path stroke="${theme[tone]}" d="${data}"/>`).join('')}</g>`;
}

/** One bar per day; today is lit. A day without contributions keeps a faint foot. */
function dayBars(days, { pitch, rows }, theme, origin) {
  const peak = Math.max(1, ...days.map(day => day.count));
  const sample = (col, row) => {
    const index = Math.floor(col / pitch);
    if (col % pitch === pitch - 1) return null;
    const tall = Math.round((days[index].count / peak) * rows);
    if (tall === 0) return row === rows - 1 ? { light: 1, tone: 'dim' } : null;
    const depth = row - (rows - tall);
    if (depth < 0) return null;
    if (index === days.length - 1) return { light: 1, tone: 'accent' };
    return depth < 2 ? { light: 1, tone: 'ink' } : { light: 0.85 - (0.6 * depth) / rows, tone: 'mid' };
  };
  return drawDots(days.length * pitch, rows, sample, theme, origin);
}

/** A filled length over a faint track. The largest language is lit. */
function shareBar(filled, cols, isFirst, theme, origin) {
  const sample = col => {
    if (col >= filled) return { light: 0.2, tone: 'dim' };
    return isFirst ? { light: 1, tone: 'accent' } : { light: 0.8, tone: 'ink' };
  };
  return drawDots(cols, 4, sample, theme, origin);
}

const label = (name, note, theme) =>
  rect(PAD, 24, 6, 6, theme.accent) +
  mono(PAD + 14, 31, name, { fill: theme.quiet }) +
  mono(HALF - PAD, 31, note, { fill: theme.quiet, anchor: 'end' });

const panel = (title, large, small, index, theme) => {
  const sizes = twoSizes(HALF_SMALL, large, small);
  return document({
    width: HALF,
    height: HEIGHT,
    title,
    theme,
    fonts: ['sans', 'mono'],
    css: sizes.css,
    body: sizes.body + edges(HALF, HEIGHT, theme.frame, sidesOf(index)),
  });
};

export function activity({ days, repos }, config, index, theme) {
  const recent = days.slice(-ACTIVITY_DAYS);
  const total = recent.reduce((sum, day) => sum + day.count, 0).toLocaleString('en-US');
  const push = latestPush(repos, config.hiddenPushes);
  const pushedOn = push && dayMonth(push.pushedAt);
  const pushLabel = 'latest public push';
  const dateRoom = push ? monoWidth(pushedOn) + 12 : 0;
  const nameRoom = INNER - dateRoom - sansWidth(pushLabel, 14) - 16;
  const totalSize = Math.min(44, LABEL_ROOM / sansWidth(total, 1));
  const footer = push
    ? rect(0, 147, HALF, 1, theme.rule) +
      sans(PAD, 171, pushLabel, { size: 14, fill: theme.quiet }) +
      sans(HALF - PAD - dateRoom, 171, truncate(push.name, 14, nameRoom), { size: 14, fill: theme.ink, weight: 500, anchor: 'end' }) +
      mono(HALF - PAD, 170, pushedOn, { fill: theme.quiet, anchor: 'end' })
    : '';
  const large =
    label('last 30 days', 'today is lit', theme) +
    sans(PAD - 2, 104, total, { size: totalSize, fill: theme.ink, weight: 600, tracking: -0.04 }) +
    sans(PAD, 126, 'contributions', { size: 14, fill: theme.quiet }) +
    dayBars(recent, { pitch: 3, rows: 28 }, theme, { x0: FIGURE_X, y0: 45 }) +
    footer;
  const small =
    sans(PAD, 46, `${total} in 30 days`, { size: 38, fill: theme.ink, weight: 600 }) +
    dayBars(recent, { pitch: 4, rows: 24 }, theme, { x0: PAD, y0: 62 }) +
    (push ? sans(PAD, 170, truncate(`latest: ${push.name}`, 28, INNER), { size: 28, fill: theme.quiet }) : '');
  return panel(`${total} contributions in the last 30 days`, large, small, index, theme);
}

export function languages({ repos }, index, theme) {
  const shares = languageShares(repos, 4).map(entry => ({ ...entry, name: SHORT_NAMES[entry.name] ?? entry.name }));
  const percent = share => `${Math.round(share * 100)}%`;
  const COLS = 78;
  const filled = share => Math.max(1, Math.round((share / shares[0].share) * COLS));
  const large =
    label('languages', `${repos.length} public repos`, theme) +
    shares
      .map(({ name, share }, i) => {
        const y = 66 + i * 31;
        return (
          sans(PAD, y, truncate(name, 16, LABEL_ROOM), { size: 16, fill: theme.ink, weight: 500 }) +
          shareBar(filled(share), COLS, i === 0, theme, { x0: FIGURE_X, y0: y - 11 }) +
          mono(HALF - PAD, y - 1, percent(share), { fill: theme.quiet, anchor: 'end' })
        );
      })
      .join('');
  const small = shares
    .slice(0, 3)
    .map(({ name, share }, i) => {
      const y = 50 + i * 53;
      return (
        sans(PAD, y, truncate(name, i === 0 ? 38 : 32, INNER - 90), { size: i === 0 ? 38 : 32, fill: i === 0 ? theme.ink : theme.quiet, weight: i === 0 ? 600 : 400 }) +
        sans(HALF - PAD, y, percent(share), { size: 32, fill: i === 0 ? theme.accent : theme.quiet, anchor: 'end' })
      );
    })
    .join('');
  return panel(`Languages: ${shares.map(({ name, share }) => `${name} ${percent(share)}`).join(', ')}`, large, small, index, theme);
}
