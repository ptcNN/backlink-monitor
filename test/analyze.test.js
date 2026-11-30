import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractLinks, findTarget, parseTarget, robotsDirectives, canonicalStatus, isBlockPage, isSoft404,
} from '../src/analyze.js';
import { analyzePage } from '../src/check.js';
import { parseCsv } from '../src/input.js';
import { applyResults } from '../src/history.js';

const page = (body, head = '') => `<!doctype html><html><head><title>Örnek yazı</title>${head}</head><body>${body}</body></html>`;
const live = html => ({ state: 'live', httpStatus: 200, finalUrl: 'https://news.example/yazi', html, xRobotsTag: '' });

test('finds a dofollow link with its anchor text', () => {
  const links = extractLinks(page('<p>Daha fazlası için <a href="https://www.client.com/">Müşteri &amp; Site</a>.</p>'), 'https://news.example/yazi');
  const r = findTarget(links, 'client.com', {});
  assert.equal(r.status, 'dofollow');
  assert.equal(r.best.anchor, 'Müşteri & Site');
  assert.equal(r.best.region, 'content');
});

test('classifies sponsored / ugc / nofollow and page-level nofollow', () => {
  const base = 'https://news.example/yazi';
  const t = parseTarget('client.com');
  assert.equal(findTarget(extractLinks(page('<a rel="sponsored noopener" href="https://client.com">x</a>'), base), t).status, 'sponsored');
  assert.equal(findTarget(extractLinks(page('<a rel=ugc href="https://client.com">x</a>'), base), t).status, 'ugc');
  assert.equal(findTarget(extractLinks(page("<a href='https://client.com' rel='nofollow'>x</a>"), base), t).status, 'nofollow');
  assert.equal(findTarget(extractLinks(page('<a href="https://client.com">x</a>'), base), t, { nofollow: true }).status, 'meta-nofollow');
});

test('prefers the dofollow copy when the same target appears twice', () => {
  const html = page('<a rel="nofollow" href="https://client.com">a</a><a href="https://client.com/x">b</a>');
  assert.equal(findTarget(extractLinks(html, 'https://n.example/'), 'client.com').status, 'dofollow');
});

test('exact URL targets report wrong-url when only another page of the domain is linked', () => {
  const html = page('<a href="https://client.com/other">x</a>');
  const r = findTarget(extractLinks(html, 'https://n.example/'), 'https://client.com/landing/');
  assert.equal(r.status, 'wrong-url');
  assert.equal(findTarget(extractLinks(page('<a href="http://www.client.com/landing">x</a>'), 'https://n.example/'), 'https://client.com/landing/').status, 'dofollow');
});

test('ignores links inside scripts and comments, detects footer region', () => {
  const html = page('<!-- <a href="https://client.com">c</a> --><script>var s = "<a href=\'https://client.com\'>s</a>"</script><footer><a href="https://client.com">f</a></footer>');
  const r = findTarget(extractLinks(html, 'https://n.example/'), 'client.com');
  assert.equal(r.matches.length, 1);
  assert.equal(r.best.region, 'footer');
});

test('subdomains match, look-alike domains do not', () => {
  const base = 'https://n.example/';
  assert.equal(findTarget(extractLinks(page('<a href="https://blog.client.com/a">x</a>'), base), 'client.com').status, 'dofollow');
  assert.equal(findTarget(extractLinks(page('<a href="https://notclient.com/a">x</a>'), base), 'client.com').status, 'missing');
});

test('resolves relative links against the page URL', () => {
  const links = extractLinks(page('<a href="/hakkimizda">x</a>'), 'https://client.com/blog/yazi');
  assert.equal(links[0].href, 'https://client.com/hakkimizda');
});

test('robots meta and X-Robots-Tag', () => {
  assert.deepEqual(robotsDirectives(page('', '<meta content="noindex, follow" name="robots">')), { noindex: true, nofollow: false });
  assert.deepEqual(robotsDirectives(page(''), 'googlebot: nofollow'), { noindex: false, nofollow: true });
  assert.deepEqual(robotsDirectives(page('', '<meta name="robots" content="none">')), { noindex: true, nofollow: true });
});

