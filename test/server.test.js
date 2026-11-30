import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startUi, toCsv } from '../src/server.js';
import { parseCsv } from '../src/input.js';

test('toCsv quotes fields and round-trips through parseCsv', () => {
  const csv = toCsv([{ page: 'https://a.example/x', target: 'b.com', expect: 'any', note: 'Not, "alıntı"' }]);
  assert.deepEqual(parseCsv(csv)[1], ['https://a.example/x', 'b.com', 'any', 'Not, "alıntı"']);
});

test('ui server: token and host checks, add and delete a link', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bm-'));
  const ui = await startUi({ linksFile: join(dir, 'links.csv'), historyFile: join(dir, 'h', 'history.json'), port: 0, open: false });
  try {
    const base = ui.address.split('/?')[0];
    const token = new URL(ui.address).searchParams.get('t');
    assert.equal((await fetch(`${base}/api/state`)).status, 403);
    assert.equal((await fetch(`${base}/api/state?t=wrong`)).status, 403);
    const h = { 'Content-Type': 'application/json', 'X-Token': token };
    const add = await fetch(`${base}/api/links`, { method: 'POST', headers: h, body: JSON.stringify({ page: 'news.example/a', target: 'mine.com' }) });
    assert.equal(add.status, 200);
    const dup = await fetch(`${base}/api/links`, { method: 'POST', headers: h, body: JSON.stringify({ page: 'https://news.example/a', target: 'mine.com' }) });
    assert.equal(dup.status, 409);
    const state = await (await fetch(`${base}/api/state`, { headers: h })).json();
    assert.equal(state.links.length, 1);
    assert.match(readFileSync(join(dir, 'links.csv'), 'utf8'), /https:\/\/news\.example\/a,mine\.com,dofollow/);
    await fetch(`${base}/api/delete`, { method: 'POST', headers: h, body: JSON.stringify({ keys: [state.links[0].key] }) });
    assert.equal((await (await fetch(`${base}/api/state`, { headers: h })).json()).links.length, 0);
  } finally {
    ui.server.closeAllConnections?.();
    ui.server.close();
  }
});
