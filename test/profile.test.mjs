import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';
import { ART, ART_COLS, ART_ROWS } from '../scripts/lib/art.mjs';
import { BASE, COLS, ROWS, picture, viewAt } from '../scripts/lib/camera.mjs';
import { decode, encode, listing } from '../scripts/lib/cipher.mjs';
import { ditherGrid, dotPaths } from '../scripts/lib/dither.mjs';
import { TONES, engrave } from '../scripts/lib/engrave.mjs';
import { film, shoot } from '../scripts/lib/film.mjs';
import { createClient, fetchDays, fetchPull } from '../scripts/lib/github.mjs';
import { header } from '../scripts/lib/header.mjs';
import { card, hexPanel, row, upstream } from '../scripts/lib/panels.mjs';
import { png } from '../scripts/lib/png.mjs';
import { readme } from '../scripts/lib/readme.mjs';
import { relief } from '../scripts/lib/relief.mjs';
import { WIDTH, sansWidth, wrap } from '../scripts/lib/svg.mjs';
import { ACCENTS, themesFor } from '../scripts/lib/theme.mjs';

const config = JSON.parse(readFileSync(new URL('../profile.config.json', import.meta.url), 'utf8'));
const THEMES = themesFor(config.accent);
const DAY = 86_400_000;
const start = Date.UTC(2025, 7, 31);
const sampleDays = Array.from({ length: 484 }, (_, i) => ({
  date: new Date(start + i * DAY).toISOString().slice(0, 10),
  count: i === 377 ? 158 : (i * 7) % 11,
}));

const daysOf = (length, count) =>
  Array.from({ length }, (_, i) => ({ date: new Date(start + i * DAY).toISOString().slice(0, 10), count: count(i) }));

test('the busiest day is the highest place on the land, at its own week and weekday', () => {
  const land = relief(sampleDays);
  assert.equal(land.busiest.date, sampleDays[377].date);
  assert.equal(land.busiest.count, 158);
  for (let x = 0; x <= land.width; x += 0.5) {
    for (let y = 0; y <= land.depth; y += 0.5) {
      const isSummit = Math.abs(x - land.busiest.x) < 2 && Math.abs(y - land.busiest.y) < 4;
      if (!isSummit) assert.ok(land.heightAt(x, y) < land.busiest.z);
    }
  }
});

test('a busier day stands higher than a quiet one', () => {
  const land = relief(daysOf(210, i => ({ 40: 100, 110: 50, 180: 10 })[i] ?? 0));
  const [high, middle, low] = [40, 110, 180].map(i => land.heightAt(Math.floor(i / 7) + 1.5, (i % 7) * 3.8 + 1.5));
  assert.ok(high > middle && middle > low && low > 1);
});

test('the finished relief fits its frame with room for labels, now and years from now', () => {
  for (const length of [1, 484, 505, 900, 4000]) {
    const land = relief(daysOf(length, i => (i === length - 1 ? 158 : i % 9)));
    const view = viewAt(land, 1);
    const corners = [[0, 0], [land.width, 0], [0, land.depth], [land.width, land.depth]].map(([x, y]) => view.project(x, y, -BASE));
    const points = [...corners, view.project(land.busiest.x, land.busiest.y, land.busiest.z)];
    assert.ok(points.every(([col, row]) => col >= 9 && col <= COLS - 9 && row >= 2 && row <= ROWS - 13), `${length} days`);
  }
});

test('the camera sees the summit, and the land has a lit side, a shaded side and a cut front', () => {
  const { land, view, pictures } = shoot(sampleDays, 1);
  const [{ cells }] = pictures;
  const [col, row] = view.project(land.busiest.x, land.busiest.y, land.busiest.z).map(Math.floor);
  const seen = cells[(row + 1) * COLS + col];
  assert.ok(seen.kind === 'land' && Math.hypot(seen.x - land.busiest.x, seen.y - land.busiest.y) < 2);
  const ground = cells.filter(cell => cell?.kind === 'land');
  assert.ok(ground.filter(cell => cell.sun > 0.6).length > ground.length * 0.1);
  assert.ok(ground.filter(cell => cell.sun === 0).length > 200);
  assert.ok(cells.filter(cell => cell?.kind === 'front').length > 2000);
});

