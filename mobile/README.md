# Mağdurs mobil

Flutter 3.50.4 • Android test APK ve iOS 15+ kaynakları

## Özel grup

Sunucu artık kullanıcı adı ve şifreyle giriş istiyor. Bu uygulamada giriş ekranı henüz yok, bu yüzden yeni sunucuda grup kuramaz ve gruba katılamaz. Android ve iPhone için web sürümünü kullan.

Özel gruplar düğmesinden Grup oluştur veya Davetle katıl seç. Güvendiğin Worker HTTPS kökünü ve oyuncu adını yaz. Yönetici grup adı ve özel oluşturma kodunu girer. Katılımcı aynı sunucudan gelen tam davet bağlantısını yapıştırır. Daveti tarayıcıda açmak gerekmez. Yönetici grup adına dokunarak davet oluşturabilir, iptal edebilir veya bir üyenin erişimini kaldırabilir. Davet 24 saat geçerli ve tek kullanımlıktır.

Her kurulum ayrı oyuncudur. Oturum anahtarı Android güvenli deposunda veya iOS Keychain içinde saklanır. Yönetici erişimi kaybolursa uygulama içi kurtarma yoktur. Grup seçiliyken onaylanan skor yalnız o grubun sunucusuna gider. Önceki cihaz kayıtları otomatik yüklenmez. Oyun ekranından dönünce tablo yenilenir. Bağlantı yoksa grup kaydı tamamlanmaz. Cihazdaki sonuçlar seçeneği ile kişisel kayıtlara dön.

Sunucu adresi APK içinde sabit değil. Yayın sonrasında isteğe bağlı --dart-define=API_ORIGIN=https://alan.adı verilebilir. Gizli değer ekleme. Yalnız debug derlemesinde yerel emülatör sunucusu http://10.0.2.2:8787 kabul edilir. [Sunucu hazırlığı](../cloudflare/README.md) ve [ortak API](../cloudflare/API.md).

## Oyun ve kişisel kullanım

1. Adını gir. İsim paylaşımda ve yerel karşılaştırmada kullanılır.
2. Oyna ile orijinal siteyi aç. Site ilerlemeni kendisi saklayabilir. Uygulama yalnızca tam oyun adresinde görünür bitiş göstergelerini değerlendirir. İki okumada aynı sonucu bulursa incelemeyi önerir.
3. Elle gir ile skor yazabilir veya Oyun mesajından al düğmesiyle panoya kopyaladığın oyun paylaşımından bir skor seçebilirsin. Kaydetmeden önce kontrol et.
4. Paylaşım önizlemesi kendi sonuçlarını tek metinde gösterir. Paylaş düğmesi sistemin paylaşım menüsünü açar.
5. Arkadaşının mobil veya web Mağdurs metnini kopyala. Sonuç içe aktar, Panodan al ve onayla. Kendi sonucun olmayan oyunların karşılaştırması kilitli kalır. Paylaşılan metin düz yazı olduğu için mesajın kendisi skorları içerir.
6. Tarih oklarıyla geçmiş günlere git. Tarihe dokunarak bugüne dön.

## Veri ve sınırlar

İstanbul günü UTC+3 ile hesaplanır. Kişi başına her oyun için günde bir değer tutulur. Tekrar onaylanan değer eski değeri değiştirir. Cihaza aktarılan arkadaşlar adla eşleştirilir. Aynı rumuzu kullanan iki kişi ayırt edilemez. Herkes farklı bir ad seçmelidir. Kimlik veya skor doğrulama hizmeti yoktur.

Kişisel kayıtlar cihazın uygulama tercihlerinde saklanır. Uygulama verilerini temizlemek geçmişi silebilir. Özel grup dışında aktarım için günlük Mağdurs mesajını kullan.

Oyun sitelerindeki yönlendirmeler, reklamlar, giriş pencereleri veya sayfa değişiklikleri algılamayı engelleyebilir. Aynı adreste açılan arşiv modlarını günlük oyundan ayırmak her zaman mümkün değildir.

## WSL doğrulaması

Bu projedeki yerel araçları kullanmak için ayrı bir WSL kabuğunda mobile dizinine geç ve source env.sh çalıştır. Bu betik yalnızca o kabuktaki ortamı değiştirir.

    flutter analyze --no-pub lib test
    flutter test --no-pub -r expanded
    flutter build apk --debug --no-pub

Başka ortamda Flutter SDK ile önce flutter pub get çalıştır. iOS derlemesi için Xcode gerekir. Playwright ve iki tarayıcının kurulu olduğu Node ortamında node test/visible.cjs, yerel örnek ekranları kontrol eder.


Her oyun ayrı bir WebView denetleyicisinde açılır. Aynı uygulamadaki WebView site verileri sonraki açılışlarda korunabilir. Gizli oturum garantisi yoktur. Android üçüncü taraf çerezlerini, dosya erişimini ve karma içeriği kapatır. Ana sayfa geçişleri seçilen oyunun izinli HTTPS adresiyle sınırlıdır. Uygulama oyun sitelerinin depolamasını okumaz. Panoya yalnız kullanıcı düğmeye bastığında erişir. Paylaşım önizlemesini kontrol et. Paylaşım metnini alan kişi metindeki skorları okuyabilir.

iOS için macOS üzerinde Flutter bağımlılıklarını al, Xcode'da Runner için benzersiz paket kimliği, imza takımı ve Keychain yetkilerini kontrol et. flutter build ios --no-codesign sonrasında WKWebView, panodan alma, paylaşım ve güvenli saklamayı ayrıca doğrula. Bu işlem WSL'de yapılmadı.

Yerel Wrangler çalışırken ayrı istemci testi

    flutter test --no-pub --dart-define=LOCAL_WORKER=true test/local_worker_test.dart
