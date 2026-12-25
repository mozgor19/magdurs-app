# Mağdurs 1.1.0+2 • 25 Aralık 2026

## Android WebView

WSL Ubuntu içinde projeye özel API 35 AOSP x86_64 emülatörü ve Android System WebView 124.0.6367.219 kullanıldı. Dört oyuna da Mağdurs ana ekranındaki Oyna düğmesiyle girildi. Her oyunun orijinal sayfası uygulamanın içinde görüntülendi. Tarayıcıya geçiş gözlenmedi. Test için gerçek kullanıcı profili, hesap veya fiziksel telefon kullanılmadı.

| Oyun | Gözlenen durum | Kullanıcı adımı |
|---|---|---|
| Wordle TR | Altı yapay denemeden sonra tahtada X/6 önerisi görüldü. | İstatistikler tahtayı kapatırsa kapat. Varsayılan renkler gerekli. |
| Wordle EN | Altı yapay denemeden sonra X/6 önerildi. | Hesap ve sonuç pencerelerini kapatıp tahtayı göster. |
| Krillion | Oyun açıldı. Yedi tur ve Surface ekranı tamamlandı. Güvenilir otomatik öneri gelmedi. | Panodan al veya Sonucu elle gir. |
| Nadidle | Yedinci tur sonunda Sonuçlar düğmesi görünürken 0 m önerildi. Ayrıntıya geçilince öneri kayboldu. | Sonuçlar düğmesine dokunmadan önce öneriyi incele. |

Bu gözlemler yalnız test edilen durumlar içindir. Yayıncılar resmi bir skor bağlantısı sağlamadıkça farklı tema, yerleşim, günlük değişim veya yeni site sürümü algılamayı etkileyebilir. Kazanılan Wordle oyunları ve pozitif dalış derinlikleri bu WebView denemelerinde doğrulanmadı. Uygulama, seçili oyun adresinde aynı görünen sonucu iki kez doğrulamadan inceleme düğmesini açmaz. Önerinin kayda dönüşmesi kullanıcı onayı gerektirir. Gerçek site bitiş değerleri gruba aktarılmadı.

Yerel Wrangler üzerinde tarayıcıdaki test yöneticisiyle üretilen tek kullanımlık bağlantı Android'deki Cem test oyuncusuna uygulama içinden girildi. Sunucu adresinin yerel emülatör karşılığı kullanıldı. Eşitlendi durumu gözlendi. İlk Android derlemesi ile grup katılımı, dört açılış ve Nadidle denendi. Ardından grup değişimi kontrolü eklenmiş son APK aynı emülatöre güncelleme olarak kuruldu. Son derlemede iki Wordle ve Krillion denendi. Krillion içindeki Sonucu elle gir penceresine yapay 730 m girildi. Kaydet onayıyla Cem için 1/4 ilerleme, 730 m ve Eşitlendi durumu görüldü. Uygulamayı tamamen kapatıp yeniden açınca grup ile kayıt geri geldi. Paylaşım önizlemesinde yalnız Cem, gün ve dört oyun satırı vardı. Üç oynanmamış skor çizgiyle gösterildi. Paylaş düğmesine basılmadı.

## Ayrı test katmanları

- Flutter 3.50.4 statik analizinde sorun yok. Altı birim ve arayüz testi geçti. Bunlar cihaz içi kayıt, onay, örnek paylaşım metinleri, tekrar, yeniden açma, gün değişimi, sahte oyun yüzeyleri, adresler, erişim iptali ve sorgu davranışını kapsar.
- Ayrı Flutter HTTP testi, gerçek Dart istemcisi ve yerel D1 ile iki yapay üyeyi kullandı. Davet iptali, katılım, oturumu geri yükleme, karşılıklı skor açılması ve üyelik iptali geçti. Güvenli depo bu testte taklit edildi.
- Önceki tarayıcı denemelerinde Chromium'un bağımsız profillerinde iki Wordle X/6 ve Nadidle 0 m gözlendi. Krillion sayfasında güvenilir otomatik derinlik doğrulanamadı. Chromium ve WebKit yerel HTML örneklerinde dört okuyucu da geçti. Bunlar WKWebView testi sayılmaz.
- Workers ve D1 yerel testlerinde eşzamanlı iki katılımdan biri başarılı oldu. İsim çakışması daveti harcamadı. İdempotent kayıt, spoiler filtresi, silme, oturum yenileme ve yetki iptali geçti.
- Chromium'da 375 ve 1280 piksel genişliğinde iki temiz profille PWA üzerinden özel grup, tek kullanımlık davet, iki yönlü değişim, tablo, skor düzeltme, sahte paylaşım alıcısı ve İstanbul gün değişimi geçti. Simüle edilmiş görünürlük ve saatle sorguların gizli sekmede durması, boşta seyrekleşmesi ve etkileşimle yeniden başlaması doğrulandı. Web'de dört oyun WebView gibi açılamaz. Wordle TR çerçeve adresi ve harici oyun bağlantılarının yokluğu sınandı. Web testinde harici ağ istekleri engellendi.
- Python ve SQLite regresyonunda ayrı geçici veritabanıyla iki istemci, geçmiş, sunucuyu yeniden başlatma, grup ayrımı ve iptal geçti. Gerçek scores.db kullanılmadı.

## Sınırlar

APK debug imzası doğrulandı. Paket içindeki result.js kaynakla eşleşti. Eski APK ayrı dosyada korundu. SHA-256 değerleri release/cloudflare.sha256 içinde bulunur. Android fiziksel cihaz, iPhone, WKWebView, iOS derlemesi, gerçek paylaşım alıcısı ve uzak Cloudflare hizmeti test edilmedi. iOS için plist ve eklenti kayıtları kontrol edildi. Dışarıya davet, mesaj veya skor gönderilmedi. Uygulama ve Worker yayımlanmadı.
