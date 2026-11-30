// Local web interface: `backlink-monitor ui`. Binds to 127.0.0.1 only and every API call
// needs the random session token printed in the terminal, so other websites open in the
// same browser cannot drive it.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { checkLink } from './check.js';
import { loadLinks, parseCsv } from './input.js';
import { loadHistory, saveHistory, applyResults, keyOf } from './history.js';
import { toHtml } from './report.js';
import { messages, describeIssue } from './i18n.js';

const UI_HTML = new URL('./ui.html', import.meta.url);

function csvField(v) {
  const s = String(v ?? '');
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(items) {
  const rows = [['page', 'target', 'expect', 'note'], ...items.map(i => [i.page, i.target, i.expect, i.note])];
  return rows.map(r => r.map(csvField).join(',')).join('\n') + '\n';
}

function normalizeNew(body) {
  let page = String(body.page || '').trim();
  const target = String(body.target || '').trim();
  if (!page || !target) return null;
  if (!/^https?:\/\//i.test(page)) page = `https://${page}`;
  try { new URL(page); } catch { return null; }
  return { page, target, expect: body.expect === 'any' ? 'any' : 'dofollow', note: String(body.note || '').trim().slice(0, 200) };
}

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '""', url.replace(/&/g, '^&')] : [url];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true }).unref(); } catch { /* print only */ }
}

