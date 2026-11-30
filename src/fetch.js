// Network layer: fetches a page the way a normal browser would and decodes it correctly.

const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const BOT_UA = 'backlink-monitor/0.1 (+https://github.com/backlinkajans/backlink-monitor)';
const MAX_BYTES = 6 * 1024 * 1024;

async function readBody(res) {
  const reader = res.body?.getReader();
  if (!reader) return new Uint8Array(await res.arrayBuffer());
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
    if (total > MAX_BYTES) { await reader.cancel().catch(() => {}); break; }
  }
  const out = new Uint8Array(Math.min(total, MAX_BYTES));
  let off = 0;
  for (const c of chunks) {
    const part = c.subarray(0, Math.min(c.length, out.length - off));
    out.set(part, off);
    off += part.length;
    if (off >= out.length) break;
  }
  return out;
}

/** Decodes using the Content-Type charset, then <meta charset>, then UTF-8 (handles windows-1254 etc.). */
function decode(bytes, contentType) {
  let cs = (contentType || '').match(/charset=["']?([\w-]+)/i)?.[1];
  if (!cs) {
    const head = new TextDecoder('latin1').decode(bytes.slice(0, 4096));
    cs = head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  }
  try {
    return new TextDecoder((cs || 'utf-8').toLowerCase()).decode(bytes);
  } catch {
    return new TextDecoder('utf-8').decode(bytes);
  }
}

/**
 * @returns {Promise<{ state: 'live'|'gone'|'blocked'|'error', httpStatus: number|null, finalUrl: string,
 *   html: string, xRobotsTag: string, error?: string }>}
 *  live    2xx
 *  gone    404 / 410 (the page was removed)
 *  blocked 401/403/429/5xx — bot protection or a temporary problem; never treated as a lost link
 *  error   network error, timeout, DNS
 */
export async function fetchPage(url, options = {}) {
  const first = await fetchOnce(url, options);
  if (first.state !== 'blocked' || options.userAgent) return first;
  // Some sites (Wikipedia, npm...) reject browser-like agents from scripts but allow
  // a tool that identifies itself honestly. Try once more that way.
  await new Promise(r => setTimeout(r, first.httpStatus === 429 ? 3000 : 1000));
  const second = await fetchOnce(url, { ...options, userAgent: BOT_UA });
  return second.state === 'live' || second.state === 'gone' ? second : first;
}

async function fetchOnce(url, { timeoutMs = 15000, userAgent = DEFAULT_UA, fetchImpl = fetch } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': userAgent,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7',
      },
    });
    const base = {
      httpStatus: res.status,
      finalUrl: res.url || url,
      xRobotsTag: res.headers.get('x-robots-tag') || '',
    };
    if (res.status >= 200 && res.status < 300) {
      const html = decode(await readBody(res), res.headers.get('content-type'));
      return { state: 'live', html, ...base };
    }
    await res.body?.cancel().catch(() => {});
    if (res.status === 404 || res.status === 410) return { state: 'gone', html: '', ...base };
    return { state: 'blocked', html: '', ...base };
  } catch (e) {
    const msg = e?.name === 'AbortError' ? `timeout after ${timeoutMs} ms` : (e?.cause?.code || e?.message || String(e));
    return { state: 'error', httpStatus: null, finalUrl: url, html: '', xRobotsTag: '', error: msg };
  } finally {
    clearTimeout(timer);
  }
}
