# İzmir Kültür Haritası (etkinlik-takip)

İzmir'deki tiyatro, konser, stand-up, sergi vb. etkinlikleri + müzeler ve ören yerleri, 3B havalı harita üzerinde.
Geri sayım ve hatırlatma (Takvimim).

## Çalıştırma
- `npm run collect` → kaynaklardan güncel etkinlikleri çeker, `public/data/events.json` yazar (~15 sn; ilk seferde koordinat aramaları yüzünden ~4 dk).
- `npm run dev` → site. Veri dosyası elle güncellenir; yayında Cloudflare Worker cron'u ile otomatik olacak (yapılmadı).

## Veri kaynakları (collector/collect.js)
- **İzBB Kültürsanat API** `kultursanatapi.izmir.bel.tr/api/{event,session,venue}/list` — Şehir Tiyatroları, AASSM, İzBB konser/sergi/sinema. Mekan koordinatları API'de var. CORS kapalı → sunucudan çekilmeli.
- **Biletinial** `biletinial.com/tr-tr/{tiyatro,muzik,etkinlik}/izmir` → her etkinlik sayfası.
  Devlet Tiyatroları, özel tiyatrolar, stand-up, konserler. DT tespiti: slug `-dt` veya mekan linki `/mekan/izmir-devlet-tiyatrosu`.
  **Dikkat:** sayfadaki JSON-LD `startDate` bazen +3 saat kaymış geliyor (Biletinial hatası). Saat, görünür seans satırlarındaki
  `data-start` özniteliğinden okunuyor; JSON-LD sadece mekan/adres için.
- DT'nin kendi sitesi (Next.js) açık veri vermiyor; DT biletleri zaten Biletinial'de.
- Bakılmadı / sonraki adım: Biletix, Passo (konserler), Bubilet (403 veriyor).

## Konumlar
- Bilinen sahneler `KNOWN_VENUES` (elle). Gerisi Photon → Nominatim (saniyede 1 istek). Sonuç, mekanın adresindeki ilçede değilse reddedilir.
- Bulunamayan → ilçe merkezi, `approx: true` → **haritada pin olmaz**, sadece listede görünür. Önbellek `collector/geo-cache.json`.
- `src/data/places.js`: müzeler + ören yerleri, koordinatlar yaklaşık (doğrulanacak).

## Hatırlatma (src/reminders.js)
- Takvimim localStorage'da. Tarayıcı bildirimi yalnızca site açıkken çalışır.
- Kesin hatırlatma: "Takvime ekle" → .ics (VALARM'lı) ya da Google Takvim linki.
- Telefon bildirimi (Web Push) var — aşağıda "Bildirim sunucusu".

## Teknik notlar
- MapLibre 6 + Vite: worker `?url` ile import edilip `setWorkerUrl` ile veriliyor.
- `.pin`'e `position` verme (MapLibre'nin absolute'unu bozar); gizlemek için `visibility` (opacity'yi MapLibre ezer).
- Akıcılık: panelde/pinlerde `backdrop-filter` YOK (WebGL üstünde her karede yeniden hesaplanıyordu); pixelRatio ≤ 2; DEM maxzoom 12; binalar z14+;
  zoom sınıfı sadece eşik geçişinde değişiyor; liste 60'arlı parça parça çiziliyor.

