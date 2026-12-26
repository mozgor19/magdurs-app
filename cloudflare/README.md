# Mağdurs • Workers ve D1

Flutter ana istemcidir. Aynı sunucudaki web arayüzü grup tablosunu, geçmişi, paylaşımı ve sonuç girişini sunar. Web'de yalnız Wordle TR gömülür. Diğer oyunlar için telefon uygulamasını kullan. [API sözleşmesi](API.md) her iki istemciyi kapsar.

## İzole yerel deneme

WSL projesinde cloudflare dizininde Node 24, Python 3 ve Playwright Chromium kullanıldı. npm ci ile bağımlılıkları kur. Kaynak ağacında npm run assets çalıştır. Hazır dağıtım arşivinde public zaten hazırdır. npm run local:migrate ve ardından npm run local:dev çalıştır. Bu komut yalnız 127.0.0.1:8787 üzerinde yerel D1 kullanır. Test anahtarları ilk çalıştırmada .local/test.vars içine üretilir. Üretime taşıma. Günlük .local/dev.log içindedir.

İkinci WSL terminalinde aynı dizinde npm test çalıştır. Her test kendi portunda ve boş veritabanında çalışır. İki temiz Chromium profili ve sahte paylaşım alıcısı kullanılır. Android emülatöründe sunucu http://10.0.2.2:8787 olur. Yerel daveti emülatörde denerken yalnız adres kısmını bu kökle değiştir. Fiziksel telefona bu adresle erişim yoktur.

## Onay sonrasında dağıtım

1. Workers Free ve kalıcı bir D1 seç. Boş bir D1 oluşturup wrangler.jsonc kopyasını wrangler.production.jsonc olarak kaydet. DB bağlantısında gerçek database_name ve database_id değerlerini ayarla. Yerel veriyi taşıma. Var olan bir D1 için önce yedek al.
2. public dizininde yalnız stage.mjs listesindeki sekiz dosya ve _headers olmalı. Repo kökünü sunma. workers_dev ve preview_urls kapalı kalsın. routes olmadan önce şema ve Worker'ı hazırla.
3. npx wrangler d1 migrations apply DB --remote --config wrangler.production.jsonc ardından npx wrangler deploy --config wrangler.production.jsonc çalıştır. Eksik sırlarla API kapalıdır. İstek sınırı için canlı yapılandırmaya `"ratelimits": [{"name": "LIMITER", "namespace_id": "1001", "simple": {"limit": 300, "period": 60}}]` ekle.
4. Parola yöneticisinde güvenli rastgele 32 bayt değeri 64 küçük hex karakteri olarak üret. npx wrangler secret put INSTANCE_SECRET --config wrangler.production.jsonc komutunun etkileşimli istemine gir. Dosyaya, istemciye, kabuk geçmişine veya arşive ekleme. INSTANCE_SECRET kalıcıdır, değişirse bütün girişler, şifreler ve davetler geçersiz olur. Unutulan şifreleri sıfırlayacak hesabı admins tablosuna küçük harfli kullanıcı adıyla elle ekle.
5. Yetkili özel HTTPS alanını Worker'a bağla. Ana sayfa herkese açıktır, grup verisi üyelik gerektirir. API istek gövdelerini kaydetme. İstek sınırları ve kota bildirimleri ayarla. İki deneme üyesiyle testten sonra kullanıcıya HTTPS kökünü ver. Flutter'da Özel gruplar menüsüne gir veya derlemede --dart-define=API_ORIGIN=https://alan.adı kullan. Kullanıcı daveti uygulamaya yapıştırabilir.
6. Geri almak için alan bağlantısını kaldır veya uyumlu önceki Worker sürümüne dön. D1'i silme. Python, SQLite ve yerel mobil geçmiş bağımsız kalır.

Free kotası için güncel [Workers](https://developers.cloudflare.com/workers/platform/pricing/) ve [D1](https://developers.cloudflare.com/d1/platform/pricing/) tablolarını kontrol et. Her sorgu bir Worker çağrısıdır. Özellikle yoğun kullanımda kota garantisi yoktur. Bu hazırlıkta Cloudflare hesabı veya gerçek kaynak kullanılmadı.
