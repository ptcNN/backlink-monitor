import { readFile } from 'node:fs/promises';

/** Minimal RFC 4180 CSV parser (quotes, escaped quotes, commas/semicolons/tabs). */
export function parseCsv(text) {
  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  const delim = [',', ';', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim() !== '') && !r[0].trim().startsWith('#'));
}

const PAGE_KEYS = ['page', 'url', 'page_url', 'source', 'sayfa', 'yayin', 'yayın', 'published_url'];
const TARGET_KEYS = ['target', 'link', 'target_url', 'hedef', 'domain', 'site'];
const EXPECT_KEYS = ['expect', 'beklenen', 'type', 'tur', 'tür'];
const NOTE_KEYS = ['note', 'not', 'label', 'etiket'];

function pick(obj, keys) {
  for (const k of keys) if (obj[k] != null && String(obj[k]).trim() !== '') return String(obj[k]).trim();
  return undefined;
}

function normalizeItem(obj, defaults) {
  const lower = Object.fromEntries(Object.entries(obj).map(([k, v]) => [k.trim().toLowerCase(), v]));
  let page = pick(lower, PAGE_KEYS);
  const target = pick(lower, TARGET_KEYS) || defaults.target;
  const expectRaw = (pick(lower, EXPECT_KEYS) || defaults.expect || 'dofollow').toLowerCase();
  if (!page || !target) return null;
  if (!/^https?:\/\//i.test(page)) page = `https://${page}`;
  return {
    page,
    target,
    expect: /any|hepsi|nofollow|farketmez|fark etmez/.test(expectRaw) ? 'any' : 'dofollow',
    note: pick(lower, NOTE_KEYS) || '',
  };
}

/** Loads links from .csv (header row: page,target[,expect,note]), .json or a plain list of URLs. */
export async function loadLinks(file, defaults = {}) {
  const text = (await readFile(file, 'utf8')).replace(/^﻿/, '');
  let items = [];
  if (/\.json$/i.test(file)) {
    const data = JSON.parse(text);
    items = (Array.isArray(data) ? data : data.links || []).map(o => normalizeItem(o, defaults));
  } else {
    const rows = parseCsv(text);
    if (!rows.length) return [];
    const header = rows[0].map(h => h.trim().toLowerCase());
    const hasHeader = header.some(h => [...PAGE_KEYS, ...TARGET_KEYS].includes(h));
    if (hasHeader) {
      items = rows.slice(1).map(r => normalizeItem(Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])), defaults));
    } else {
      // No header: "page,target" or just "page" with --target
      items = rows.map(r => normalizeItem({ page: r[0], target: r[1], expect: r[2], note: r[3] }, defaults));
    }
  }
  const valid = items.filter(Boolean);
  const seen = new Set();
  return valid.filter(i => {
    const key = `${i.page}|${i.target}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