## Yayın (24.11.2026)
- Canlı: https://muustafakaan-dotcom.github.io/izmir-kultur-haritasi/
- Depo: https://github.com/muustafakaan-dotcom/izmir-kultur-haritasi (herkese açık — ücretsiz Pages için gerekli)
- `.github/workflows/yayinla.yml`: main'e her push'ta ve 4 saatte bir → `npm run collect` + build + Pages. Elle: `gh workflow run yayinla.yml`.
- Toplama çökerse depodaki son `public/data/events.json` ile yayınlanır (10'dan az etkinlik gelirse dosya yazılmaz).

## Anı Defteri (06.12.2026, yayın 08.12.2026)
- `src/defter/`: depo.js (IndexedDB + yedek dosyası), ciz.js (bütün sayfalar tuvale çizilir; ekran = paylaşım görseli), harita.js (eskitilmiş rota görüntüsü, anı haritası, günü oynat), defter.js (arayüz), ornek.js (örnek gün).
- Her şey cihazda; sunucu yok. Yedek: `.anidefteri` (imza + JSON + dosyalar). Aynı gün çakışırsa son değiştirilen kalır.
- Gün = 1 rota sayfası (s=0) + tek sayıda anı sayfası; böylece rota hep solda. Birim: sayfa 1000 × 1470.
- Sayfa çevirme: `public/defter/page-flip.js` (Kayıp Kıta'daki yamalı StPageFlip). Sayfayı kopyaladığı için tuvaller `cloneNode` ile elle kopyalanıyor; kendi CSS'i tuvali absolute yapıyor. `flip` olayı yüklemeden SONRA bağlanmalı.
- Damga alanı: müze 400 m, ören yeri 800 m, Efes 1500 m (koordinatlar yaklaşık olduğu için geniş).
- Rota uzunluğu kuş uçuşu. Mikrofon ve konum yalnızca https ya da localhost'ta çalışır.
- Yeni sürüm uyarısı: `surum.json` = commit kimliği; 4 saatlik veri yayınları uyarı çıkarmaz.

## Takip, filtreler, bildirim (11.12.2026)
- **Takip** (`src/takip.js`): sanatçı (`kisi:<norm ad>`), topluluk/yapım (`topluluk:<norm ad>`), sahne (`mekan:<harita konum id>` + `venues` listesi). localStorage `ikh.takip.v1`.
  "Yeni" = takiple eşleşen ve daha önce görülmemiş etkinlik (`ikh.takip.gorulen.v1`); Takip sekmesi açılınca görülmüş sayılır. Yeni takip eklenince o anki eşleşmeler yeni sayılmaz.
- Sanatçılar toplayıcıda: Biletinial JSON-LD `performer` + sayfadaki Kadro > Oyuncular + açıklamadaki "Oynayanlar:" satırı; stand-up'ta başlıktan. Topluluk = JSON-LD `organizer` (biletinial hariç). İzBB'de sanatçı yok.
- **Filtreler** (Filtre düğmesi, `ikh.filtre.v1`): fiyat üst sınırı (fiyatı bilinmeyen kalır), bana yakın 2/5/10 km (konumu yaklaşık mekanlar elenir, uzaklığa göre sıralanır), takip ettiklerim, tükenenleri gizle.
- Geocoder ilçenin kendisini döndürünce (ilçe merkezine <300 m) kabul edilmiyor; eski önbellekteki bu tür kayıtlar da atılıyor.

## Bildirim sunucusu (push/)
- Cloudflare Worker `izmir-kultur-bildirim` → https://izmir-kultur-bildirim.kayip-kita-app.workers.dev , KV `izmir-kultur-bildirim`. Yayın: `cd push && npx wrangler deploy` (bu PC'de wrangler girişi var).
- VAPID anahtarı ilk `/anahtar` çağrısında üretilip KV'de (`meta:vapid`) saklanıyor — silinirse bütün abonelikler geçersiz olur.
- Cron 5 dk: hatırlatma uyarıları (pencere: son 5 dk). 30 dakikada bir `events.json` okunur, `generatedAt` değiştiyse takip edilenlerin yeni etkinlikleri bildirilir (abone başına `seen` listesi).
- Site: `public/sw.js` (yalnız push, önbellek yok), `src/push.js`. Push açıkken tarayıcının kendi bildirimi kapanır (çift gelmesin).
- iPhone: yalnızca ana ekrana eklenmiş uygulamada (iOS 16.4+). Bildirime dokununca `#e=<id>` ya da `#takip` açılır.
- Ücretsiz plan sınırları: KV list 1000/gün (cron 288/gün kullanır), yazma 1000/gün.
