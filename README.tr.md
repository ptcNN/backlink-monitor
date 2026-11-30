<div align="center">

<img src="assets/banner-tr.svg" alt="backlink-monitor — Backlink'in kaybolduğu gün haberin olsun" width="100%">

<br>

[![Tests](https://github.com/ptcNN/backlink-monitor/actions/workflows/test.yml/badge.svg)](https://github.com/ptcNN/backlink-monitor/actions/workflows/test.yml)
[![Lisans: MIT](https://img.shields.io/badge/lisans-MIT-10b981.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-%E2%89%A520-1c1917.svg)
![Bağımlılık](https://img.shields.io/badge/ba%C4%9F%C4%B1ml%C4%B1l%C4%B1k-0-10b981.svg)
![GitHub Actions](https://img.shields.io/badge/%C3%A7al%C4%B1%C5%9F%C4%B1r-GitHub%20Actions-1c1917.svg?logo=githubactions&logoColor=white)

**[Arayüz](#️-bilgisayarında-arayüzle-kullan)** · **[Hızlı başlangıç](#-3-dakikada-takibe-başla)** · **[GitHub Action](#-kendi-repona-ekle-github-action)** · **[Komut satırı](#-komut-satırı)** · **[Durumlar](#-durumların-anlamı)** · **[English](README.md)**

</div>

---

Tanıtım yazısı aldın, linkin yayına girdi ve işine döndün. Altı ay sonra yazı silinmiş, link `nofollow` yapılmış ya da sayfa sessizce `noindex` olmuş olabilir. Kimse sana haber vermez.

**backlink-monitor** sana link veren her sayfayı her gün kontrol eder. Bir şey değiştiği anda issue açar, GitHub da sana e-posta gönderir. Sunucu yok, abonelik yok, kod yok.

<img src="assets/how-it-works-tr.svg" alt="Nasıl çalışır: linkleri links.csv'ye ekle, GitHub Actions her gün kontrol eder, değişiklik olunca issue ve e-posta gelir" width="100%">

## ✨ Neleri yakalar

| | |
|---|---|
| 🔗 **Link silinmiş** | Sayfa ayakta ama linkin artık orada değil |
| 🗑️ **Sayfa kaldırılmış** | 404 / 410, yumuşak 404 (200 dönüp "bulunamadı" diyen sayfa) ya da ana sayfaya yönlenen yazı |
| 🚫 **Link takipsiz** | `nofollow`, `sponsored`, `ugc` ya da sayfa geneli `<meta name="robots" content="nofollow">` / `X-Robots-Tag` |
| 👻 **Sayfa Google'dan gizli** | `noindex` ya da başka sayfayı gösteren canonical |
| 🎯 **Yanlış hedef** | Link, para verdiğin URL yerine başka bir sayfaya gidiyor |
| 📍 **Zayıf konum** | Link yazının içinde değil, footer'da, kenar çubuğunda ya da menüde |
| ✏️ **Anchor değişmiş** | Anchor metnin düzenlenmiş |

**Yanlış alarm yok.** Cloudflare doğrulama sayfaları, 403 ve 429 yanıtları *okunamadı* sayılır ve tekrar denenir; asla link kaybı sayılmaz. Uyarı yalnızca bir şey **değiştiğinde** gelir. Sorun düzelince de "düzeldi" bildirimi alırsın.

## 🖥️ Bilgisayarında arayüzle kullan

Tek komut, tarayıcında yerel bir panel açar. Link ekle, tek tıkla kontrol et, geçmişi gör. Her şey bilgisayarında, bir `links.csv` dosyasında durur. Yalnızca [Node.js](https://nodejs.org) 20 ya da üstü gerekir.

```bash
npx github:ptcNN/backlink-monitor ui
```

<img src="assets/ui-tr.png" alt="Sağlam, dikkat, sorunlu ve okunamayan linklerin göründüğü backlink-monitor yerel arayüzü" width="100%">

> [!NOTE]
> **Windows PowerShell** *"running scripts is disabled"* hatası mı veriyor? `npx` yerine `npx.cmd` yaz:
> `npx.cmd github:ptcNN/backlink-monitor ui --lang tr`

Hangi klasörde çalıştırırsan oradaki `links.csv` dosyasını kullanır (yoksa oluşturur). Aynı dosya komut satırıyla ve aşağıdaki günlük GitHub kontrolüyle de çalışır. Bilgisayarında başlayıp sonra otomatik takibe geçebilirsin.

## 🚀 3 dakikada takibe başla

Henüz bir repon yok mu? Şablondan başla:

1. **[Use this template](https://github.com/ptcNN/backlink-monitor/generate)** → **Create a new repository** düğmesine bas. Depoyu gizli (private) yapabilirsin.
2. Yeni deponda `links.csv` dosyasını aç, ✏️ simgesine tıkla ve kendi linklerini yaz:

   ```csv
   sayfa,hedef,beklenen,not
   https://haber-sitesi.com/sizinle-ilgili-yazi,siteniz.com,dofollow,Mart tanıtım yazısı
   https://blog.ornek/inceleme,https://siteniz.com/urun/,any,İnceleme
   ```

   | Sütun | |
   |---|---|
   | `sayfa` (`page`) | Sana link veren sayfa |
   | `hedef` (`target`) | Alan adın (`siteniz.com` yazarsan sitenin her sayfası sayılır) ya da tam bir URL |
   | `beklenen` (`expect`) | `dofollow` (varsayılan; nofollow link uyarı sayılır) ya da `any` |
   | `not` (`note`) | İsteğe bağlı, kendi notun |

   Ayraç olarak virgül de noktalı virgül de kullanabilirsin. Excel'den kaydettiğin CSV doğrudan çalışır.

3. **Commit changes** düğmesine bas. İlk kontrol hemen başlar, sonra her gün tekrarlanır. İzlemek için **Actions** sekmesini aç.

Raporun `data/report.md` dosyasında durur. Bir şey değişince `backlink-alert` etiketli bir issue açılır:

<img src="assets/report-tr.png" alt="Sağlam, dikkat, sorunlu ve okunamayan linklerin yer aldığı örnek backlink raporu" width="100%">

> [!TIP]
> Raporlar Türkçe olsun: **Settings → Secrets and variables → Actions → Variables** bölümünde `BACKLINK_MONITOR_LANG` = `tr` değişkenini ekle.

## ⚡ Kendi repona ekle (GitHub Action)

Siten için zaten bir repon var mı? İçine `links.csv` ekle ve `.github/workflows/backlinks.yml` dosyasını oluştur:

```yaml
name: Backlinks
on:
  schedule:
    - cron: '17 6 * * *'   # her gün
  workflow_dispatch:

permissions:
  contents: write   # geçmişi ve raporu kaydet
  issues: write     # değişiklik olunca issue aç

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: ptcNN/backlink-monitor@v1
        with:
          links: links.csv
          lang: tr
```

<details>
<summary><b>Girdiler ve çıktılar</b></summary>

| Girdi | Varsayılan | |
|---|---|---|
| `links` | `links.csv` | Linklerin bulunduğu CSV ya da JSON dosyası |
| `target` | | Dosyada hedef sütunu yoksa kullanılacak alan adı |
| `lang` | `en` | Rapor dili: `en` ya da `tr` |
| `data-dir` | `data` | `history.json`, `report.md` ve `report.html` klasörü |
| `create-issue` | `true` | Değişiklik olunca issue aç |
| `issue-label` | `backlink-alert` | Uyarı issue'larının etiketi |
| `commit` | `true` | Geçmişi ve raporu repoya kaydet |
| `fail-on` | `never` | `lost` (yeni sorun) ya da `problem` (herhangi bir kırık link) olunca işi başarısız say |
| `concurrency` | `4` | Paralel istek sayısı |

| Çıktı | |
|---|---|
| `total`, `ok`, `warn`, `fail`, `unknown` | Duruma göre sayılar |
| `changes`, `alerts` | Son çalışmadan bu yana değişiklik ve uyarı sayısı |
| `report` | Markdown raporun yolu |

Issue yerine Slack ya da Discord mesajı mı istiyorsun? `create-issue: false` yap ve sonraki adımda çıktıları kullan.

</details>

## 💻 Komut satırı

Kurulum gerekmez, yalnızca [Node.js](https://nodejs.org) 20 ya da üstü yeter.

<img src="assets/terminal-tr.svg" alt="backlink-monitor run komutunun terminal çıktısı" width="100%">

```bash
# tek sayfa
npx github:ptcNN/backlink-monitor check https://haber-sitesi.com/yazi siteniz.com --lang tr

# yerel arayüz
npx github:ptcNN/backlink-monitor ui links.csv --port 4545

# tüm liste, geçmiş ve HTML raporla
npx github:ptcNN/backlink-monitor run links.csv --html rapor.html --lang tr
```

<details>
<summary><b>Tüm seçenekler</b></summary>

| Seçenek | |
|---|---|
| `--target <alan-adı>` | Dosyada hedef sütunu yoksa kullanılacak hedef |
| `--history <dosya>` | Geçmiş dosyası (varsayılan `.backlink-monitor/history.json`) |
| `--html <dosya>` | HTML rapor yaz |
| `--markdown <dosya>` | Markdown rapor yaz |
| `--json <dosya>` | Ham sonuçları JSON olarak yaz |
| `--alerts <dosya>` | Yalnızca değişiklik varsa Markdown uyarı yaz |
| `--lang tr\|en` | Rapor dili |
| `--concurrency <n>` | Paralel istek (varsayılan 4; aynı siteye asla aynı anda iki istek gitmez) |
| `--timeout <ms>` | İstek başına zaman aşımı (varsayılan 15000) |
| `--fail-on lost\|problem` | 1 çıkış koduyla bitir (CI için) |

</details>

## 🚦 Durumların anlamı

| Durum | Anlamı |
|---|---|
| 🟢 **Sağlam** | Link yerinde ve beklediğin gibi |
| 🟡 **Dikkat** | Link var ama değeri düşük: nofollow / sponsored / ugc, noindex sayfa, başka sayfayı gösteren canonical ya da beklenenden farklı URL |
| 🔴 **Sorunlu** | Sayfa kaldırılmış (404/410, yumuşak 404, ana sayfaya yönlenme) ya da link silinmiş |
| ⚪ **Okunamadı** | Bot koruması ya da zaman aşımı. Sonraki kontrolde yeniden denenir, kayıp sayılmaz |

## ⚠️ Sınırlar

- Sayfanın ham HTML'i okunur; arama motorları da sayfayı ilk önce böyle okur. Sonradan JavaScript ile eklenen linkler görünmez.
- Bazı siteler tüm otomatik ziyaretçileri engeller. Bunlar *okunamadı* kalır, elle kontrol edilmeleri gerekir.
- Sayfanın Google'da gerçekten dizine alınıp alınmadığını kontrol etmez, çünkü bunun için arama API anahtarı gerekir.

## 🤝 Katkı

Issue ve pull request'ler açıktır. Testler için `npm test`, README görselleri için `node scripts/make-assets.mjs` komutunu çalıştır.

---

<div align="center">

MIT Lisansı · Geliştiren ve bakımını yapan: **[BacklinkAjans](https://backlinkajans.com)**<br>
<sub>Aynı kontrolleri müşterilerimizin binlerce yayınını takip etmek için kendi panelimizde kullanıyoruz.</sub>

</div>
