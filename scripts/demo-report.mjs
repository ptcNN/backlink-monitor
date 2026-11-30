// Builds a demo HTML report from synthetic pages (no network) for the README screenshot.
// Usage: node scripts/demo-report.mjs <lang> <out.html>
import { writeFileSync } from 'node:fs';
import { analyzePage } from '../src/check.js';
import { applyResults } from '../src/history.js';
import { toHtml } from '../src/report.js';

const [lang = 'en', outFile = 'demo-report.html'] = process.argv.slice(2);
const tr = lang === 'tr';
const site = tr ? 'siteniz.com' : 'yoursite.com';
const page = (body, head = '') => `<html><head><title>Demo</title>${head}</head><body><article>${body}</article><footer>© Demo</footer></body></html>`;
const a = (rel, text, href = `https://${site}/`) => `<p>… <a href="${href}"${rel ? ` rel="${rel}"` : ''}>${text}</a> …</p>`;
const live = (url, html) => ({ state: 'live', httpStatus: 200, finalUrl: url, html, xRobotsTag: '' });

const cases = [
  [tr ? 'https://haber-sitesi.com/kosu-ayakkabisi-rehberi' : 'https://news-site.com/running-shoes-guide', p => live(p, page(a('', tr ? 'en iyi koşu ayakkabısı' : 'best running shoes')))],
  [tr ? 'https://teknoloji.ornek/2026-incelemesi' : 'https://tech.example/2026-review', p => live(p, page(a('', tr ? 'Siteniz' : 'YourSite')))],
  [tr ? 'https://blog.ornek/en-iyi-araclar' : 'https://blog.example/top-tools', p => live(p, page(a('sponsored', tr ? 'Siteniz' : 'YourSite')))],
  [tr ? 'https://forum.ornek/konu/123' : 'https://forum.example/thread/123', p => live(p, page(a('ugc nofollow', tr ? 'buradan' : 'here')))],
  [tr ? 'https://gazete.ornek/eski-yazi' : 'https://daily.example/old-article', p => live(p, page(a('', tr ? 'markanız' : 'your brand'), '<meta name="robots" content="noindex">'))],
  [tr ? 'https://dergi.ornek/rehber' : 'https://magazine.example/guide', p => live(p, page('<p>…</p>'))],
  [tr ? 'https://yerel-haber.ornek/silinen-yazi' : 'https://local-news.example/deleted-post', p => ({ state: 'gone', httpStatus: 404, finalUrl: p, html: '', xRobotsTag: '' })],
  [tr ? 'https://korumali.ornek/yazi' : 'https://protected.example/post', p => live(p, '<title>Just a moment...</title>')],
];

const prevOk = cases.slice(0, 6).map(([p]) => ({
  page: p, target: site, health: 'ok', linkStatus: 'dofollow', noindex: false, canonicalStatus: 'same',
  link: { anchor: 'x' }, issues: [], checkedAt: '2026-11-30T06:17:00Z',
}));
const history = { links: {} };
applyResults(history, prevOk);

const results = cases.map(([p, f]) => analyzePage({ page: p, target: site, expect: 'dofollow' }, f(p)));
const events = applyResults(history, results).filter(e => e.type !== 'anchor_changed');
writeFileSync(outFile, toHtml(results, { lang, events }));
console.log(outFile);
