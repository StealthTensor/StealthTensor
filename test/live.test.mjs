import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createClient, fetchRepos } from '../scripts/lib/github.mjs';
import { createHandler } from '../scripts/lib/live.mjs';
import { activity, languageShares, languages, latestPush } from '../scripts/lib/live-panels.mjs';
import { picture } from '../scripts/lib/readme.mjs';
import { sansWidth, truncate } from '../scripts/lib/svg.mjs';
import { themesFor } from '../scripts/lib/theme.mjs';

const config = JSON.parse(readFileSync(new URL('../profile.config.json', import.meta.url), 'utf8'));
const theme = themesFor(config.accent).dark;
const repos = [
  { name: 'StealthTensor', pushedAt: '2026-12-27T01:00:00Z', languages: {} },
  { name: 'primer', pushedAt: '2026-12-13T05:45:43Z', languages: { Python: 600, HTML: 100 } },
  { name: 'Vitals', pushedAt: '2026-10-14T15:45:28Z', languages: { Rust: 300 } },
];
const now = Date.UTC(2026, 11, 27, 12);
const days = Array.from({ length: 30 }, (_, i) => ({
  date: new Date(now - (29 - i) * 86_400_000).toISOString().slice(0, 10),
  count: i,
}));

/** GitHub, answering both queries from the fixtures above. */
const github = async (_url, options) => {
  const { query } = JSON.parse(options.body);
  const nodes = repos.map(repo => ({
    name: repo.name,
    pushedAt: repo.pushedAt,
    languages: { edges: Object.entries(repo.languages).map(([name, size]) => ({ size, node: { name } })) },
  }));
  const weeks = [{ contributionDays: days.map(day => ({ date: day.date, contributionCount: day.count })) }];
  const user = query.includes('contributionsCollection')
    ? { contributionsCollection: { contributionCalendar: { weeks } } }
    : { repositories: { nodes } };
  return { ok: true, status: 200, json: async () => ({ data: { user } }) };
};
const handler = (fetchImpl, { readSaved = () => '<svg>saved</svg>', token = 't', clock = () => now } = {}) =>
  createHandler({
    config,
    connect: () => createClient(token, fetchImpl, { attempts: 1, timeout: 40 }),
    readSaved,
    now: clock,
    log: () => {},
  });
const get = (handle, path) => handle(new Request(`https://cards.example/api/${path}`));

test('repositories arrive with their languages', async () => {
  assert.deepEqual(await fetchRepos(createClient('t', github), 'someone'), repos);
});

test('the latest push skips the repositories the config leaves out', () => {
  assert.equal(latestPush(repos, ['StealthTensor']).name, 'primer');
  assert.equal(latestPush(repos, repos.map(repo => repo.name)), undefined);
});

test('language shares are of all code, largest first', () => {
  assert.deepEqual(languageShares(repos, 2), [{ name: 'Python', share: 0.6 }, { name: 'Rust', share: 0.3 }]);
  assert.deepEqual(languageShares([], 4), []);
});

test('the cards say what the data says', () => {
  const lately = activity({ days, repos }, config, 0, theme);
  assert.match(lately, />435</);
  assert.match(lately, />primer</);
  assert.match(lately, />13 Dec</);
  assert.match(languages({ repos }, 1, theme), />60%</);
});

test('empty data still draws', () => {
  assert.match(activity({ days: days.map(day => ({ ...day, count: 0 })), repos: [] }, config, 0, theme), /^<svg/);
  assert.match(languages({ repos: [] }, 1, theme), /^<svg/);
});

test('the endpoint serves each card in each theme, cached for half an hour', async () => {
  const handle = handler(github);
  for (const name of ['activity-dark.svg', 'activity-light.svg', 'languages-dark.svg', 'languages-light.svg']) {
    const response = await get(handle, name);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
    assert.match(response.headers.get('cache-control'), /max-age=1800/);
    assert.match(await response.text(), /^<svg/);
  }
});

test('anything else is a 404 and never reaches GitHub', async () => {
  const handle = handler(async () => assert.fail('asked GitHub'));
  for (const name of ['', 'activity', 'activity-pink.svg', '..%2F..%2Fpackage.json', 'constructor-dark.svg']) {
    assert.equal((await get(handle, name)).status, 404, name);
  }
});

