// Reads the public GitHub data the panels draw. Nothing here writes.
const DAY = 86_400_000;

const dayOf = date => Date.parse(`${date}T00:00:00Z`);
const isoDay = time => new Date(time).toISOString().slice(0, 10);

/** `attempts` and `timeout` (ms, per attempt) suit the daily build; the live endpoint passes tighter ones. */
export function createClient(token, fetchImpl = fetch, { attempts = 4, timeout = 20_000 } = {}) {
  if (!token) throw new Error('Set GITHUB_TOKEN: the contribution calendar needs it');

  async function request(path, init = {}) {
    for (let attempt = 1; ; attempt += 1) {
      const response = await fetchImpl(`https://api.github.com${path}`, {
        ...init,
        signal: AbortSignal.timeout(timeout),
        headers: {
          authorization: `Bearer ${token}`,
          accept: 'application/vnd.github+json',
          'user-agent': 'profile-builder',
        },
      });
      if (response.ok) return response.json();
      const canRetry = response.status >= 500 && attempt < attempts;
      if (!canRetry) throw new Error(`GitHub ${path}: ${response.status} ${await response.text()}`);
      await new Promise(done => setTimeout(done, 1000 * attempt));
    }
  }

  async function graphql(query, variables) {
    const result = await request('/graphql', { method: 'POST', body: JSON.stringify({ query, variables }) });
    if (result.errors) throw new Error(`GitHub GraphQL: ${JSON.stringify(result.errors)}`);
    return result.data;
  }

  return { request, graphql };
}

const CALENDAR = `query($login: String!, $from: DateTime!, $to: DateTime!) { user(login: $login) {
  contributionsCollection(from: $from, to: $to) { contributionCalendar {
    weeks { contributionDays { date contributionCount } } } } } }`;

/** Every day from `since` to today as { date, count }. GitHub serves a year at most per query. */
export async function fetchDays(client, login, since, now = Date.now()) {
  const start = dayOf(since);
  const today = dayOf(isoDay(now));
  const spans = [];
  for (let from = start; from <= today; from += 365 * DAY) {
    spans.push([from, Math.min(from + 365 * DAY - 1, today + DAY - 1)]);
  }
  const answers = await Promise.all(
    spans.map(([from, to]) =>
      client.graphql(CALENDAR, { login, from: new Date(from).toISOString(), to: new Date(to).toISOString() })
    )
  );
  const counts = new Map(
    answers
      .flatMap(answer => answer.user.contributionsCollection.contributionCalendar.weeks)
      .flatMap(week => week.contributionDays)
      .map(day => [day.date, day.contributionCount])
  );
  const length = Math.round((today - start) / DAY) + 1;
  const dates = Array.from({ length }, (_, i) => isoDay(start + i * DAY));
  // Today can be missing while its day begins; any other gap is a bad answer.
  const missing = dates.slice(0, -1).filter(date => !counts.has(date));
  if (missing.length > 0) {
    throw new Error(`GitHub returned no data for ${missing.length} day${missing.length > 1 ? 's' : ''}, first ${missing[0]}`);
  }
  return dates.map(date => ({ date, count: counts.get(date) ?? 0 }));
}

const REPOS = `query($login: String!) { user(login: $login) {
  repositories(first: 100, privacy: PUBLIC, ownerAffiliations: OWNER, isFork: false, orderBy: { field: PUSHED_AT, direction: DESC }) {
    nodes { name pushedAt languages(first: 20, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } } } } } }`;

/** Public repositories, last pushed first, with bytes of code per language. */
export async function fetchRepos(client, login) {
  const { user } = await client.graphql(REPOS, { login });
  return user.repositories.nodes.map(({ name, pushedAt, languages }) => ({
    name,
    pushedAt,
    languages: Object.fromEntries(languages.edges.map(edge => [edge.node.name, edge.size])),
  }));
}

/** A merged pull request and the size of the project that merged it. */
export async function fetchPull(client, { repo, number }) {
  const [pull, project] = await Promise.all([
    client.request(`/repos/${repo}/pulls/${number}`),
    client.request(`/repos/${repo}`),
  ]);
  if (!pull.merged_at) throw new Error(`${repo}#${number} is not merged, so it cannot be shown as merged`);
  return {
    additions: pull.additions,
    deletions: pull.deletions,
    mergedAt: pull.merged_at.slice(0, 10),
    stars: project.stargazers_count,
  };
}
