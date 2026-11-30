const tr = {
  health: { ok: 'Sağlam', warn: 'Dikkat', fail: 'Sorunlu', unknown: 'Okunamadı' },
  link: {
    dofollow: 'dofollow', nofollow: 'nofollow', sponsored: 'sponsored', ugc: 'ugc',
    'meta-nofollow': 'sayfa geneli nofollow', missing: 'link yok', 'wrong-url': 'farklı URL',
  },
  region: { content: 'içerik', footer: 'alt bilgi (footer)', header: 'üst bilgi (header)', nav: 'menü', aside: 'kenar çubuğu' },
  issue: {
    page_gone: i => i.reason === 'redirected-to-home' ? 'Sayfa ana sayfaya yönleniyor (yazı kaldırılmış)' : `Sayfa kaldırılmış (HTTP ${i.httpStatus})`,
    soft_404: () => 'Sayfa "bulunamadı" diyor (yumuşak 404)',
    link_missing: () => 'Link sayfada bulunamadı',
    wrong_url: i => `Link var ama başka bir sayfaya gidiyor: ${i.href}`,
    not_dofollow: i => `Link takipsiz: ${tr.link[i.kind] || i.kind}`,
    nofollow_info: i => `Link ${tr.link[i.kind] || i.kind}`,
    noindex: () => 'Sayfa noindex — Google dizine almaz',
    canonical_different: i => `Canonical başka bir sayfayı gösteriyor: ${i.canonical}`,
    canonical_moved: i => `Yazı taşınmış, yeni adres: ${i.canonical}`,
    redirected: i => `Yönlendirildi: ${i.to}`,
    outside_content: i => `Link içerikte değil, ${tr.region[i.region] || i.region} bölümünde`,
    blocked: i => i.reason === 'challenge-page' ? 'Bot koruması (Cloudflare vb.) — tekrar denenecek' : `Erişim engellendi (HTTP ${i.httpStatus}) — tekrar denenecek`,
    fetch_error: i => `Bağlantı hatası: ${i.error}`,
  },
  event: {
    lost: 'LİNK KAYBI', new_problem: 'İlk kontrolde sorun', recovered: 'Düzeldi', rel_changed: 'rel değişti',
    noindex_added: 'noindex eklendi', noindex_removed: 'noindex kaldırıldı', anchor_changed: 'Anchor değişti',
    unreadable: '5 kontroldür okunamıyor',
  },
  ui: {
    title: 'Backlink Takip Raporu', page: 'Yayın sayfası', target: 'Hedef', status: 'Durum', anchor: 'Anchor',
    rel: 'rel', notes: 'Notlar', summary: 'Özet', changes: 'Son kontrolden bu yana değişenler', noChanges: 'Değişiklik yok.',
    checked: 'kontrol edildi', generated: 'Oluşturulma', total: 'Toplam', poweredBy: 'Açık kaynak',
    allLinks: 'Tüm linkler', checking: 'Kontrol ediliyor', done: 'Bitti',
  },
};

const en = {
  health: { ok: 'Healthy', warn: 'Warning', fail: 'Broken', unknown: 'Unreadable' },
  link: {
    dofollow: 'dofollow', nofollow: 'nofollow', sponsored: 'sponsored', ugc: 'ugc',
    'meta-nofollow': 'page-level nofollow', missing: 'no link', 'wrong-url': 'different URL',
  },
  region: { content: 'content', footer: 'footer', header: 'header', nav: 'navigation', aside: 'sidebar' },
  issue: {
    page_gone: i => i.reason === 'redirected-to-home' ? 'Page redirects to the home page (article removed)' : `Page removed (HTTP ${i.httpStatus})`,
    soft_404: () => 'Page says "not found" (soft 404)',
    link_missing: () => 'Link not found on the page',
    wrong_url: i => `Link exists but points to another page: ${i.href}`,
    not_dofollow: i => `Link is not followed: ${en.link[i.kind] || i.kind}`,
    nofollow_info: i => `Link is ${en.link[i.kind] || i.kind}`,
    noindex: () => 'Page is noindex — Google will not index it',
    canonical_different: i => `Canonical points to another page: ${i.canonical}`,
    canonical_moved: i => `Article moved, new URL: ${i.canonical}`,
    redirected: i => `Redirected to: ${i.to}`,
    outside_content: i => `Link is not in the article body but in the ${en.region[i.region] || i.region}`,
    blocked: i => i.reason === 'challenge-page' ? 'Bot protection (Cloudflare etc.) — will retry' : `Access blocked (HTTP ${i.httpStatus}) — will retry`,
    fetch_error: i => `Connection error: ${i.error}`,
  },
  event: {
    lost: 'LINK LOST', new_problem: 'Problem (first check)', recovered: 'Recovered', rel_changed: 'rel changed',
    noindex_added: 'noindex added', noindex_removed: 'noindex removed', anchor_changed: 'Anchor changed',
    unreadable: 'Unreadable for 5 checks',
  },
  ui: {
    title: 'Backlink Monitor Report', page: 'Page', target: 'Target', status: 'Status', anchor: 'Anchor',
    rel: 'rel', notes: 'Notes', summary: 'Summary', changes: 'Changes since the last check', noChanges: 'No changes.',
    checked: 'checked', generated: 'Generated', total: 'Total', poweredBy: 'Open source',
    allLinks: 'All links', checking: 'Checking', done: 'Done',
  },
};

export function detectLang(explicit) {
  const l = (explicit || process.env.BACKLINK_MONITOR_LANG || process.env.LANG || Intl.DateTimeFormat().resolvedOptions().locale || '').toLowerCase();
  return l.startsWith('tr') ? 'tr' : 'en';
}

export function messages(lang) {
  return lang === 'tr' ? tr : en;
}

export function describeIssue(m, issue) {
  const f = m.issue[issue.code];
  return f ? f(issue) : issue.code;
}
