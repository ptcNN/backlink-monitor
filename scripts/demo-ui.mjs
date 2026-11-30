// Seeds a folder with demo links, results and history (no network) for the README screenshot.
// Usage: node scripts/demo-ui.mjs <lang> <folder>   then: node src/cli.js ui <folder>/links.csv --history <folder>/.backlink-monitor/history.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { analyzePage } from '../src/check.js';
import { applyResults, keyOf } from '../src/history.js';
import { toCsv } from '../src/server.js';

const [lang = 'en', dir = 'demo-ui'] = process.argv.slice(2);
const tr = lang === 'tr';
const site = tr ? 'siteniz.com' : 'yoursite.com';
const page = (body, head = '') => `<html><head><title>Demo</title>${head}</head><body><article>${body}</article></body></html>`;
const a = (rel, text, wrap = s => s) => wrap(`<p>… <a href="https://${site}/"${rel ? ` rel="${rel}"` : ''}>${text}</a> …</p>`);
const live = (url, html) => ({ state: 'live', httpStatus: 200, finalUrl: url, html, xRobotsTag: '' });

const cases = [
  [tr ? 'https://haber-sitesi.com/kosu-ayakkabisi-rehberi' : 'https://news-site.com/running-shoes-guide', tr ? 'Mart tanıtım yazısı' : 'Guest post March', p => live(p, page(a('', tr ? 'en iyi koşu ayakkabısı' : 'best running shoes')))],
  [tr ? 'https://teknoloji.ornek/2026-incelemesi' : 'https://tech.example/2026-review', tr ? 'İnceleme' : 'Review', p => live(p, page(a('', tr ? 'Siteniz' : 'YourSite')))],
  [tr ? 'https://ekonomi.ornek/girisimciler' : 'https://business.example/founders', '', p => live(p, page(a('', tr ? 'markanız' : 'your brand')))],
  [tr ? 'https://blog.ornek/en-iyi-araclar' : 'https://blog.example/top-tools', tr ? 'Liste yazısı' : 'Listicle', p => live(p, page(a('sponsored', tr ? 'Siteniz' : 'YourSite')))],
  [tr ? 'https://gazete.ornek/eski-yazi' : 'https://daily.example/old-article', '', p => live(p, page(a('', tr ? 'buradan' : 'here'), '<meta name="robots" content="noindex">'))],
  [tr ? 'https://dergi.ornek/rehber' : 'https://magazine.example/guide', tr ? 'Ocak yayını' : 'January post', p => live(p, page('<p>…</p>'))],
  [tr ? 'https://korumali.ornek/yazi' : 'https://protected.example/post', '', p => live(p, '<title>Just a moment...</title>')],
];

const items = cases.map(([p, note]) => ({ page: p, target: site, expect: 'dofollow', note }));
const history = { links: {} };
const day = i => new Date(Date.now() - (14 - i) * 86400000).toISOString();
// Two weeks of healthy history, then today's real analysis.
for (let i = 0; i < 14; i++) {
  applyResults(history, items.map((it, n) => ({
    ...it, health: n === 6 && i % 3 === 0 ? 'unknown' : 'ok', linkStatus: 'dofollow', noindex: false, canonicalStatus: 'same',
    link: { anchor: 'x' }, issues: [], checkedAt: day(i),
  })));
}
const results = cases.map(([p, , f], n) => {
  const r = analyzePage(items[n], f(p));
  r.checkedAt = new Date(Date.now() - (n * 7 + 3) * 60000).toISOString();
  return r;
});
applyResults(history, results);

mkdirSync(join(dir, '.backlink-monitor'), { recursive: true });
writeFileSync(join(dir, 'links.csv'), toCsv(items));
writeFileSync(join(dir, '.backlink-monitor', 'history.json'), JSON.stringify(history, null, 2));
writeFileSync(join(dir, '.backlink-monitor', 'results.json'), JSON.stringify(Object.fromEntries(results.map(r => [keyOf(r), r])), null, 2));
console.log(dir);