test('only the highest summit wears the accent', () => {
  const { land, view, pictures } = shoot(sampleDays, 1);
  const [summitCol] = view.project(land.busiest.x, land.busiest.y, land.busiest.z);
  for (const isLight of [false, true]) {
    const accents = engrave(pictures[0].cells, land, 1, isLight).flatMap((tone, i) => (TONES[tone] === 'accent' ? [i % COLS] : []));
    assert.ok(accents.length > 20 && accents.every(col => Math.abs(col - summitCol) < 30));
  }
});

test('the film opens on a flat map and ends on the finished relief', () => {
  const land = relief(sampleDays);
  const [first, last] = [viewAt(land, 0), viewAt(land, 1)];
  const wallCells = view => picture(land, view).filter(cell => cell && cell.kind !== 'land').length;
  assert.ok(wallCells(first) < wallCells(last) / 4);
  const drawing = film(shoot(sampleDays.slice(0, 70), 3), THEMES.dark, false);
  assert.match(drawing, new RegExp(`translateY\\(${-2 * ROWS}px\\);animation:film [\\d.]+s steps\\(2\\)`));
});

test('the image file holds exactly the pixels it was given', () => {
  const pixels = [0, 1, 2, 3, 3, 2, 1, 0, 1, 1];
  const file = png(pixels, 5, ['#000000', '#ffffff', '#888888', '#0000ff']);
  assert.equal(file.toString('latin1', 1, 4), 'PNG');
  assert.deepEqual([file.readUInt32BE(16), file.readUInt32BE(20)], [5, 2]);
  const at = file.indexOf('IDAT');
  const rows = inflateSync(file.subarray(at + 4, at + 4 + file.readUInt32BE(at - 4)));
  assert.deepEqual([...rows], [0, 0b00011011, 0b11000000, 0, 0b10010001, 0b01000000]);
});

test('years from now every label is still inside the header', () => {
  for (const length of [505, 900, 4000]) {
    const days = daysOf(length, i => (i === length - 1 ? 900 : i % 9));
    const svg = header(config, days, shoot(days, 1), THEMES.light, true);
    const labels = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4})</g)];
    assert.ok(labels.length > 2, `${length} days: ${labels.length} labels`);
    assert.ok(labels.every(match => Number(match[1]) < WIDTH - 20 && Number(match[2]) < ROWS * 2));
  }
});

test('an account with no contributions still draws', () => {
  const days = sampleDays.map(day => ({ ...day, count: 0 }));
  assert.match(header(config, days, shoot(days, 1), THEMES.dark), /^<svg/);
});

test('neighbouring dots share one dashed run', () => {
  const dots = [0, 1, 2, 5].map(col => ({ col, row: 0, tone: 'ink', group: '' }));
  assert.equal(dotPaths(dots, dot => dot.tone).get('ink'), 'm0 1h8m7 0h2');
});

test('every artwork draws, and marks its subject in the accent', () => {
  for (const isLight of [false, true]) {
    for (const [name, make] of Object.entries(ART)) {
      const dots = ditherGrid(ART_COLS, ART_ROWS, make({ isLight }));
      assert.ok(dots.some(dot => dot.tone === 'accent'), `${name} has no accent`);
    }
  }
});

