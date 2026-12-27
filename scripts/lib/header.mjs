// The header: the land of contributions over the name and two lines about me.
import { BASE, ROWS } from './camera.mjs';
import { CELL, FILM_CSS, film } from './film.mjs';
import { WIDTH, block, document, edges, mono, monoWidth, rect, sans, sansWidth, twoSizes, wrap } from './svg.mjs';

const HALF = WIDTH / 2;
const PAD = 20;
const FIGURE = ROWS * CELL;
const INFO = 146;

const monthYear = date =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** Month names along the near edge of the slab, every fourth month. */
function monthTicks({ land, view }, theme) {
  const TICK_EVERY = 4;
  return land.months
    .filter((_, i) => i % TICK_EVERY === 0)
    .map(month => {
      const [x, y] = view.project(month.x, 0, -BASE).map(value => Math.round(value) * CELL);
      return { x, y, name: monthYear(month.date) };
    })
    .filter(({ x, name }) => x + 6 + monoWidth(name) < WIDTH - PAD)
    .map(({ x, y, name }) => rect(x, y + 5, 1, 7, theme.mid) + mono(x + 6, y + 14, name, { fill: theme.quiet }))
    .join('');
}

/** Points at the busiest day, where it stands on the land. */
function summit({ land, view }, theme) {
  if (!land.busiest) return '';
  const { x, y, z, count, date } = land.busiest;
  const [col, row] = view.project(x, y, z);
  const lines = [`${count.toLocaleString('en-US')} in one day`, monthYear(date)];
  const room = Math.max(...lines.map(line => monoWidth(line)));
  const isRight = col * CELL + 76 + room < WIDTH;
  const side = isRight ? 1 : -1;
  const [tipX, tipY] = [Math.round(col * CELL) + 10 * side, Math.max(16, Math.round(row * CELL) + 2)];
  const textX = tipX + 46 * side;
  const anchor = isRight ? undefined : 'end';
  return (
    rect(isRight ? tipX : tipX - 40, tipY, 40, 1, theme.quiet) +
    rect(isRight ? textX - 4 : textX - room - 4, tipY - 9, room + 8, 32, theme.ground) +
    mono(textX, tipY + 4, lines[0], { fill: theme.ink, anchor }) +
    mono(textX, tipY + 19, lines[1], { fill: theme.quiet, anchor })
  );
}

/** `shot` is what the camera saw of the same days; see film.mjs. */
export function header(config, days, shot, theme, isLight = false) {
  const height = FIGURE + INFO;
  const total = days.reduce((sum, day) => sum + day.count, 0).toLocaleString('en-US');
  const since = monthYear(days[0].date);
  const count = `${total} contributions since ${since}`;
  const intro = wrap(config.intro, HALF - 2 * PAD, 17, 3);
  const now = wrap(config.now, HALF - 2 * PAD, 14, 2);
  const nowY = FIGURE + 40 + intro.length * 24 + 8;

  const large =
    '<g class="n">' +
    mono(PAD, 30, count, { fill: theme.ink }) +
    mono(PAD, 46, 'each peak is a day. taller means more.', { fill: theme.quiet }) +
    monthTicks(shot, theme) +
    summit(shot, theme) +
    '</g>' +
    sans(PAD - 4, FIGURE + 80, config.name, { size: 84, fill: theme.ink, weight: 600, tracking: -0.045 }) +
    mono(PAD, nowY + (now.length - 1) * 20, `@${config.username}`, { fill: theme.quiet }) +
    block(intro, HALF + PAD, FIGURE + 40, 24, (x, y, line) => sans(x, y, line, { size: 17, fill: theme.ink })) +
    block(now, HALF + PAD, nowY, 20, (x, y, line) => sans(x, y, line, { size: 14, fill: theme.quiet }));
  const smallCount = `${total} contributions. each peak is a day.`;
  const small =
    '<g class="n">' +
    rect(PAD - 4, 14, sansWidth(smallCount, 29) + 8, 40, theme.ground) +
    sans(PAD, 44, smallCount, { size: 29, fill: theme.quiet }) +
    '</g>' +
    sans(PAD - 3, FIGURE + 66, config.name, { size: 74, fill: theme.ink, weight: 600, tracking: -0.04 }) +
    block(config.introSmall, PAD, FIGURE + 103, 32, (x, y, line) => sans(x, y, line, { size: 30, fill: theme.quiet }));

  const sizes = twoSizes(520, large, small);
  return document({
    width: WIDTH,
    height,
    title: `${config.name} (@${config.username})`,
    theme,
    fonts: ['sans', 'mono'],
    css: FILM_CSS + sizes.css,
    body: film(shot, theme, isLight) + rect(0, FIGURE, WIDTH, 1, theme.rule) + sizes.body + edges(WIDTH, height, theme.frame, ['top', 'left', 'right']),
  });
}

export const headerAlt = (config, days) =>
  `${config.name} (@${config.username}). ${config.intro} ${config.now} ` +
  `${days.reduce((sum, day) => sum + day.count, 0).toLocaleString('en-US')} contributions since ${monthYear(days[0].date)}.`;
