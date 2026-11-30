import { messages, describeIssue } from './i18n.js';

const ORDER = { fail: 0, warn: 1, unknown: 2, ok: 3 };
const ICON = { ok: '🟢', warn: '🟡', fail: '🔴', unknown: '⚪' };
const PROJECT_URL = 'https://github.com/backlinkajans/backlink-monitor';
const SPONSOR = { tr: 'https://backlinkajans.com', en: 'https://backlinkajans.com/en' };

export function summarize(results) {
  const s = { total: results.length, ok: 0, warn: 0, fail: 0, unknown: 0 };
  for (const r of results) s[r.health]++;
  return s;
}

const sorted = results => [...results].sort((a, b) => ORDER[a.health] - ORDER[b.health]);
const shortUrl = u => String(u).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const mdEscape = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

function visibleIssues(r) {
  // Info-only notes that are noise in a table when the link is healthy.
  return r.issues.filter(i => !(r.health === 'ok' && i.code === 'redirected'));
}

export function eventLine(m, e) {
  const r = e.result;
  let detail = '';
  if (e.type === 'rel_changed') detail = ` (${m.link[e.from] || e.from} → ${m.link[e.to] || e.to})`;
  else if (e.type === 'anchor_changed') detail = ` ("${e.from}" → "${e.to}")`;
  else {
    const first = r.issues.find(i => !['redirected', 'outside_content', 'canonical_moved'].includes(i.code));
    if (first) detail = ` — ${describeIssue(m, first)}`;
  }
  return `${m.event[e.type] || e.type}: ${shortUrl(r.page)} → ${r.target}${detail}`;
}