test('canonical status', () => {
  assert.equal(canonicalStatus('https://www.n.example/yazi/', 'https://n.example/yazi'), 'same');
  assert.equal(canonicalStatus('https://n.example/gundem/yazi-basligi', 'https://n.example/eski/yazi-basligi'), 'moved');
  assert.equal(canonicalStatus('https://n.example/baska', 'https://n.example/yazi'), 'different');
});

test('block pages and soft 404s', () => {
  assert.ok(isBlockPage('<html><head><title>Just a moment...</title></head></html>'));
  assert.ok(isBlockPage('<title>Attention Required! | Cloudflare</title><div class="cf-error-details"></div>'));
  assert.ok(!isBlockPage(page('<p>normal</p>')));
  assert.ok(isSoft404('<title>404 - Sayfa Bulunamadı</title>'));
  assert.ok(isSoft404('<title>Haber Sitesi | Page Not Found</title>'));
  assert.ok(!isSoft404('<title>HTTP 404 hatası nasıl çözülür?</title>'));
});

test('a Cloudflare challenge is unknown, never "link lost"', () => {
  const r = analyzePage({ page: 'https://n.example/yazi', target: 'client.com' }, live('<title>Just a moment...</title>'));
  assert.equal(r.health, 'unknown');
});

test('health levels', () => {
  const item = { page: 'https://news.example/yazi', target: 'client.com' };
  assert.equal(analyzePage(item, live(page('<a href="https://client.com">x</a>'))).health, 'ok');
  assert.equal(analyzePage(item, live(page('<a rel="nofollow" href="https://client.com">x</a>'))).health, 'warn');
  assert.equal(analyzePage({ ...item, expect: 'any' }, live(page('<a rel="nofollow" href="https://client.com">x</a>'))).health, 'ok');
  assert.equal(analyzePage(item, live(page('<p>yok</p>'))).health, 'fail');
  assert.equal(analyzePage(item, { state: 'gone', httpStatus: 404, finalUrl: item.page, html: '' }).health, 'fail');
  const home = { ...live(page('<a href="https://client.com">x</a>')), finalUrl: 'https://news.example/' };
  assert.equal(analyzePage(item, home).health, 'fail');
});

test('CSV parsing: header aliases, quotes, semicolons, comments', () => {
  const rows = parseCsv('sayfa;hedef\n# yorum\n"https://a.com/x";client.com\n');
  assert.deepEqual(rows, [['sayfa', 'hedef'], ['https://a.com/x', 'client.com']]);
});

test('history: unreadable runs never create a lost event; real loss and recovery do', () => {
  const h = { links: {} };
  const base = { page: 'https://n.example/a', target: 'client.com', issues: [], linkStatus: 'dofollow', noindex: false, canonicalStatus: 'same', link: { anchor: 'x' } };
  const at = i => new Date(Date.UTC(2026, 0, i)).toISOString();
  assert.equal(applyResults(h, [{ ...base, health: 'ok', checkedAt: at(1) }]).length, 0);
  assert.equal(applyResults(h, [{ ...base, health: 'unknown', checkedAt: at(2) }]).length, 0);
  const lost = applyResults(h, [{ ...base, health: 'fail', linkStatus: 'missing', link: null, checkedAt: at(3) }]);
  assert.deepEqual(lost.map(e => e.type), ['lost']);
  const back = applyResults(h, [{ ...base, health: 'ok', checkedAt: at(4) }]);
  assert.deepEqual(back.map(e => e.type), ['recovered']);
  const rel = applyResults(h, [{ ...base, health: 'warn', linkStatus: 'nofollow', checkedAt: at(5) }]);
  assert.deepEqual(rel.map(e => e.type), ['rel_changed']);
});
