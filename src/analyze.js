// Pure HTML analysis: no network access here, so everything is unit-testable.

const ENTITIES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };

export function decodeEntities(text) {
  return String(text).replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, v) => {
    if (v[0] === '#') {
      const n = v[1]?.toLowerCase() === 'x' ? parseInt(v.slice(2), 16) : parseInt(v.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[v.toLowerCase()] ?? m;
  });
}

function attr(tag, name) {
  const re = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = tag.match(re);
  if (!m) return null;
  return decodeEntities(m[1] ?? m[2] ?? m[3] ?? '');
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

/** host + path, ignoring protocol, www, trailing slash, query and hash. */
export function normalizeUrl(url) {
  try {
    const u = new URL(url);
    let path = u.pathname;
    try { path = decodeURI(path); } catch { /* keep raw */ }
    return u.hostname.replace(/^www\./, '').toLowerCase() + path.replace(/\/+$/, '').toLowerCase();
  } catch {
    return String(url).toLowerCase().trim().replace(/\/+$/, '');
  }
}

/**
 * Parses what the user wants to find on the page.
 *  "example.com"               -> any link to example.com or its subdomains
 *  "https://example.com/page"  -> that exact page (protocol, www, slash ignored)
 */
export function parseTarget(target) {
  const raw = String(target).trim();
  const hasPath = /^https?:\/\//i.test(raw) && (() => {
    try { const u = new URL(raw); return u.pathname.replace(/\/+$/, '') !== ''; } catch { return false; }
  })();
  const host = hostOf(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  if (!host) throw new Error(`Invalid target: ${target}`);
  return { raw, host, exact: hasPath ? normalizeUrl(raw) : null };
}

function hostMatches(host, targetHost) {
  return host === targetHost || host.endsWith('.' + targetHost);
}

/** Removes markup that can never contain an editorial link (scripts, styles, comments, templates). */
function stripNonContent(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1\s*>/gi, ' ');
}

/** Which page region a position falls into: the innermost open footer/header/nav/aside, else "content". */
function regionAt(html, index) {
  const before = html.slice(0, index);
  const re = /<(\/?)(footer|header|nav|aside)\b[^>]*>/gi;
  const stack = [];
  let m;
  while ((m = re.exec(before)) !== null) {
    const name = m[2].toLowerCase();
    if (m[1]) {
      const i = stack.lastIndexOf(name);
      if (i !== -1) stack.splice(i, 1);
    } else {
      stack.push(name);
    }
  }
  return stack.length ? stack[stack.length - 1] : 'content';
}

export function extractLinks(html, baseUrl) {
  const clean = stripNonContent(html);
  const links = [];
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;
  let m;
  while ((m = re.exec(clean)) !== null && links.length < 5000) {
    const tag = `<a${m[1]}>`;
    const rawHref = attr(tag, 'href');
    if (!rawHref) continue;
    let href;
    try { href = new URL(rawHref.trim(), baseUrl).href; } catch { continue; }
    if (!/^https?:/i.test(href)) continue;
    const relTokens = (attr(tag, 'rel') || '').toLowerCase().split(/\s+/).filter(Boolean);
    const inner = m[2];
    let anchor = decodeEntities(inner.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (!anchor) {
      const img = inner.match(/<img\b[^>]*>/i);
      const alt = img ? attr(img[0], 'alt') : null;
      anchor = alt ? `[img] ${alt.trim()}` : (img ? '[img]' : '');
    }
    links.push({
      href,
      anchor: anchor.slice(0, 300),
      rel: relTokens,
      region: regionAt(clean, m.index),
    });
  }
  return links;
}

/** Robots directives from <meta name="robots|googlebot"> and the X-Robots-Tag header. */
export function robotsDirectives(html, xRobotsTag = '') {
  const tokens = new Set();
  const head = html.slice(0, 200_000);
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const name = (attr(m[0], 'name') || '').toLowerCase();
    if (name !== 'robots' && name !== 'googlebot') continue;
    for (const t of (attr(m[0], 'content') || '').toLowerCase().split(/[\s,]+/)) if (t) tokens.add(t);
  }
  for (const part of String(xRobotsTag || '').toLowerCase().split(',')) {
    // "googlebot: noindex" or plain "noindex"
    const t = part.includes(':') ? part.split(':').pop() : part;
    for (const x of t.split(/\s+/)) if (x) tokens.add(x.trim());
  }
  return {
    noindex: tokens.has('noindex') || tokens.has('none'),
    nofollow: tokens.has('nofollow') || tokens.has('none'),
  };
}

