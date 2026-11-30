import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const VERSION = 1;
const MAX_RUNS_PER_LINK = 60;

export const keyOf = r => `${r.page}|${r.target}`;

export async function loadHistory(file) {
  try {
    const data = JSON.parse(await readFile(file, 'utf8'));
    return data && typeof data === 'object' && data.links ? data : { version: VERSION, links: {} };
  } catch {
    return { version: VERSION, links: {} };
  }
}

export async function saveHistory(file, history) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(history, null, 2) + '\n', 'utf8');
}

const compact = r => ({
  at: r.checkedAt,
  health: r.health,
  http: r.httpStatus,
  link: r.linkStatus,
  anchor: r.link?.anchor ?? null,
  noindex: r.noindex,
  canonical: r.canonicalStatus,
});

/**
 * Compares new results with the last *readable* state of each link and returns change events.
 * An unreadable run ("unknown") never creates an event and never overwrites the last known state,
 * so a temporary bot block cannot trigger a false "link lost" alert.
 */
export function applyResults(history, results) {
  const events = [];
  for (const r of results) {
    const key = keyOf(r);
    const entry = history.links[key] || (history.links[key] = {
      page: r.page, target: r.target, firstSeen: r.checkedAt, lastKnown: null, lastOkAt: null, runs: [],
    });
    entry.runs.push(compact(r));
    if (entry.runs.length > MAX_RUNS_PER_LINK) entry.runs.splice(0, entry.runs.length - MAX_RUNS_PER_LINK);
    entry.lastCheckedAt = r.checkedAt;

    if (r.health === 'unknown') {
      entry.unreadableStreak = (entry.unreadableStreak || 0) + 1;
      if (entry.unreadableStreak === 5) events.push({ type: 'unreadable', key, result: r, streak: 5 });
      continue;
    }
    entry.unreadableStreak = 0;
    if (r.health === 'ok') entry.lastOkAt = r.checkedAt;

    const prev = entry.lastKnown;
    const now = compact(r);
    entry.lastKnown = now;

    if (!prev) {
      if (r.health !== 'ok') events.push({ type: 'new_problem', key, result: r });
      continue;
    }
    if (prev.health !== 'fail' && now.health === 'fail') events.push({ type: 'lost', key, result: r, prev });
    else if (prev.health === 'fail' && now.health !== 'fail') events.push({ type: 'recovered', key, result: r, prev });
    if (prev.link && now.link && prev.link !== now.link && now.health !== 'fail' && prev.health !== 'fail') {
      events.push({ type: 'rel_changed', key, result: r, from: prev.link, to: now.link });
    }
    if (!prev.noindex && now.noindex) events.push({ type: 'noindex_added', key, result: r });
    if (prev.noindex && !now.noindex) events.push({ type: 'noindex_removed', key, result: r });
    if (prev.anchor && now.anchor && prev.anchor !== now.anchor) {
      events.push({ type: 'anchor_changed', key, result: r, from: prev.anchor, to: now.anchor });
    }
  }
  history.updatedAt = new Date().toISOString();
  return events;
}

/** Events that deserve a notification (good news included, so people know a fix worked). */
export const ALERT_EVENTS = new Set(['lost', 'new_problem', 'rel_changed', 'noindex_added', 'recovered', 'unreadable']);
