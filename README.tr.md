# backlink-monitor

**Backlink'in kaybolduğu gün haberin olsun.** `backlink-monitor` sana link veren sayfaları kontrol eder. Linkin hâlâ yerinde olup olmadığını, dofollow mu nofollow mu olduğunu ve sayfanın Google'da dizine alınabilir durumda olup olmadığını söyler. **GitHub Actions üzerinde ücretsiz çalışır.** Bir şey değiştiğinde issue açar, GitHub da sana e-posta gönderir.

[English README](README.md)

- Bağımlılık yok. Tek ve küçük bir Node.js aracı (Node 18+)
- `nofollow`, `sponsored`, `ugc` ve sayfa geneli `<meta name="robots" content="nofollow">` / `X-Robots-Tag` tespiti
- `noindex` sayfalar, başka sayfayı gösteren canonical, kaldırılmış sayfa, yumuşak 404 ve ana sayfaya yönlenen yazı uyarıları
- Anchor metni ve linkin konumu (yazı içi, footer, kenar çubuğu, menü)
- **Bot korumasından yanlış alarm çıkmaz:** Cloudflare doğrulama sayfası ve 403/429 yanıtları *okunamadı* sayılır, asla *link kayboldu* sayılmaz
- Geçmiş tutar ve yalnızca **değişiklikte** uyarır: kayıp, düzelme, dofollow → nofollow, noindex eklenmesi, anchor değişimi

## Linklerini her gün takip et (sunucu yok, kod yok)

1. Bu sayfanın üstündeki **Use this template → Create a new repository** düğmesine tıkla. İstersen depoyu gizli (private) yapabilirsin.
2. Yeni deponda `links.csv` dosyasını aç, kalem simgesine tıkla ve örnek satırları kendi linklerinle değiştir:

   ```csv
   page,target,expect,note
   https://haber-sitesi.com/sizinle-ilgili-yazi,siteniz.com,dofollow,Mart tanıtım yazısı
   https://blog.ornek/inceleme,https://siteniz.com/urun/,any,İnceleme
   ```

   - `page`: sana link veren sayfa
   - `target`: alan adın (`siteniz.com` yazarsan sitenin her sayfası sayılır) ya da tam bir URL
   - `expect`: `dofollow` (varsayılan; nofollow link uyarı sayılır) ya da `any`
   - `note`: isteğe bağlı, kendi notun

   Türkçe sütun adları da çalışır: `sayfa,hedef,beklenen,not`. Ayraç olarak noktalı virgül de kullanabilirsin.
3. Kaydet (Commit). Kontrol hemen çalışır, sonra her gün tekrarlanır. İzlemek için **Actions** sekmesini aç.
4. Raporun depodaki `data/report.md` dosyasında durur. Bir şey değiştiğinde `backlink-alert` etiketli yeni bir issue açılır ve GitHub sana e-posta atar.

Raporları Türkçe almak için: **Settings → Secrets and variables → Actions → Variables → New variable**, ad `BACKLINK_MONITOR_LANG`, değer `tr`.

## Komut satırı

Tek sayfa kontrolü:

```bash
npx github:backlinkajans/backlink-monitor check https://haber-sitesi.com/yazi siteniz.com --lang tr
```

```
● Sağlam  https://haber-sitesi.com/yazi
   → siteniz.com  [dofollow]  "anchor metniniz"
```

Liste kontrolü ve geçmiş:

```bash
npx github:backlinkajans/backlink-monitor run links.csv --html rapor.html --lang tr
```

| Seçenek | |
|---|---|
| `--target <alan-adı>` | Dosyada `target` sütunu yoksa kullanılacak hedef |
| `--history <dosya>` | Geçmiş dosyası (varsayılan `.backlink-monitor/history.json`) |
| `--html` / `--markdown` / `--json <dosya>` | Rapor yaz |
| `--alerts <dosya>` | Yalnızca değişiklik varsa Markdown uyarı yaz |
| `--lang tr\|en` | Rapor dili |
| `--concurrency <n>` | Paralel istek (varsayılan 4; aynı siteye asla aynı anda iki istek gitmez) |
| `--fail-on lost\|problem` | 1 çıkış koduyla bitir (CI için) |

## Durumların anlamı

| Durum | Anlamı |
|---|---|
| 🟢 Sağlam | Link yerinde ve beklediğin gibi |
| 🟡 Dikkat | Link var ama değeri düşük: nofollow/sponsored/ugc, noindex sayfa, başka sayfayı gösteren canonical ya da beklenenden farklı URL |
| 🔴 Sorunlu | Sayfa kaldırılmış (404/410, yumuşak 404, ana sayfaya yönlenme) ya da link silinmiş |
| ⚪ Okunamadı | Bot koruması ya da zaman aşımı. Bir sonraki kontrolde yeniden denenir, kayıp sayılmaz |

## Sınırlar

- Sayfanın ham HTML'i okunur. Sonradan JavaScript ile eklenen linkler görünmez.
- Bazı siteler tüm otomatik istekleri engeller. Bunlar *okunamadı* kalır, elle kontrol edilmeleri gerekir.
- Sayfanın Google'da dizine alınıp alınmadığını kontrol etmez (bunun için arama API anahtarı gerekir).

## Katkı

Issue ve pull request'ler açıktır. Testler: `npm test`.

## Lisans

MIT. Geliştiren ve bakımını yapan: [BacklinkAjans](https://backlinkajans.com). Aynı mantığı müşterilerimizin binlerce yayınını takip etmek için kendi panelimizde kullanıyoruz.
