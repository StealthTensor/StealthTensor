// Vercel function. Needs GITHUB_TOKEN: a classic token with no scopes is enough.
import { readFileSync } from 'node:fs';
import { createClient } from '../scripts/lib/github.mjs';
import { createHandler } from '../scripts/lib/live.mjs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

export const GET = createHandler({
  config: JSON.parse(read('profile.config.json')),
  connect: () => createClient(process.env.GITHUB_TOKEN, fetch, { attempts: 1, timeout: 3000 }),
  readSaved: name => read(`profile/${name}`),
});
