# backlink-monitor

**Know the day a backlink disappears.** `backlink-monitor` checks the pages that link to you and tells you if the link is still there, whether it is dofollow or nofollow, and whether Google can index the page. It runs **free on GitHub Actions** and opens an issue (which GitHub emails you) when something changes.

[Türkçe README](README.tr.md)

- Zero dependencies, one small Node.js tool (Node 18+)
- Detects `nofollow`, `sponsored`, `ugc` and page-level `<meta name="robots" content="nofollow">` / `X-Robots-Tag`
- Flags `noindex` pages, canonicals that point elsewhere, removed pages, soft 404s and pages that redirect to the home page
- Shows the anchor text and where the link sits (article body, footer, sidebar, menu)
- **No false alarms from bot protection:** Cloudflare challenge pages and 403/429 answers are reported as *unreadable*, never as *link lost*
- Keeps a history and only alerts on **changes** (lost, recovered, dofollow → nofollow, noindex added, anchor changed)

## Track your links daily (no server, no coding)

1. Click **Use this template → Create a new repository** at the top of this page. Make it private if you like.
2. Open `links.csv` in your new repository, click the pencil icon and replace the demo rows with your own links:

   ```csv
   page,target,expect,note
   https://news-site.com/article-about-you,yoursite.com,dofollow,Guest post March
   https://blog.example/review,https://yoursite.com/product/,any,Review
   ```

   - `page` – the page that links to you
   - `target` – your domain (`yoursite.com`, any page of it counts) or an exact URL
   - `expect` – `dofollow` (default: a nofollow link is a warning) or `any`
   - `note` – optional, for yourself
3. Commit. The check runs right away and then every day. Open **Actions** to watch it.
4. Your report is at `data/report.md` in the repository. When something changes you get a new issue labelled `backlink-alert`, and GitHub emails you.

Want Turkish reports? **Settings → Secrets and variables → Actions → Variables → New variable**: `BACKLINK_MONITOR_LANG` = `tr`.

## Command line

Check one page:

```bash
npx github:backlinkajans/backlink-monitor check https://news-site.com/article yoursite.com
```

```
● Healthy  https://news-site.com/article
   → yoursite.com  [dofollow]  "your anchor text"
```

Check a whole list and keep history:

```bash
npx github:backlinkajans/backlink-monitor run links.csv --html report.html
```

| Option | |
|---|---|
| `--target <domain>` | Default target when the file has no `target` column |
| `--history <file>` | History file (default `.backlink-monitor/history.json`) |
| `--html` / `--markdown` / `--json <file>` | Write reports |
| `--alerts <file>` | Write a Markdown alert only when something changed |
| `--lang tr\|en` | Report language |
| `--concurrency <n>` | Parallel requests (default 4, never two at once to the same site) |
| `--fail-on lost\|problem` | Exit with code 1, handy in CI |

Input can be CSV (comma, semicolon or tab), JSON (`[{ "page": "...", "target": "..." }]`) or a plain list of URLs with `--target`.

## What the statuses mean

| Status | Meaning |
|---|---|
| 🟢 Healthy | The link is there and is what you expect |
| 🟡 Warning | The link is there but worth less: nofollow/sponsored/ugc, noindex page, canonical to another page, or links to a different URL than expected |
| 🔴 Broken | The page was removed (404/410, soft 404, redirect to home) or the link is gone |
| ⚪ Unreadable | Bot protection or a timeout. It is retried next time and never counted as a lost link |

## Use it as a library

```js
import { checkLink } from 'backlink-monitor';

const r = await checkLink({ page: 'https://news-site.com/article', target: 'yoursite.com' });
console.log(r.health, r.linkStatus, r.link?.anchor);
```

## Limits

- Pages are read like a browser would read the raw HTML; links added later by JavaScript are not seen.
- Some sites block every automated request. They stay *unreadable*; check them by hand.
- It does not check whether Google has indexed the page (that needs a search API key).

## Contributing

Issues and pull requests are welcome. Run the tests with `npm test`.

## License

MIT. Built and maintained by [BacklinkAjans](https://backlinkajans.com/en), where we use the same logic to monitor thousands of published links for our customers.
