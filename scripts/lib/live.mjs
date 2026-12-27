// The live endpoint: /api/activity-dark.svg and its three siblings. It draws
// one fixed profile and takes no other input, so it cannot be used as a proxy.
import { fetchDays, fetchRepos } from './github.mjs';
import { ACTIVITY_DAYS, activity, languages } from './live-panels.mjs';
import { themesFor } from './theme.mjs';

const DAY = 86_400_000;
const FRESH = 1800; // seconds; GitHub's image cache follows this
const RETRY_SOON = 60;
const KEEP = 5 * 60_000; // ms; one answer serves every request in between
const NAME = /^(activity|languages)-(dark|light)\.svg$/;

const svg = (body, caching) =>
  new Response(body, {
    headers: {
      'content-type': 'image/svg+xml; charset=utf-8',
      'cache-control': `public, ${caching}`,
      'x-content-type-options': 'nosniff',
    },
  });

/** Shares one answer, even one still on its way, and holds a failure for a minute. */
function remember(load, now) {
  let kept = { until: -Infinity };
  return () => {
    if (now() < kept.until) return kept.promise;
    const promise = load();
    kept = { promise, until: now() + KEEP };
    promise.catch(() => {
      kept = { promise, until: now() + RETRY_SOON * 1000 };
    });
    return promise;
  };
}

/** `connect` makes the GitHub client; it runs on demand, so a missing token also falls back. */
export function createHandler({ config, connect, readSaved, now = Date.now, log = console.error }) {
  const loadDays = remember(async () => {
    const since = new Date(now() - (ACTIVITY_DAYS - 1) * DAY).toISOString().slice(0, 10);
    return fetchDays(connect(), config.username, since, now());
  }, now);
  const loadRepos = remember(async () => fetchRepos(connect(), config.username), now);
  const draw = {
    activity: async theme => {
      const [days, repos] = await Promise.all([loadDays(), loadRepos()]);
      return activity({ days, repos }, config, 0, theme);
    },
    languages: async theme => languages({ repos: await loadRepos() }, 1, theme),
  };

  return async function handle(request) {
    const name = new URL(request.url).pathname.split('/').pop();
    const match = NAME.exec(name);
    if (!match) return new Response('Not found', { status: 404 });
    try {
      return svg(await draw[match[1]](themesFor(config.accent)[match[2]]), `max-age=${FRESH}, s-maxage=${FRESH}, stale-while-revalidate=86400`);
    } catch (error) {
      log(`Serving the saved ${name}:`, error);
      return svg(readSaved(name), `max-age=${RETRY_SOON}, s-maxage=${RETRY_SOON}`);
    }
  };
}