export function canonicalOf(html, baseUrl) {
  for (const m of html.slice(0, 200_000).matchAll(/<link\b[^>]*>/gi)) {
    const rel = (attr(m[0], 'rel') || '').toLowerCase().split(/\s+/);
    if (!rel.includes('canonical')) continue;
    const href = attr(m[0], 'href');
    if (!href) continue;
    try { return new URL(href.trim(), baseUrl).href; } catch { return null; }
  }
  return null;
}

/**
 * 'same' | 'moved' | 'different' | null
 * moved: same host and same last path segment (publisher changed the category / date folder).
 */
export function canonicalStatus(canonical, pageUrl) {
  if (!canonical) return null;
  const a = normalizeUrl(canonical);
  const b = normalizeUrl(pageUrl);
  if (a === b) return 'same';
  // Some publishers truncate long slugs in the canonical.
  if (a.length >= 20 && (b.startsWith(a) || a.startsWith(b))) return 'same';
  if (hostOf(canonical) === hostOf(pageUrl)) {
    const last = s => s.split('/').filter(Boolean).pop() || '';
    if (last(a) && last(a) === last(b)) return 'moved';
  }
  return 'different';
}

export function titleOf(html) {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? decodeEntities(m[1]).replace(/\s+/g, ' ').trim() : '';
}

/** Bot-protection / WAF interstitials. Their HTML is never the real article. */
export function isBlockPage(html) {
  const title = titleOf(html).toLowerCase();
  if (/just a moment|attention required|access denied|are you a robot|ddos-guard|security check|bir dakika|erişim engellendi/.test(title)) return true;
  if (/^(blocked|forbidden)\b/.test(title)) return true;
  if (html.length < 80_000 && /cf-error-details|cf_chl_|challenge-platform|ddos-guard|sucuri-firewall|_incapsula_resource/i.test(html)) return true;
  return false;
}

/** Pages that answer 200 but say "not found" in the title. Deliberately narrow. */
export function isSoft404(html) {
  const t = titleOf(html).toLowerCase();
  if (!t) return false;
  if (/^(error\s*|hata\s*)?(404|410)\b/.test(t)) return true;
  if (/[|\-–—:]\s*(error\s*|hata\s*)?(404|410)\b/.test(t)) return true;
  if (/(page not found|sayfa bulunamad|not found\s*[|\-–—]|^not found$)/.test(t)) return true;
  return false;
}

/**
 * Finds the target link(s) on a page and classifies them.
 * Returns { found, matches[], best, status } where status is one of:
 *   dofollow | nofollow | sponsored | ugc | meta-nofollow | missing | wrong-url
 */
export function findTarget(links, target, robots) {
  const t = typeof target === 'string' ? parseTarget(target) : target;
  const domainMatches = links.filter(l => {
    const h = hostOf(l.href);
    return h && hostMatches(h, t.host);
  });
  const matches = t.exact ? domainMatches.filter(l => normalizeUrl(l.href) === t.exact) : domainMatches;

  const classify = l => {
    if (l.rel.includes('sponsored')) return 'sponsored';
    if (l.rel.includes('ugc')) return 'ugc';
    if (l.rel.includes('nofollow')) return 'nofollow';
    if (robots?.nofollow) return 'meta-nofollow';
    return 'dofollow';
  };
  const rank = { dofollow: 0, 'meta-nofollow': 1, sponsored: 2, ugc: 3, nofollow: 4 };
  const scored = matches.map(l => ({ ...l, follow: classify(l) }))
    .sort((a, b) => rank[a.follow] - rank[b.follow] || (a.region === 'content' ? -1 : 1));

  if (scored.length) return { found: true, matches: scored, best: scored[0], status: scored[0].follow };
  if (t.exact && domainMatches.length) {
    return {
      found: false,
      matches: domainMatches.map(l => ({ ...l, follow: classify(l) })),
      best: null,
      status: 'wrong-url',
    };
  }
  return { found: false, matches: [], best: null, status: 'missing' };
}