const luminance = hex =>
  [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

test('text reads, accents stand out and frames beat inner rules in every palette', () => {
  for (const name of Object.keys(ACCENTS)) {
    for (const theme of Object.values(themesFor(name))) {
      assert.ok(contrast(theme.quiet, theme.ground) >= 4.5);
      assert.ok(contrast(theme.accent, theme.ground) >= 3);
      assert.ok(contrast(theme.frame, theme.ground) > 1.3 * contrast(theme.rule, theme.ground));
    }
  }
  assert.throws(() => themesFor('beige'), /Unknown accent/);
});

test('wrapped text fits and never needs a hidden line', () => {
  const lines = wrap(config.intro, 383, 17, 3);
  assert.ok(lines.every(line => sansWidth(line, 17) <= 383));
  assert.equal(lines.join(' '), config.intro);
  assert.throws(() => wrap('far too many words for one short line', 60, 14, 1), /needs/);
});

test('the bytes decode to the message', () => {
  assert.equal(decode(encode(config.puzzle.message)), config.puzzle.message);
  assert.throws(() => encode('too short'), /must be 63/);
});

test('the published listing carries the same bytes as the panel', () => {
  const bytes = encode(config.puzzle.message);
  const printed = [...listing(bytes).split('decode:')[0].matchAll(/0x([0-9a-f]{2})/g)].map(match => parseInt(match[1], 16));
  assert.deepEqual(printed, bytes);
  assert.ok(!readme([], bytes, 'x').includes(config.puzzle.message), 'the answer is not printed in the README');
});

test('panels escape text and stay free of scripts and outside links', () => {
  const nasty = { ...config.featured[0], name: '<script>"&' };
  const drawings = [
    card(nasty, 0, THEMES.light, true),
    row(config.more[0], THEMES.dark),
    hexPanel(encode(config.puzzle.message), THEMES.dark),
    upstream(config.upstream[0], { additions: 1, deletions: 0, stars: 72484, mergedAt: '2026-04-15' }, 0, THEMES.dark),
  ];
  for (const drawing of drawings) {
    assert.ok(!/<script|href=|url\(http/.test(drawing));
  }
  assert.match(drawings[0], /&lt;script&gt;&quot;&amp;/);
  assert.match(drawings[3], /72k stars/);
});

const answer = body => ({ ok: true, status: 200, json: async () => body, text: async () => '' });

const calendar = days => ({
  data: { user: { contributionsCollection: { contributionCalendar: { weeks: [{ contributionDays: days }] } } } },
});
const calendarClient = known => {
  const calls = [];
  const client = createClient('t', async (_url, options) => {
    const { from, to } = JSON.parse(options.body).variables;
    calls.push([from.slice(0, 10), to.slice(0, 10)]);
    return answer(calendar(known.filter(day => day.date >= from.slice(0, 10) && day.date <= to.slice(0, 10)).map(day => ({ date: day.date, contributionCount: day.count }))));
  });
  return { client, calls };
};
const until = Date.UTC(2026, 11, 26);

test('spans longer than a year are joined without gaps', async () => {
  const { client, calls } = calendarClient(sampleDays);
  assert.deepEqual(await fetchDays(client, 'someone', '2025-08-31', until), sampleDays.slice(0, 483));
  assert.equal(calls.length, 2);
});

test('only today may be missing from the calendar', async () => {
  const withoutToday = await fetchDays(calendarClient(sampleDays.slice(0, 482)).client, 'someone', '2025-08-31', until);
  assert.deepEqual(withoutToday.at(-1), { date: '2026-12-26', count: 0 });
  const gap = sampleDays.filter((_, i) => i !== 40);
  await assert.rejects(fetchDays(calendarClient(gap).client, 'someone', '2025-08-31', until), /no data for 1 day/);
  await assert.rejects(fetchDays(calendarClient([]).client, 'someone', '2025-08-31', until), /no data for 482 days/);
});

test('an unmerged pull request is refused', async () => {
  const client = createClient('t', async () => answer({ merged_at: null, stargazers_count: 1 }));
  await assert.rejects(fetchPull(client, { repo: 'a/b', number: 1 }), /not merged/);
});

test('GitHub errors stop the build', async () => {
  const client = createClient('t', async () => ({ ok: false, status: 401, text: async () => 'bad token' }));
  await assert.rejects(client.request('/x'), /401 bad token/);
  assert.throws(() => createClient(undefined), /GITHUB_TOKEN/);
});