test('when GitHub fails the last saved card is served, and only briefly cached', async () => {
  const asked = [];
  const readSaved = name => {
    asked.push(name);
    return '<svg>saved</svg>';
  };
  const handle = handler(async () => ({ ok: false, status: 403, text: async () => 'rate limit' }), { readSaved });
  const response = await get(handle, 'activity-light.svg');
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '<svg>saved</svg>');
  assert.equal(response.headers.get('cache-control'), 'public, max-age=60, s-maxage=60');
  assert.deepEqual(asked, ['activity-light.svg']);
});

test('a live panel links to the endpoint, a saved one to its file', () => {
  const panel = { name: 'activity', width: '50%', alt: 'a', version: 'x1' };
  assert.match(picture({ ...panel, live: 'https://cards.example' }), /src="https:\/\/cards\.example\/api\/activity-light\.svg"/);
  assert.match(picture(panel), /src="\.\/profile\/activity-light\.svg\?v=x1"/);
});

test('a GitHub that never answers or keeps failing cannot hold the card back', async () => {
  const hangs = (_url, { signal }) =>
    new Promise((_, reject) => {
      const socket = setTimeout(() => {}, 5000); // an open connection keeps Node running; the abort signal alone does not
      signal.addEventListener('abort', () => {
        clearTimeout(socket);
        reject(signal.reason);
      });
    });
  for (const fetchImpl of [hangs, async () => ({ ok: false, status: 502, text: async () => 'bad gateway' })]) {
    const started = performance.now();
    assert.equal(await (await get(handler(fetchImpl), 'activity-dark.svg')).text(), '<svg>saved</svg>');
    assert.ok(performance.now() - started < 500);
  }
});

test('a missing token serves the saved card too', async () => {
  assert.equal(await (await get(handler(github, { token: '' }), 'languages-dark.svg')).text(), '<svg>saved</svg>');
});

test('repeated requests share one answer from GitHub until it ages', async () => {
  let [asked, time] = [0, now];
  const counting = (...args) => {
    asked += 1;
    return github(...args);
  };
  const handle = handler(counting, { clock: () => time });
  await Promise.all([1, 2, 3, 4].map(i => get(handle, `activity-dark.svg?x=${i}`)));
  await get(handle, 'languages-light.svg');
  assert.equal(asked, 2); // the calendar and the repositories, once each
  time += 10 * 60_000;
  await get(handle, 'languages-light.svg');
  assert.equal(asked, 3);
});

test('a failure is remembered briefly, then GitHub is asked again', async () => {
  let [asked, time, isDown] = [0, now, true];
  const flaky = (...args) => {
    asked += 1;
    return isDown ? Promise.resolve({ ok: false, status: 403, text: async () => 'limit' }) : github(...args);
  };
  const handle = handler(flaky, { clock: () => time });
  await get(handle, 'languages-dark.svg');
  await get(handle, 'languages-dark.svg');
  assert.equal(asked, 1);
  [time, isDown] = [time + 61_000, false];
  assert.match(await (await get(handle, 'languages-dark.svg')).text(), /60%/);
});

test('long names and large totals stay in their own space', () => {
  assert.equal(truncate('primer', 14, 200), 'primer');
  const cut = truncate('interatomic-potential-benchmarks', 14, 120);
  assert.ok(cut.endsWith('...') && sansWidth(cut, 14) <= 120);
  const long = [{ name: 'interatomic-potential-benchmarks-for-everyone', pushedAt: '2026-12-13T05:45:43Z', languages: { 'Jupyter Notebook': 9, 'Some Very Long Language Name': 5 } }];
  const busy = days.map(day => ({ ...day, count: 900 }));
  const drawings = activity({ days: busy, repos: long }, config, 0, theme) + languages({ repos: long }, 1, theme);
  assert.ok(!drawings.includes('>interatomic-potential-benchmarks-for-everyone<'));
  assert.match(drawings, />Jupyter</);
  const size = Number(drawings.match(/font-size="([\d.]+)"[^>]*>27,000</)[1]);
  assert.ok(sansWidth('27,000', size) <= 108);
});
