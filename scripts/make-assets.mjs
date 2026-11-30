// Generates the README images in assets/. Run: node scripts/make-assets.mjs
import { writeFileSync, mkdirSync } from 'node:fs';

mkdirSync(new URL('../assets/', import.meta.url), { recursive: true });
const out = (name, svg) => writeFileSync(new URL(`../assets/${name}`, import.meta.url), svg.trim() + '\n');

const SANS = "'Segoe UI', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";
const C = {
  bg: '#0c0a09', bg2: '#1c1917', line: '#292524', ink: '#fafaf9', muted: '#a8a29e', dim: '#78716c',
  ok: '#34d399', okbg: '#064e3b', warn: '#fb923c', warnbg: '#431407', fail: '#f87171', failbg: '#450a0a',
  unk: '#94a3b8', unkbg: '#1e293b', mascot: '#eec51c', accent: '#10b981',
};

const T = {
  en: {
    tagline: 'Know the day a backlink disappears.',
    head: ['Know the day a', 'backlink disappears.'],
    sub: ['Checks every page that links to you: is the link still there,', 'dofollow or nofollow, can Google index the page?'],
    chips: ['dofollow / nofollow', 'noindex', 'canonical', 'soft 404', 'daily on GitHub Actions'],
    rows: [['ok', 'Healthy', 'news-site.com/review', 'dofollow'], ['warn', 'Warning', 'blog.example/top-tools', 'nofollow'], ['fail', 'LINK LOST', 'magazine.example/guide', 'removed']],
    by: 'Open source · by BacklinkAjans',
    steps: [
      ['1', 'Add your links', 'links.csv', 'page, target'],
      ['2', 'GitHub checks daily', 'GitHub Actions', 'free, no server'],
      ['3', 'Get notified', 'Issue + e-mail', 'only when it changes'],
    ],
    flowTitle: 'How tracking works',
    term: {
      cmd: 'npx github:ptcNN/backlink-monitor run links.csv',
      checking: 'Checking: 4',
      lines: [
        ['ok', 'Healthy', 'https://news-site.com/review', 'yoursite.com  [dofollow]  "best running shoes"'],
        ['warn', 'Warning', 'https://blog.example/top-tools', 'yoursite.com  [sponsored]  "YourSite"', 'Link is not followed: sponsored'],
        ['fail', 'Broken', 'https://magazine.example/guide', 'yoursite.com  [no link]', 'Link not found on the page'],
        ['unk', 'Unreadable', 'https://protected.example/post', 'yoursite.com', 'Bot protection (Cloudflare etc.) — will retry'],
      ],
      done: 'Done — Total: 4 · Healthy 1 · Warning 1 · Broken 1 · Unreadable 1',
      change: 'LINK LOST: magazine.example/guide → yoursite.com',
    },
  },
  tr: {
    tagline: 'Backlink’in kaybolduğu gün haberin olsun.',
    head: ['Backlink’in kaybolduğu', 'gün haberin olsun.'],
    sub: ['Sana link veren her sayfayı kontrol eder: link yerinde mi,', 'dofollow mu nofollow mu, sayfa Google’a açık mı?'],
    chips: ['dofollow / nofollow', 'noindex', 'canonical', 'yumuşak 404', 'her gün GitHub Actions'],
    rows: [['ok', 'Sağlam', 'haber-sitesi.com/inceleme', 'dofollow'], ['warn', 'Dikkat', 'blog.ornek/en-iyi-araclar', 'nofollow'], ['fail', 'LİNK KAYBI', 'dergi.ornek/rehber', 'silindi']],
    by: 'Açık kaynak · BacklinkAjans',
    steps: [
      ['1', 'Linklerini ekle', 'links.csv', 'sayfa, hedef'],
      ['2', 'GitHub her gün bakar', 'GitHub Actions', 'ücretsiz, sunucusuz'],
      ['3', 'Haberin olsun', 'Issue + e-posta', 'yalnız değişince'],
    ],
    flowTitle: 'Takip nasıl çalışır',
    term: {
      cmd: 'npx github:ptcNN/backlink-monitor run links.csv --lang tr',
      checking: 'Kontrol ediliyor: 4',
      lines: [
        ['ok', 'Sağlam', 'https://haber-sitesi.com/inceleme', 'siteniz.com  [dofollow]  "en iyi koşu ayakkabısı"'],
        ['warn', 'Dikkat', 'https://blog.ornek/en-iyi-araclar', 'siteniz.com  [sponsored]  "SiteAdı"', 'Link takipsiz: sponsored'],
        ['fail', 'Sorunlu', 'https://dergi.ornek/rehber', 'siteniz.com  [link yok]', 'Link sayfada bulunamadı'],
        ['unk', 'Okunamadı', 'https://korumali.ornek/yazi', 'siteniz.com', 'Bot koruması (Cloudflare vb.) — tekrar denenecek'],
      ],
      done: 'Bitti — Toplam: 4 · Sağlam 1 · Dikkat 1 · Sorunlu 1 · Okunamadı 1',
      change: 'LİNK KAYBI: dergi.ornek/rehber → siteniz.com',
    },
  },
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const color = k => ({ ok: C.ok, warn: C.warn, fail: C.fail, unk: C.unk })[k];
const bgc = k => ({ ok: C.okbg, warn: C.warnbg, fail: C.failbg, unk: C.unkbg })[k];

// The "Çapa" mascot (anchor) — a friendly arch with a smile, holding a chain link.
function mascot(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M0 210 V95 A85 85 0 0 1 170 95 V210 Z" fill="${C.mascot}"/>
    <path d="M52 88 q12 -14 24 0 M100 88 q12 -14 24 0" stroke="#111" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path d="M60 118 h56 q-4 30 -28 30 q-24 0 -28 -30 z" fill="#111"/>
    <g transform="translate(150 150) rotate(-35)" fill="none" stroke="${C.ink}" stroke-width="9" stroke-linecap="round">
      <rect x="-12" y="-16" width="44" height="32" rx="16"/>
      <rect x="20" y="-16" width="44" height="32" rx="16" stroke="${C.ok}"/>
    </g>
  </g>`;
}

function banner(lang) {
  const t = T[lang];
  let cx = 64;
  const chips = t.chips.map(c => {
    const w = Math.round(c.length * 8.6 + 28);
    const g = `<g transform="translate(${cx} 302)"><rect width="${w}" height="34" rx="17" fill="${C.bg2}" stroke="${C.line}"/><text x="${w / 2}" y="22.5" text-anchor="middle" font-size="15" fill="${C.muted}" font-family="${MONO}">${esc(c)}</text></g>`;
    cx += w + 10;
    return g;
  }).join('');
  const rows = t.rows.map(([k, label, url, rel], i) => {
    const y = 108 + i * 64;
    return `<g transform="translate(838 ${y})">
      <rect width="378" height="52" rx="12" fill="${C.bg2}" stroke="${C.line}"/>
      <circle cx="24" cy="26" r="6" fill="${color(k)}"/>
      <text x="42" y="21" font-size="13" font-weight="700" fill="${color(k)}" font-family="${SANS}" letter-spacing=".04em">${esc(label.toUpperCase())}</text>
      <text x="42" y="40" font-size="14" fill="${C.ink}" font-family="${MONO}">${esc(url)}</text>
      <rect x="${378 - 16 - (rel.length * 8 + 16)}" y="15" width="${rel.length * 8 + 16}" height="22" rx="11" fill="${bgc(k)}"/>
      <text x="${378 - 16 - (rel.length * 8 + 16) / 2}" y="30.5" text-anchor="middle" font-size="12.5" fill="${color(k)}" font-family="${MONO}">${esc(rel)}</text>
    </g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="420" viewBox="0 0 1280 420" role="img" aria-label="backlink-monitor — ${esc(t.tagline)}">
  <defs>
    <radialGradient id="glow" cx="78%" cy="30%" r="60%"><stop offset="0" stop-color="${C.accent}" stop-opacity=".18"/><stop offset="1" stop-color="${C.accent}" stop-opacity="0"/></radialGradient>
    <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#ffffff" opacity=".06"/></pattern>
  </defs>
  <rect width="1280" height="420" rx="24" fill="${C.bg}"/>
  <rect width="1280" height="420" rx="24" fill="url(#dots)"/>
  <rect width="1280" height="420" rx="24" fill="url(#glow)"/>
  <g font-family="${SANS}">
    <text x="64" y="84" font-size="16" fill="${C.ok}" font-family="${MONO}">$ backlink-monitor</text>
    <text x="61" y="146" font-size="52" font-weight="800" fill="${C.ink}" letter-spacing="-1.5">${esc(t.head[0])}</text>
    <text x="61" y="204" font-size="52" font-weight="800" fill="${C.ok}" letter-spacing="-1.5">${esc(t.head[1])}</text>
    <text x="64" y="246" font-size="19" fill="${C.muted}">${esc(t.sub[0])}</text>
    <text x="64" y="272" font-size="19" fill="${C.muted}">${esc(t.sub[1])}</text>
    ${chips}
    <text x="64" y="384" font-size="14" fill="${C.dim}">${esc(t.by)}</text>
  </g>
  ${rows}
  ${mascot(1092, 312, 0.52)}
</svg>`;
}

function flow(lang) {
  const t = T[lang];
  const boxes = t.steps.map(([n, title, tech, note], i) => {
    const x = 32 + i * 412;
    return `<g transform="translate(${x} 70)">
      <rect width="360" height="150" rx="18" fill="${C.bg2}" stroke="${C.line}"/>
      <circle cx="40" cy="42" r="18" fill="${i === 2 ? C.ok : C.ink}"/>
      <text x="40" y="49" text-anchor="middle" font-size="18" font-weight="800" fill="${C.bg}">${n}</text>
      <text x="72" y="49" font-size="22" font-weight="700" fill="${C.ink}">${esc(title)}</text>
      <rect x="24" y="78" width="${tech.length * 9.2 + 24}" height="30" rx="8" fill="${C.bg}" stroke="${C.line}"/>
      <text x="36" y="98.5" font-size="15" fill="${C.ok}" font-family="${MONO}">${esc(tech)}</text>
      <text x="24" y="134" font-size="16" fill="${C.muted}">${esc(note)}</text>
    </g>`;
  }).join('');
  const arrows = [0, 1].map(i => {
    const x = 32 + 360 + i * 412 + 8;
    return `<path d="M${x} 145 h34" stroke="${C.dim}" stroke-width="3" stroke-linecap="round"/><path d="M${x + 28} 137 l10 8 -10 8" stroke="${C.dim}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="250" viewBox="0 0 1280 250" role="img" aria-label="${esc(t.flowTitle)}">
  <rect width="1280" height="250" rx="24" fill="${C.bg}"/>
  <g font-family="${SANS}">
    <text x="32" y="44" font-size="15" font-weight="700" fill="${C.dim}" letter-spacing=".12em">${esc(t.flowTitle.toUpperCase())}</text>
    ${boxes}
    ${arrows}
  </g>
</svg>`;
}

function terminal(lang) {
  const t = T[lang].term;
  let y = 104;
  const parts = [];
  parts.push(`<text x="32" y="${y}" fill="${C.ok}">$</text><text x="52" y="${y}" fill="${C.ink}">${esc(t.cmd)}</text>`);
  y += 34;
  parts.push(`<text x="32" y="${y}" fill="${C.muted}">${esc(t.checking)}</text>`);
  t.lines.forEach(([k, label, url, detail, note], i) => {
    y += 34;
    parts.push(`<text x="32" y="${y}"><tspan fill="${C.dim}">[${i + 1}/4] </tspan><tspan fill="${color(k)}">● ${esc(label)}</tspan><tspan fill="${C.ink}">  ${esc(url)}</tspan></text>`);
    y += 24;
    parts.push(`<text x="72" y="${y}" fill="${C.muted}">→ ${esc(detail)}</text>`);
    if (note) { y += 24; parts.push(`<text x="86" y="${y}" fill="${C.dim}">· ${esc(note)}</text>`); }
  });
  y += 40;
  parts.push(`<text x="32" y="${y}" fill="${C.ink}">${esc(t.done)}</text>`);
  y += 28;
  parts.push(`<text x="32" y="${y}" fill="${C.fail}">  - ${esc(t.change)}</text>`);
  const h = y + 36;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="${h}" viewBox="0 0 1000 ${h}" role="img" aria-label="backlink-monitor terminal output">
  <rect width="1000" height="${h}" rx="16" fill="${C.bg}"/>
  <rect width="1000" height="48" rx="16" fill="${C.bg2}"/><rect y="32" width="1000" height="16" fill="${C.bg2}"/>
  <circle cx="28" cy="24" r="7" fill="#f87171"/><circle cx="52" cy="24" r="7" fill="#fbbf24"/><circle cx="76" cy="24" r="7" fill="#34d399"/>
  <text x="500" y="29" text-anchor="middle" font-size="13" fill="${C.dim}" font-family="${SANS}">terminal</text>
  <g font-family="${MONO}" font-size="15.5">
    ${parts.join('\n    ')}
  </g>
</svg>`;
}

for (const lang of ['en', 'tr']) {
  const sfx = lang === 'en' ? '' : '-tr';
  out(`banner${sfx}.svg`, banner(lang));
  out(`how-it-works${sfx}.svg`, flow(lang));
  out(`terminal${sfx}.svg`, terminal(lang));
}
console.log('assets written');
