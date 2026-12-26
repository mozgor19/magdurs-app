# Güvenlik

Açık bulursan herkese açık konu açma. GitHub'da bu deponun Security sekmesinden özel bildirim gönder.

Bu belge canlı siteyi (`cloudflare/`) anlatır. `server.py` ve `production.py` ayrı, hesapsız sürümlerdir.

## Korumalar

| OWASP 2021 | Bu sitede |
| --- | --- |
| A01 Yetki | Her istekte üyelik ve admin hakkı sunucuda, hesaptan doğrulanır. Kurucu yalnız davet eder. Bugünün skorları sorguda gizlenir. |
| A02 Şifreleme | Şifre tarayıcıdan çıkmaz: PBKDF2-SHA-256, 600.000 tur. Sunucu türetilen anahtarın HMAC özetini saklar. Giriş ve davet anahtarları da özet olarak durur. |
| A03 Enjeksiyon | Bütün değerler SQL'e bağlı parametreyle gider. Kullanıcı metni sayfaya `textContent` ile yazılır, CSP dış ve satır içi betiği engeller. |
| A04 Tasarım | Skor kesindir. Deneme sınırları tek SQL ifadesinde sayılır, aynı anda gönderilen istekler aşamaz. |
| A05 Yapılandırma | CSP, HSTS, COOP, CORP, Permissions-Policy, nosniff ve çerçeve yasağı. Eksik sırla API kapalıdır. |
| A06 Bileşenler | Çalışan kodda dış paket yoktur. Geliştirme paketleri sürüme sabittir. |
| A07 Kimlik | Yer, ad ve ad+yer başına günlük deneme sınırı. Oturum 90 gün ziyaretsiz kalınca, admin oturumu 12 saatte biter. Şifre değişince diğer cihazlar çıkar. |
| A08 Bütünlük | Dış betik yüklenmez, yanıtlar yalnız JSON olarak okunur. |
| A09 Kayıt | Admin işlemleri ve admin hesabına yanlış girişler 180 gün saklanır, admin sayfasında görünür. |
| A10 SSRF | Önerilen linkte iç ad, IP, özel port ve kullanıcı bilgisi reddedilir. Okuma süre, boyut ve günlük sayıyla sınırlıdır. |

`cloudflare/test/security.mjs` bunları her test turunda dener.

## Kalan riskler

- Giriş anahtarı `localStorage` içindedir. Sayfada betik çalıştırabilen biri onu okuyabilir, bunu CSP önler.
- Admin hesabında ikinci doğrulama adımı yoktur.
- Skorlar oyuncunun beyanıdır.
- Ücretsiz Workers ve D1 kotası çok yerden gelen yoğun istekle dolabilir. Kota o gün için siteyi durdurur, veriyi açmaz.

## Yayından önce

`npm test`, `npm audit`, veritabanı yedeği ve commit'te sır araması.
