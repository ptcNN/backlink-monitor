#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { writeFile, appendFile, rm, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { checkLink, checkAll } from './check.js';
import { loadLinks } from './input.js';
import { loadHistory, saveHistory, applyResults, ALERT_EVENTS } from './history.js';
import { toMarkdown, toHtml, summarize, eventLine } from './report.js';
import { detectLang, messages, describeIssue } from './i18n.js';
import { startUi } from './server.js';
import { readFile } from 'node:fs/promises';
import { keyOf } from './history.js';

const HELP = `backlink-monitor — check and track your backlinks

Usage:
  backlink-monitor check <page-url> <target> [options]
      Checks one page. <target> is a domain (example.com) or an exact URL.

  backlink-monitor ui [links.csv] [--port 4545]
      Opens a local web interface to add links, run checks and see the history.

  backlink-monitor run <links.csv|links.json> [options]
      Checks every link in the file, compares with the previous run and writes reports.
      CSV columns: page,target[,expect,note]   (expect: dofollow | any)

Options:
  --target <domain>       Default target when the file has no target column
  --history <file>        History file (default: .backlink-monitor/history.json)
  --html <file>           Write an HTML report
  --markdown <file>       Write a Markdown report
  --json <file>           Write raw results as JSON
  --alerts <file>         Write a Markdown alert only when something changed (deleted otherwise)
  --lang <tr|en>          Output language (default: from system locale)
  --concurrency <n>       Parallel requests (default: 4, one per host at a time)
  --timeout <ms>          Per-request timeout (default: 15000)
  --fail-on <mode>        Exit code 1 on: lost | problem | never (default: never)
  --quiet                 Only print the summary
  -h, --help              Show this help
`;

const COLOR = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code, s) => (COLOR ? `\x1b[${code}m${s}\x1b[0m` : s);
const HEALTH_COLOR = { ok: 32, warn: 33, fail: 31, unknown: 90 };

async function writeOut(file, content) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content, 'utf8');
}

