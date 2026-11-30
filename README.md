<div align="center">

<img src="assets/banner.svg" alt="backlink-monitor — Know the day a backlink disappears" width="100%">

<br>

[![Tests](https://github.com/ptcNN/backlink-monitor/actions/workflows/test.yml/badge.svg)](https://github.com/ptcNN/backlink-monitor/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-10b981.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-%E2%89%A520-1c1917.svg)
![Dependencies](https://img.shields.io/badge/dependencies-0-10b981.svg)
![Runs on GitHub Actions](https://img.shields.io/badge/runs%20on-GitHub%20Actions-1c1917.svg?logo=githubactions&logoColor=white)

**[Interface](#️-use-it-on-your-computer-with-an-interface)** · **[Quick start](#-track-your-links-in-3-minutes)** · **[GitHub Action](#-add-it-to-any-repository-github-action)** · **[Command line](#-command-line)** · **[Statuses](#-what-the-statuses-mean)** · **[Türkçe](README.tr.md)**

</div>

---

You paid for a guest post, got a link, and moved on. Six months later the article is gone, the link became `nofollow`, or the page was quietly set to `noindex`. Nobody tells you.

**backlink-monitor** checks every page that links to you, every day, and opens an issue the moment something changes. GitHub emails you about it. No server, no subscription, no code.

<img src="assets/how-it-works.svg" alt="How it works: add links to links.csv, GitHub Actions checks daily, you get an issue and an e-mail when something changes" width="100%">

## ✨ What it catches

| | |
|---|---|
| 🔗 **Link removed** | The page is up but your link is not there anymore |
| 🗑️ **Page removed** | 404 / 410, soft 404 ("page not found" with a 200), or the article redirects to the home page |
| 🚫 **Link not followed** | `nofollow`, `sponsored`, `ugc`, or a page-wide `<meta name="robots" content="nofollow">` / `X-Robots-Tag` |
| 👻 **Page hidden from Google** | `noindex`, or a canonical that points to another page |
| 🎯 **Wrong target** | The link goes to a different URL than the one you paid for |
| 📍 **Weak placement** | The link sits in the footer, sidebar or menu instead of the article |
| ✏️ **Anchor changed** | Someone edited your anchor text |

**No false alarms.** Cloudflare challenges, 403 and 429 answers are reported as *unreadable* and retried. They never count as a lost link. Alerts are sent only when something **changes**, and you get a "recovered" note when a problem is fixed.

## 🖥️ Use it on your computer, with an interface

One command opens a local dashboard in your browser. Add links, check them with one click, see the history. Everything stays on your computer in a `links.csv` file. You only need [Node.js](https://nodejs.org) 20 or newer.

```bash
npx github:ptcNN/backlink-monitor ui
```

<img src="assets/ui.png" alt="backlink-monitor local interface with healthy, warning, broken and unreadable links" width="100%">

> [!NOTE]
> **Windows PowerShell** says *"running scripts is disabled"*? Type `npx.cmd` instead of `npx`:
> `npx.cmd github:ptcNN/backlink-monitor ui`

Run it in any folder: it uses `links.csv` there (or creates it). The same file works with the command line and the daily GitHub check below, so you can start on your computer and move to automatic tracking later.

## 🚀 Track your links in 3 minutes

No repository yet? Start from the template:

1. Click **[Use this template](https://github.com/ptcNN/backlink-monitor/generate)** → **Create a new repository**. Private is fine.
2. In your new repository, open `links.csv`, click ✏️ and put in your own links:

   ```csv
   page,target,expect,note
   https://news-site.com/article-about-you,yoursite.com,dofollow,Guest post March
   https://blog.example/review,https://yoursite.com/product/,any,Review
   ```

   | Column | |
   |---|---|
   | `page` | The page that links to you |
   | `target` | Your domain (`yoursite.com`: any page of it counts) or an exact URL |
   | `expect` | `dofollow` (default: a nofollow link is a warning) or `any` |
   | `note` | Optional, for yourself |

3. **Commit changes.** The first check starts right away and then runs every day. Open the **Actions** tab to watch it.

Your report lives in `data/report.md`. When something changes you get an issue labelled `backlink-alert`:

<img src="assets/report.png" alt="Example backlink report with healthy, warning, broken and unreadable links" width="100%">

> [!TIP]
> Want Turkish reports? Go to **Settings → Secrets and variables → Actions → Variables** and add `BACKLINK_MONITOR_LANG` = `tr`.

## ⚡ Add it to any repository (GitHub Action)

Already have a repository for your site? Add `links.csv` to it and create `.github/workflows/backlinks.yml`:

```yaml
name: Backlinks
on:
  schedule:
    - cron: '17 6 * * *'   # every day
  workflow_dispatch:

permissions:
  contents: write   # save history and report
  issues: write     # open an issue when something changes

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: ptcNN/backlink-monitor@v1
        with:
          links: links.csv
```

<details>
<summary><b>Inputs and outputs</b></summary>

| Input | Default | |
|---|---|---|
| `links` | `links.csv` | CSV or JSON file with your links |
| `target` | | Default target domain when the file has no `target` column |
| `lang` | `en` | Report language: `en` or `tr` |
| `data-dir` | `data` | Folder for `history.json`, `report.md` and `report.html` |
| `create-issue` | `true` | Open an issue when something changes |
| `issue-label` | `backlink-alert` | Label of the alert issues |
| `commit` | `true` | Commit history and report back to the repository |
| `fail-on` | `never` | Fail the job on `lost` (new problems) or `problem` (any broken link) |
| `concurrency` | `4` | Parallel requests |

| Output | |
|---|---|
| `total`, `ok`, `warn`, `fail`, `unknown` | Counts per status |
| `changes`, `alerts` | Changes since the last run, and how many of them are alerts |
| `report` | Path of the Markdown report |

Want a Slack or Discord message instead of an issue? Set `create-issue: false` and use the outputs in your next step.

</details>

## 💻 Command line

No install needed, only [Node.js](https://nodejs.org) 20 or newer.

<img src="assets/terminal.svg" alt="Terminal output of backlink-monitor run" width="100%">

```bash
# one page
npx github:ptcNN/backlink-monitor check https://news-site.com/article yoursite.com

# local web interface
npx github:ptcNN/backlink-monitor ui links.csv --port 4545

# a whole list, with history and an HTML report
npx github:ptcNN/backlink-monitor run links.csv --html report.html
```

<details>
<summary><b>All options</b></summary>

| Option | |
|---|---|
| `--target <domain>` | Default target when the file has no `target` column |
| `--history <file>` | History file (default `.backlink-monitor/history.json`) |
| `--html <file>` | Write an HTML report |
| `--markdown <file>` | Write a Markdown report |
| `--json <file>` | Write raw results as JSON |
| `--alerts <file>` | Write a Markdown alert only when something changed |
| `--lang tr\|en` | Report language |
| `--concurrency <n>` | Parallel requests (default 4, never two at once to the same site) |
| `--timeout <ms>` | Per-request timeout (default 15000) |
| `--fail-on lost\|problem` | Exit with code 1, handy in CI |

Input can be CSV (comma, semicolon or tab), JSON (`[{ "page": "...", "target": "..." }]`) or a plain list of URLs together with `--target`.

</details>

<details>
<summary><b>Use it as a library</b></summary>

```js
import { checkLink } from 'backlink-monitor';

const r = await checkLink({ page: 'https://news-site.com/article', target: 'yoursite.com' });
console.log(r.health);      // 'ok' | 'warn' | 'fail' | 'unknown'
console.log(r.linkStatus);  // 'dofollow' | 'nofollow' | 'sponsored' | 'ugc' | 'meta-nofollow' | 'missing' | 'wrong-url'
console.log(r.link?.anchor, r.link?.region, r.noindex, r.canonicalStatus);
```

</details>

## 🚦 What the statuses mean

| Status | Meaning |
|---|---|
| 🟢 **Healthy** | The link is there and is what you expect |
| 🟡 **Warning** | The link is there but worth less: nofollow / sponsored / ugc, a noindex page, a canonical to another page, or a different URL than expected |
| 🔴 **Broken** | The page was removed (404/410, soft 404, redirect to home) or the link is gone |
| ⚪ **Unreadable** | Bot protection or a timeout. Retried next time, never counted as lost |

## ⚠️ Limits

- The raw HTML is read, the way search engines read it first. Links injected later by JavaScript are not seen.
- Some sites block every automated visitor. Those stay *unreadable*; check them by hand.
- It does not check whether Google has actually indexed the page, because that needs a search API key.

## 🤝 Contributing

Issues and pull requests are welcome. Run the tests with `npm test`. README images are generated with `node scripts/make-assets.mjs`.

---

<div align="center">

MIT License · Built and maintained by **[BacklinkAjans](https://backlinkajans.com/en)**<br>
<sub>We use the same checks to monitor thousands of published links for our customers.</sub>

</div>