export function toMarkdown(results, { lang = 'en', events = [] } = {}) {
  const m = messages(lang);
  const s = summarize(results);
  const lines = [];
  lines.push(`## ${m.ui.title}`, '');
  lines.push(`**${m.ui.total}: ${s.total}** · ${ICON.ok} ${m.health.ok}: ${s.ok} · ${ICON.warn} ${m.health.warn}: ${s.warn} · ${ICON.fail} ${m.health.fail}: ${s.fail} · ${ICON.unknown} ${m.health.unknown}: ${s.unknown}`, '');
  if (events) {
    lines.push(`### ${m.ui.changes}`, '');
    if (!events.length) lines.push(m.ui.noChanges, '');
    else { for (const e of events) lines.push(`- ${eventLine(m, e)}`); lines.push(''); }
  }
  lines.push(`### ${m.ui.allLinks}`, '');
  lines.push(`| | ${m.ui.page} | ${m.ui.target} | ${m.ui.rel} | ${m.ui.anchor} | ${m.ui.notes} |`);
  lines.push('|---|---|---|---|---|---|');
  for (const r of sorted(results)) {
    const notes = visibleIssues(r).map(i => describeIssue(m, i)).join('; ');
    lines.push(`| ${ICON[r.health]} | [${mdEscape(shortUrl(r.page))}](${r.page}) | ${mdEscape(r.target)} | ${r.linkStatus ? mdEscape(m.link[r.linkStatus]) : '—'} | ${mdEscape(r.link?.anchor || '—')} | ${mdEscape(notes || '—')} |`);
  }
  lines.push('', `<sub>${m.ui.generated}: ${new Date().toISOString()} · [backlink-monitor](${PROJECT_URL}) · ${m.ui.poweredBy} — [BacklinkAjans](${SPONSOR[lang] || SPONSOR.en})</sub>`, '');
  return lines.join('\n');
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function toHtml(results, { lang = 'en', events = [] } = {}) {
  const m = messages(lang);
  const s = summarize(results);
  const rows = sorted(results).map(r => {
    const notes = visibleIssues(r).map(i => `<li>${esc(describeIssue(m, i))}</li>`).join('');
    return `<tr class="h-${r.health}">
  <td><span class="pill ${r.health}">${esc(m.health[r.health])}</span></td>
  <td class="url"><a href="${esc(r.page)}" target="_blank" rel="noopener">${esc(shortUrl(r.page))}</a></td>
  <td>${esc(r.target)}</td>
  <td>${r.linkStatus ? `<code>${esc(m.link[r.linkStatus])}</code>` : '—'}</td>
  <td>${esc(r.link?.anchor || '—')}</td>
  <td>${notes ? `<ul>${notes}</ul>` : '—'}</td>
</tr>`;
  }).join('\n');
  const changes = events.length
    ? `<ul class="events">${events.map(e => `<li class="ev-${e.type} eh-${e.result.health}">${esc(eventLine(m, e))}</li>`).join('')}</ul>`
    : `<p class="muted">${esc(m.ui.noChanges)}</p>`;

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(m.ui.title)}</title>
<style>
  :root { --bg:#fafaf9; --card:#fff; --ink:#1c1917; --muted:#78716c; --line:#e7e5e4;
          --ok:#047857; --okbg:#ecfdf5; --warn:#9a3412; --warnbg:#fff7ed; --fail:#b91c1c; --failbg:#fef2f2; --unk:#475569; --unkbg:#f1f5f9; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--ink); font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; }
  main { max-width:1200px; margin:0 auto; padding:32px 20px 48px; }
  h1 { font-size:26px; margin:0 0 4px; letter-spacing:-.01em; }
  h2 { font-size:16px; margin:32px 0 12px; }
  .muted { color:var(--muted); }
  .stats { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:12px; margin-top:20px; }
  .stat { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:14px 16px; }
  .stat b { display:block; font-size:24px; }
  .stat.ok b{color:var(--ok)} .stat.warn b{color:var(--warn)} .stat.fail b{color:var(--fail)} .stat.unknown b{color:var(--unk)}
  .events { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:12px 16px 12px 32px; margin:0; }
  .events li { margin:4px 0; }
  .events li { font-weight:600; } .eh-fail { color:var(--fail); } .eh-warn { color:var(--warn); } .eh-ok { color:var(--ok); } .eh-unknown { color:var(--unk); }
  .table { background:var(--card); border:1px solid var(--line); border-radius:12px; overflow-x:auto; }
  table { width:100%; border-collapse:collapse; }
  th, td { text-align:left; padding:10px 12px; border-bottom:1px solid var(--line); vertical-align:top; }
  th { font-size:12px; text-transform:uppercase; letter-spacing:.04em; color:var(--muted); background:#f5f5f4; }
  tr:last-child td { border-bottom:0; }
  td.url { max-width:340px; word-break:break-all; }
  td ul { margin:0; padding-left:16px; }
  a { color:inherit; }
  code { background:#f5f5f4; padding:1px 6px; border-radius:6px; font-size:12px; }
  .pill { display:inline-block; padding:2px 10px; border-radius:999px; font-size:12px; font-weight:600; white-space:nowrap; }
  .pill.ok{color:var(--ok);background:var(--okbg)} .pill.warn{color:var(--warn);background:var(--warnbg)}
  .pill.fail{color:var(--fail);background:var(--failbg)} .pill.unknown{color:var(--unk);background:var(--unkbg)}
  footer { margin-top:28px; font-size:12px; color:var(--muted); }
  @media (max-width:700px){ .stats{grid-template-columns:repeat(2,1fr)} }
</style>
</head>
<body>
<main>
  <h1>${esc(m.ui.title)}</h1>
  <div class="muted">${esc(m.ui.generated)}: ${esc(new Date().toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB'))}</div>
  <div class="stats">
    <div class="stat"><span class="muted">${esc(m.ui.total)}</span><b>${s.total}</b></div>
    <div class="stat ok"><span class="muted">${esc(m.health.ok)}</span><b>${s.ok}</b></div>
    <div class="stat warn"><span class="muted">${esc(m.health.warn)}</span><b>${s.warn}</b></div>
    <div class="stat fail"><span class="muted">${esc(m.health.fail)}</span><b>${s.fail}</b></div>
    <div class="stat unknown"><span class="muted">${esc(m.health.unknown)}</span><b>${s.unknown}</b></div>
  </div>
  <h2>${esc(m.ui.changes)}</h2>
  ${changes}
  <h2>${esc(m.ui.allLinks)}</h2>
  <div class="table"><table>
    <thead><tr><th>${esc(m.ui.status)}</th><th>${esc(m.ui.page)}</th><th>${esc(m.ui.target)}</th><th>${esc(m.ui.rel)}</th><th>${esc(m.ui.anchor)}</th><th>${esc(m.ui.notes)}</th></tr></thead>
    <tbody>
${rows}
    </tbody>
  </table></div>
  <footer><a href="${PROJECT_URL}">backlink-monitor</a> · ${esc(m.ui.poweredBy)} — <a href="${SPONSOR[lang] || SPONSOR.en}">BacklinkAjans</a></footer>
</main>
</body>
</html>
`;
}