function printResult(m, r) {
  const head = paint(HEALTH_COLOR[r.health], `● ${m.health[r.health]}`);
  console.log(`${head}  ${r.page}`);
  console.log(`   → ${r.target}${r.linkStatus ? `  [${m.link[r.linkStatus]}]` : ''}${r.link?.anchor ? `  "${r.link.anchor}"` : ''}`);
  for (const i of r.issues) {
    if (r.health === 'ok' && i.code === 'redirected') continue;
    console.log(paint(90, `     · ${describeIssue(m, i)}`));
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      target: { type: 'string' },
      history: { type: 'string', default: '.backlink-monitor/history.json' },
      html: { type: 'string' },
      markdown: { type: 'string' },
      json: { type: 'string' },
      alerts: { type: 'string' },
      lang: { type: 'string' },
      concurrency: { type: 'string', default: '4' },
      timeout: { type: 'string', default: '15000' },
      port: { type: 'string', default: '4545' },
      'no-open': { type: 'boolean', default: false },
      'fail-on': { type: 'string', default: 'never' },
      expect: { type: 'string', default: 'dofollow' },
      quiet: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });

  const [command, ...args] = positionals;
  if (values.help || !command) {
    console.log(HELP);
    return command || values.help ? 0 : 1;
  }
  const lang = detectLang(values.lang);
  const m = messages(lang);
  const timeoutMs = Number(values.timeout) || 15000;

  if (command === 'check') {
    const [page, target = values.target] = args;
    if (!page || !target) { console.error('Usage: backlink-monitor check <page-url> <target>'); return 1; }
    const r = await checkLink({ page: /^https?:\/\//i.test(page) ? page : `https://${page}`, target, expect: values.expect }, { timeoutMs });
    if (values.json) await writeOut(values.json, JSON.stringify(r, null, 2));
    printResult(m, r);
    return r.health === 'fail' ? 1 : 0;
  }

  if (command === 'ui') {
    const [file = 'links.csv'] = args;
    let port = Number(values.port) || 4545;
    for (let attempt = 0; ; attempt++) {
      try {
        const ui = await startUi({
          linksFile: file, historyFile: values.history, port, lang, open: !values['no-open'],
          concurrency: Number(values.concurrency) || 4, timeoutMs,
        });
        console.log(lang === 'tr'
          ? `backlink-monitor arayüzü açık:

  ${ui.address}

Kapatmak için Ctrl+C.`
          : `backlink-monitor is running:

  ${ui.address}

Press Ctrl+C to stop.`);
        ui.open();
        return new Promise(() => {});
      } catch (e) {
        if (e.code === 'EADDRINUSE' && attempt < 10) { port++; continue; }
        throw e;
      }
    }
  }

  if (command === 'run') {
    const [file] = args;
    if (!file) { console.error('Usage: backlink-monitor run <links.csv>'); return 1; }
    const items = await loadLinks(file, { target: values.target, expect: values.expect });
    if (!items.length) { console.error(`No links found in ${file}. Expected columns: page,target`); return 1; }

    console.log(`${m.ui.checking}: ${items.length}`);
    let n = 0;
    const results = await checkAll(items, {
      concurrency: Number(values.concurrency) || 4,
      timeoutMs,
      onResult: r => {
        n++;
        if (values.quiet) return;
        process.stdout.write(`[${n}/${items.length}] `);
        printResult(m, r);
      },
    });
    results.forEach((r, i) => { r.note = items[i].note; });

    const history = await loadHistory(values.history);
    const events = applyResults(history, results);
    await saveHistory(values.history, history);

    // Keep the full latest result per link next to the history, so `ui` can show details.
    const resultsFile = resolve(dirname(values.history), 'results.json');
    let stored = {};
    try { stored = JSON.parse(await readFile(resultsFile, 'utf8')); } catch { /* none yet */ }
    for (const r of results) stored[keyOf(r)] = r;
    await writeOut(resultsFile, JSON.stringify(stored, null, 2));

    if (values.html) await writeOut(values.html, toHtml(results, { lang, events }));
    if (values.markdown) await writeOut(values.markdown, toMarkdown(results, { lang, events }));
    if (values.json) await writeOut(values.json, JSON.stringify({ results, events }, null, 2));

    const alerts = events.filter(e => ALERT_EVENTS.has(e.type));
    if (values.alerts) {
      if (alerts.length) await writeOut(values.alerts, toMarkdown(results, { lang, events: alerts }));
      else await rm(values.alerts, { force: true });
    }

    const s = summarize(results);
    console.log('');
    console.log(`${m.ui.done} — ${m.ui.total}: ${s.total} · ${paint(32, `${m.health.ok} ${s.ok}`)} · ${paint(33, `${m.health.warn} ${s.warn}`)} · ${paint(31, `${m.health.fail} ${s.fail}`)} · ${paint(90, `${m.health.unknown} ${s.unknown}`)}`);
    if (events.length) {
      console.log(`\n${m.ui.changes}:`);
      for (const e of events) console.log(`  - ${eventLine(m, e)}`);
    }

    if (process.env.GITHUB_OUTPUT) {
      const lost = events.filter(e => e.type === 'lost' || e.type === 'new_problem').length;
      const lines = [
        `total=${s.total}`, `ok=${s.ok}`, `warn=${s.warn}`, `fail=${s.fail}`, `unknown=${s.unknown}`,
        `changes=${events.length}`, `alerts=${alerts.length}`, `lost=${lost}`,
      ];
      await appendFile(process.env.GITHUB_OUTPUT, lines.join('\n') + '\n', 'utf8');
    }

    const failOn = values['fail-on'];
    if (failOn === 'lost' && events.some(e => e.type === 'lost' || e.type === 'new_problem')) return 1;
    if (failOn === 'problem' && s.fail > 0) return 1;
    return 0;
  }

  console.error(`Unknown command: ${command}\n`);
  console.log(HELP);
  return 1;
}

main().then(code => { process.exitCode = code; }, err => {
  console.error(err?.message || err);
  process.exitCode = 1;
});
