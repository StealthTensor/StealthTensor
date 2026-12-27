// Fetches public GitHub data, draws every panel in both themes and writes README.md.
//   GITHUB_TOKEN=... node scripts/build.mjs
//   node scripts/build.mjs --data saved.json   (offline, for design work)
//   --accent sky   tries another accent than the one in profile.config.json
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { encode } from './lib/cipher.mjs';
import { shoot } from './lib/film.mjs';
import { createClient, fetchDays, fetchPull, fetchRepos } from './lib/github.mjs';
import { header, headerAlt } from './lib/header.mjs';
import { activity, languages } from './lib/live-panels.mjs';
import { card, hexPanel, row, upstream } from './lib/panels.mjs';
import { readme } from './lib/readme.mjs';
import { themesFor } from './lib/theme.mjs';

const ROOT = new URL('../', import.meta.url);
const OUT = new URL('profile/', ROOT);

const option = name => {
  const at = process.argv.indexOf(`--${name}`);
  return at > 0 ? process.argv[at + 1] : undefined;
};

async function loadData(config) {
  const saved = option('data');
  if (saved) return JSON.parse(readFileSync(saved, 'utf8'));
  const client = createClient(process.env.GITHUB_TOKEN);
  const [days, pulls, repos] = await Promise.all([
    fetchDays(client, config.username, config.since),
    Promise.all(config.upstream.map(entry => fetchPull(client, entry))),
    fetchRepos(client, config.username),
  ]);
  return { days, pulls, repos };
}

/** Every panel, in reading order. `draw(theme, isLight)` returns the SVG. */
function describePanels(config, { days, pulls, repos }, bytes) {
  const shot = shoot(days);
  return [
    { name: 'header', width: '100%', alt: headerAlt(config, days), draw: (theme, isLight) => header(config, days, shot, theme, isLight) },
    ...config.upstream.map((entry, i) => ({
      name: `upstream-${i + 1}`,
      width: '50%',
      url: `https://github.com/${entry.repo}/pull/${entry.number}`,
      alt: `Merged into ${entry.project}: ${entry.what}`,
      draw: theme => upstream(entry, pulls[i], i, theme),
    })),
    ...config.featured.map((project, i) => ({
      name: `card-${i + 1}`,
      width: '50%',
      url: project.url,
      alt: `${project.name}: ${project.what}`,
      draw: (theme, isLight) => card(project, i, theme, isLight),
    })),
    ...config.more.map((project, i) => ({
      name: `more-${i + 1}`,
      width: '100%',
      url: project.url,
      alt: `${project.name}: ${project.what}`,
      draw: theme => row(project, theme),
    })),
    // Served live once `live` in the config names the deployment; until then, and as its fallback, drawn here.
    {
      name: 'activity',
      width: '50%',
      live: config.live,
      alt: 'Contributions in the last 30 days and the latest public push',
      draw: theme => activity({ days, repos }, config, 0, theme),
    },
    {
      name: 'languages',
      width: '50%',
      live: config.live,
      alt: 'Languages across public repositories',
      draw: theme => languages({ repos }, 1, theme),
    },
    { name: 'bytes', width: '100%', alt: 'Sixty-four encoded bytes, also listed as text below', draw: theme => hexPanel(bytes, theme) },
  ];
}

function writePanel(panel, themes) {
  const drawings = Object.entries(themes).map(([name, theme]) => [name, panel.draw(theme, name === 'light')]);
  const hash = createHash('sha256');
  for (const [name, drawing] of drawings) {
    writeFileSync(new URL(`${panel.name}-${name}.svg`, OUT), drawing);
    hash.update(drawing);
  }
  return { ...panel, version: hash.digest('hex').slice(0, 8) };
}

function removeStale(panels) {
  const wanted = new Set(panels.flatMap(panel => ['dark', 'light'].map(theme => `${panel.name}-${theme}.svg`)));
  for (const file of readdirSync(OUT)) {
    if (file.endsWith('.svg') && !wanted.has(file)) rmSync(new URL(file, OUT));
  }
}

const config = JSON.parse(readFileSync(new URL('profile.config.json', ROOT), 'utf8'));
const bytes = encode(config.puzzle.message);
const data = await loadData(config);
mkdirSync(OUT, { recursive: true });
const themes = themesFor(option('accent') ?? config.accent);
const panels = describePanels(config, data, bytes).map(panel => writePanel(panel, themes));
removeStale(panels);
writeFileSync(new URL('README.md', ROOT), readme(panels, bytes, config.puzzle.summary));
console.log(`Built README.md and ${panels.length * 2} images`);