export async function startUi({ linksFile = 'links.csv', historyFile = '.backlink-monitor/history.json', port = 4545, lang = 'en', open = true, concurrency = 4, timeoutMs = 15000 } = {}) {
  linksFile = resolve(linksFile);
  historyFile = resolve(historyFile);
  const resultsFile = resolve(dirname(historyFile), 'results.json');
  const token = randomBytes(16).toString('hex');

  let items = existsSync(linksFile) ? await loadLinks(linksFile) : [];
  let results = {};
  try { results = JSON.parse(await readFile(resultsFile, 'utf8')); } catch { /* first run */ }
  let lastEvents = [];
  const job = { running: false, done: 0, total: 0, current: [] };
  const clients = new Set();

  const saveLinks = () => writeFile(linksFile, toCsv(items), 'utf8');
  const saveResults = async () => {
    await mkdir(dirname(resultsFile), { recursive: true });
    await writeFile(resultsFile, JSON.stringify(results, null, 2), 'utf8');
  };
  const send = (event, data) => {
    const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of clients) res.write(msg);
  };

  async function state(reqLang) {
    const l = reqLang === 'tr' || reqLang === 'en' ? reqLang : lang;
    const m = messages(l);
    const history = await loadHistory(historyFile);
    return {
      lang: l,
      labels: { health: m.health, link: m.link, region: m.region, event: m.event },
      linksFile: relative(process.cwd(), linksFile) || linksFile,
      running: job.running,
      progress: { done: job.done, total: job.total },
      events: lastEvents,
      links: items.map(i => {
        const key = keyOf(i);
        const r = results[key] || null;
        const notes = r ? r.issues.filter(x => !(r.health === 'ok' && x.code === 'redirected')).map(x => ({ code: x.code, text: describeIssue(m, x) })) : [];
        return { ...i, key, result: r, notes, runs: (history.links[key]?.runs || []).slice(-30).map(r => ({ at: r.at, health: r.health })) };
      }),
    };
  }

  async function runChecks(keys) {
    const list = keys?.length ? items.filter(i => keys.includes(keyOf(i))) : [...items];
    if (!list.length || job.running) return false;
    Object.assign(job, { running: true, done: 0, total: list.length, current: [] });
    send('start', { total: list.length });
    const finished = [];
    const busyHosts = new Set();
    let next = 0;
    const worker = async () => {
      while (next < list.length) {
        const item = list[next++];
        const host = (() => { try { return new URL(item.page).hostname; } catch { return item.page; } })();
        while (busyHosts.has(host)) await new Promise(r => setTimeout(r, 200));
        busyHosts.add(host);
        try {
          const r = await checkLink(item, { timeoutMs });
          r.note = item.note;
          results[keyOf(item)] = r;
          finished.push(r);
          job.done++;
          send('result', { key: keyOf(item), result: r, done: job.done, total: job.total });
          await new Promise(res => setTimeout(res, 300));
        } finally {
          busyHosts.delete(host);
        }
      }
    };
    try {
      await Promise.all(Array.from({ length: Math.min(concurrency, list.length) }, worker));
      const history = await loadHistory(historyFile);
      lastEvents = applyResults(history, finished).map(e => ({ type: e.type, key: e.key, from: e.from, to: e.to }));
      await saveHistory(historyFile, history);
      await saveResults();
    } finally {
      job.running = false;
      send('done', { events: lastEvents });
    }
    return true;
  }

  async function readBody(req) {
    let size = 0;
    const chunks = [];
    for await (const c of req) {
      size += c.length;
      if (size > 2_000_000) throw new Error('Body too large');
      chunks.push(c);
    }
    const text = Buffer.concat(chunks).toString('utf8');
    return text ? JSON.parse(text) : {};
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
    const json = (code, data) => {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    };

    // DNS-rebinding guard: only answer to our own host name.
    const host = (req.headers.host || '').replace(/:\d+$/, '');
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(host)) { res.writeHead(403); res.end('Forbidden host'); return; }

    const given = url.searchParams.get('t') || req.headers['x-token'];
    if (given !== token) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Open the link printed in the terminal (it contains the session token).\nTerminalde yazan bağlantıyı açın (oturum anahtarını içerir).');
      return;
    }

    try {
      if (req.method === 'GET' && url.pathname === '/') {
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'",
          'X-Frame-Options': 'DENY',
          'Referrer-Policy': 'no-referrer',
        });
        res.end(await readFile(UI_HTML, 'utf8'));
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/state') return json(200, await state(url.searchParams.get('lang')));
      if (req.method === 'GET' && url.pathname === '/api/events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
        res.write(': connected\n\n');
        clients.add(res);
        const ping = setInterval(() => res.write(': ping\n\n'), 25000);
        req.on('close', () => { clearInterval(ping); clients.delete(res); });
        return;
      }
      if (req.method === 'POST' && url.pathname === '/api/links') {
        const item = normalizeNew(await readBody(req));
        if (!item) return json(400, { error: 'invalid' });
        if (items.some(i => keyOf(i) === keyOf(item))) return json(409, { error: 'exists' });
        items.push(item);
        await saveLinks();
        return json(200, { key: keyOf(item) });
      }
      if (req.method === 'POST' && url.pathname === '/api/import') {
        const { text = '', target = '' } = await readBody(req);
        const rows = parseCsv(String(text));
        let added = 0;
        const known = new Set(items.map(keyOf));
        const header = (rows[0] || []).map(h => h.trim().toLowerCase());
        const hasHeader = header.some(h => ['page', 'url', 'sayfa', 'target', 'hedef'].includes(h));
        for (const r of hasHeader ? rows.slice(1) : rows) {
          const obj = hasHeader ? Object.fromEntries(header.map((h, i) => [h, r[i]])) : { page: r[0], target: r[1], expect: r[2], note: r[3] };
          const item = normalizeNew({
            page: obj.page ?? obj.url ?? obj.sayfa,
            target: obj.target ?? obj.hedef ?? target,
            expect: /any|hepsi/i.test(obj.expect ?? obj.beklenen ?? '') ? 'any' : 'dofollow',
            note: obj.note ?? obj.not ?? '',
          });
          if (item && !known.has(keyOf(item))) { items.push(item); known.add(keyOf(item)); added++; }
        }
        await saveLinks();
        return json(200, { added });
      }
      if (req.method === 'POST' && url.pathname === '/api/delete') {
        const { keys = [] } = await readBody(req);
        const drop = new Set(keys);
        items = items.filter(i => !drop.has(keyOf(i)));
        for (const k of drop) delete results[k];
        await saveLinks();
        await saveResults();
        return json(200, { ok: true });
      }
      if (req.method === 'POST' && url.pathname === '/api/check') {
        const { keys } = await readBody(req);
        if (job.running) return json(409, { error: 'running' });
        runChecks(keys).catch(e => send('error', { message: e.message }));
        return json(202, { started: true });
      }
      if (req.method === 'GET' && url.pathname === '/api/report.html') {
        const list = items.map(i => results[keyOf(i)]).filter(Boolean);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Disposition': 'attachment; filename="backlink-report.html"' });
        res.end(toHtml(list, { lang: url.searchParams.get('lang') || lang, events: [] }));
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/links.csv') {
        res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="links.csv"' });
        res.end(toCsv(items));
        return;
      }
      json(404, { error: 'not found' });
    } catch (e) {
      json(500, { error: e.message });
    }
  });

  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', ok);
  });
  const address = `http://127.0.0.1:${server.address().port}/?t=${token}`;
  return { server, address, open: () => open && openBrowser(address) };
}
