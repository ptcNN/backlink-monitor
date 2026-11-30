import { fetchPage } from './fetch.js';
import {
  extractLinks, robotsDirectives, canonicalOf, canonicalStatus, isBlockPage, isSoft404,
  findTarget, parseTarget, normalizeUrl, titleOf,
} from './analyze.js';

/**
 * Health of a single backlink:
 *   ok       link is there and matches what you expect
 *   warn     link is there but something lowers its value (nofollow, noindex, other canonical...)
 *   fail     link or page is gone
 *   unknown  the page could not be read (bot protection, timeout). Never treated as lost.
 */
const FAIL = new Set(['page_gone', 'soft_404', 'link_missing']);
const WARN = new Set(['wrong_url', 'not_dofollow', 'noindex', 'canonical_different']);

export function healthOf(issues) {
  if (issues.some(i => FAIL.has(i.code))) return 'fail';
  if (issues.some(i => i.code === 'blocked' || i.code === 'fetch_error')) return 'unknown';
  if (issues.some(i => WARN.has(i.code))) return 'warn';
  return 'ok';
}

/** Analyses already-fetched HTML. Separated from the network so it can be tested and reused. */
export function analyzePage({ page, target, expect = 'dofollow' }, fetched) {
  const result = {
    page,
    target,
    expect,
    checkedAt: new Date().toISOString(),
    httpStatus: fetched.httpStatus,
    finalUrl: fetched.finalUrl,
    pageState: fetched.state,
    title: '',
    link: null,
    linkStatus: null,
    linkCount: 0,
    noindex: false,
    canonical: null,
    canonicalStatus: null,
    issues: [],
    health: 'unknown',
  };
  const add = (code, extra = {}) => result.issues.push({ code, ...extra });

  if (fetched.state === 'gone') add('page_gone', { httpStatus: fetched.httpStatus });
  else if (fetched.state === 'blocked') add('blocked', { httpStatus: fetched.httpStatus });
  else if (fetched.state === 'error') add('fetch_error', { error: fetched.error });
  else if (isBlockPage(fetched.html)) {
    result.pageState = 'blocked';
    add('blocked', { httpStatus: fetched.httpStatus, reason: 'challenge-page' });
  } else if (isSoft404(fetched.html)) {
    result.pageState = 'gone';
    add('soft_404');
  }

  if (result.pageState === 'live') {
    const html = fetched.html;
    const base = fetched.finalUrl || page;
    result.title = titleOf(html).slice(0, 200);

    if (normalizeUrl(base) !== normalizeUrl(page)) {
      add('redirected', { to: base });
      // A redirect to the site's home page almost always means the article was removed.
      try {
        if (new URL(base).pathname.replace(/\/+$/, '') === '' && new URL(page).pathname.replace(/\/+$/, '') !== '') {
          result.pageState = 'gone';
          add('page_gone', { reason: 'redirected-to-home' });
        }
      } catch { /* ignore */ }
    }

    if (result.pageState === 'live') {
      const robots = robotsDirectives(html, fetched.xRobotsTag);
      result.noindex = robots.noindex;
      result.canonical = canonicalOf(html, base);
      result.canonicalStatus = canonicalStatus(result.canonical, base);

      const found = findTarget(extractLinks(html, base), parseTarget(target), robots);
      result.linkStatus = found.status;
      result.linkCount = found.matches.length;
      if (found.best) {
        result.link = { href: found.best.href, anchor: found.best.anchor, rel: found.best.rel, region: found.best.region };
      } else if (found.status === 'wrong-url' && found.matches[0]) {
        result.link = { href: found.matches[0].href, anchor: found.matches[0].anchor, rel: found.matches[0].rel, region: found.matches[0].region };
      }

      if (found.status === 'missing') add('link_missing');
      else if (found.status === 'wrong-url') add('wrong_url', { href: result.link?.href });
      else if (found.status !== 'dofollow') {
        add(expect === 'dofollow' ? 'not_dofollow' : 'nofollow_info', { kind: found.status });
      }
      if (result.link && result.link.region !== 'content') add('outside_content', { region: result.link.region });
      if (robots.noindex) add('noindex');
      if (result.canonicalStatus === 'different') add('canonical_different', { canonical: result.canonical });
      if (result.canonicalStatus === 'moved') add('canonical_moved', { canonical: result.canonical });
    }
  }

  result.health = healthOf(result.issues);
  return result;
}

export async function checkLink(item, options = {}) {
  const fetched = await fetchPage(item.page, options);
  return analyzePage(item, fetched);
}

/** Checks many links with limited concurrency and at most one request at a time per host. */
export async function checkAll(items, { concurrency = 4, delayMs = 500, onResult, ...options } = {}) {
  const results = new Array(items.length);
  const busyHosts = new Map();
  let next = 0;

  const hostOfPage = p => { try { return new URL(p).hostname; } catch { return p; } };

  async function worker() {
    while (next < items.length) {
      const i = next++;
      const host = hostOfPage(items[i].page);
      while (busyHosts.has(host)) await busyHosts.get(host);
      let release;
      busyHosts.set(host, new Promise(r => { release = r; }));
      try {
        results[i] = await checkLink(items[i], options);
        onResult?.(results[i], i);
        if (delayMs) await new Promise(r => setTimeout(r, delayMs));
      } finally {
        busyHosts.delete(host);
        release();
      }
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, items.length)) }, worker));
  return results;
}
