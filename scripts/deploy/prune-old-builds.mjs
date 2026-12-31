/**
 * Keeps the last 3 builds in remote /assets and deletes older hashed JS/CSS.
 * History lives on the server so local and CI deploys share it.
 */
import { Readable, Writable } from 'stream';

const KEEP_BUILDS = 3;
const CACHE_MAX_AGE_MS = 7 * 24 * 3600 * 1000;
const MAX_DELETE = 1500;
const HASHED = /^[A-Za-z0-9][A-Za-z0-9._-]*-[A-Za-z0-9_-]{8}\.(js|css)$/;

/** Pure planner: returns the next history and the files safe to delete. */
export function planPrune(history, current, remote) {
  const same = (a) => a.length === current.length && a.every((f) => current.includes(f));
  let builds = Array.isArray(history) ? history.filter((b) => Array.isArray(b) && !same(b)) : [];
  // First run: treat whatever is already on the server as one older build.
  if (!Array.isArray(history)) builds = [remote.filter((f) => HASHED.test(f))];
  builds = [current, ...builds].slice(0, KEEP_BUILDS);
  const keep = new Set(builds.flat());
  return { builds, stale: remote.filter((f) => HASHED.test(f) && !keep.has(f)).slice(0, MAX_DELETE) };
}

async function readJson(client, name) {
  const parts = [];
  const sink = new Writable({ write(c, _e, cb) { parts.push(c); cb(); } });
  await client.downloadTo(sink, name);
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}

export async function pruneOldBuilds(client, remoteRoot, localAssets) {
  const current = localAssets.filter((f) => HASHED.test(f)).sort();
  const entry = current.find((f) => /^index-.+\.js$/.test(f));
  if (!entry || current.length < 20) return console.warn('  prune skipped: incomplete local build');

  await client.cd(`${remoteRoot}/assets`);
  const listing = await client.list();
  const remote = listing.filter((f) => f.isFile).map((f) => f.name);
  const onServer = new Set(remote);
  const missing = current.filter((f) => !onServer.has(f));
  if (missing.length) return console.warn(`  prune skipped: ${missing.length} current files missing on server`);

  const file = '.builds.json';
  const history = onServer.has(file) ? await readJson(client, file) : null;
  const { builds, stale } = planPrune(history, current, remote);
  await client.uploadFrom(Readable.from([JSON.stringify(builds)]), file);
  for (const f of stale) await client.remove(f, true);

  let cache = 0;
  if (listing.some((f) => f.isDirectory && f.name === '.rw-cache')) {
    await client.cd(`${remoteRoot}/assets/.rw-cache`);
    const cutoff = Date.now() - CACHE_MAX_AGE_MS;
    for (const f of await client.list()) {
      if (cache >= MAX_DELETE) break;
      if (f.isFile && f.name.endsWith('.js') && f.modifiedAt && f.modifiedAt.getTime() < cutoff) {
        await client.remove(f.name, true);
        cache++;
      }
    }
  }
  console.log(`  Pruned ${stale.length} old build files and ${cache} cached chunks (kept ${builds.length} builds)`);
}
