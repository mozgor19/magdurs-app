# Mağdurs · mobil web

Arkadaş grubunun günlük oyun tablosu: Wordle TR, Wordle EN, Krillion, Nadidle, Size It Up ve Minellion. Oyununu oynar, paylaşım metnini yapıştırırsın. Skorun ve emoji satırların grupta görünür. Arkadaşının sonucu, sen aynı oyunu girene kadar kilitlidir, yalnız oynayıp oynamadığı görünür.

Gruba yeni oyun eklemek için Oyun öner kısmına linkini bırak. Sayfada gerçekten oyun varsa kendiliğinden eklenir, tabloya ve istatistiklere girer. Yalnız adı yazılan oyunlar öneri olarak bekler.

Grup dört sayfadır: Oyunlar, Tablo, İstatistik ve Öneriler. İstatistik sayfasındaki Advanced düğmesi Mağdurs İstatistik Laboratuvarı'nı açar: katılıma göre düzeltilmiş birincilikler, Bayesçi beceri modeli, Bradley ve Terry, Elo, permütasyon testi ve daha fazlası (`lab-math.js`). Her kartın i düğmesi yöntemi açıklar.

Yayındaki sürüm [cloudflare](cloudflare/README.md) klasöründeki Worker ile çalışır: kullanıcı adı ve şifreyle giriş, davetle katılınan gruplar, WhatsApp paylaşımı. Arayüz kökteki index.html, app.js ve style.css dosyalarıdır.

Aşağısı, hesapsız yerel Python sürümünü anlatır.

Telefon ve bilgisayar aynı adrese bağlanır. Sunucu için WSL Ubuntu ve Python 3.12 yeterlidir. Flutter kurulumu gerekmez. Mobil uygulama prototipi ayrı olarak mobile altında durur.

## Bu bilgisayarda çalıştırma

WSL Ubuntu terminalinde proje dizinine geç. Sunucu zaten çalışıyorsa aynı portta ikinci bir süreç başlatma.

    cd ~/Projeler/magdurs-app
    python3 server.py

[Bilgisayarda aç](http://localhost:8765/). Sunucuyu terminalden başlattıysan Ctrl+C ile durdurabilirsin. HOST varsayılanı 127.0.0.1, PORT varsayılanı 8765, DB varsayılanı proje içindeki scores.db dosyasıdır. Yalnızca uygulamanın sabit dosyaları web üzerinden sunulur. Oyun sonuçları ve grup üyelikleri SQLite dosyasına yazılır.

## Telefonda deneme

1. Telefonu bilgisayarla aynı özel Wi-Fi ağına bağla. WSL'deki geçici deneme şu an `http://<bilgisayarın-IP-adresi>:8766` adresinde. Telefonda localhost kullanma.
2. Bu adresi telefon tarayıcısında aç. Sarı deneme uyarısını kontrol et. Yalnızca yapay ad ve skor gir. HTTP şifreli değildir. Sonucu yapıştır düğmesine dokun ve gerekirse kutuya elle yapıştır. Skoru kontrol edip Kaydet.
3. Yeniden başlatmak gerekirse WSL proje klasöründe `python3 lan_demo.py` çalıştır. Betik varsayılan ağ arabiriminde yalnızca özel IPv4 adresine bağlanır, yerel alt ağ dışındaki istemcileri reddeder ve .lan-demo/demo.db kullanır. Adres değişirse terminalde yazan yeni bağlantıyı kullan. Aynı portta ikinci kopya başlatma.
4. Windows veya telefon erişimi engelliyse [Microsoft WSL ağ rehberi](https://learn.microsoft.com/en-us/windows/wsl/networking) ile ağ görünürlüğünü kontrol et. Güvenlik duvarını kapatma. Bu çalışmada ağ ayarları değiştirilmedi.

## Paylaşım metni

Oyun sitelerinden otomatik skor okunmaz. Sonucu yapıştır düğmesi yalnızca dokunduğunda panoyu okumayı dener. Destekleyen HTTPS ortamında kurulu PWA'yı sistem paylaşım menüsünden seçebilirsin. Destek yoksa metni elle yapıştır. Genel Wordle mesajlarında TR veya EN seç. Kayıt ancak Kaydet ile yapılır. Arkadaşının Mağdurs mesajı ise onayla yerel tabloya alınır.

## Grup olarak kullanma

1. Ortak adreste Grup oluştur ile grup adını ve oyuncu adını belirle. İlk kişi yöneticidir. Önceki odalarda ilk kayıtlı kişi yönetici sayılır. Eski üyeler aynı tarayıcı ve adreste kayıtlı anahtarlarıyla devam edebilir.
2. Yönetici Davet et üzerinden kişi başına bir bağlantı oluşturur. Bağlantı 24 saat içinde bir kez kullanılabilir. Yeni bağlantı önceki açık daveti iptal eder. Bir kişi katıldıktan sonra sıradakini oluştur. Bağlantı bir erişim anahtarıdır, herkese açık paylaşma. Oda adresi tek başına üyelik vermez.
3. Üye bağlantıyı kullanacağı tarayıcıda açar veya Gruplar → Davetle katıl alanına yapıştırır. Adını onaylar. Gruplar menüsünden kayıtlı gruplar arasında geçiş yapılır. Yönetici açık daveti iptal edebilir ve üyelerin erişimini kaldırabilir. Erişimi kaldırılan kişinin eski kayıtları silinmez, adı ayrılmış kalır. Hesaplı sitede kurucu yalnızca davet eder, üyeleri, skorları, oyunları ve şifreleri [admin hesabı](cloudflare/API.md#admin-hesabı) yönetir.
4. Wordle TR için gömülü ekran veya Sekmede aç kullanılabilir. Wordle EN, Krillion ve Nadidle kendi sitelerinde açılır. Bir siteyi açmak o yayıncıya istek gönderir. Web uygulaması oyun sitelerinin içeriğini, hesaplarını veya depolamasını okumaz.
5. Oyun bitince yayıncının kendi paylaşım metnini kopyala. Mağdurs'ta Sonuç ekle → Panodan al veya yapıştır → Kaydet. Pano izni yoksa kutuyu kullan veya elle gir. Her skor kaydetmeden önce incelenir. Dalış oyunlarında metre girilebilir. Sayı tek başına metre kabul edilir, örneğin 35 puan girişi 350 m olur.
6. Üyenin onayladığı skorlar odayla paylaşılır. Sunucu her oyuncu, gün ve oyun için tek değer saklar. Skor yalnızca içinde bulunulan güne girilir, geçmiş günler yalnızca görüntülenir ve skorları gruptaki herkese açıktır. Kaydetmeden önce onay istenir. Kaydedilen skor değiştirilemez ve silinemez, çünkü arkadaşların skorlarını açar. Yanlış gireni sitede yalnız admin hesabı düzeltir veya siler, bu herkese görünür. Diğerlerinin skoru sen aynı oyun için sonuç onaylayana kadar sunucu yanıtında da gizlenir. Sonuçların doğruluğu arkadaşların beyanına dayanır.
7. Tarih oklarıyla geçmişe git, tarihe dokunarak bugüne dön. Gün sınırı İstanbul gece yarısıdır. Bağlantı varken değişiklikler açık sayfalara uzun beklemeli istekle gelir. Arka plandan dönünce yeniden eşitlenir.
8. Sonuçları paylaş ile yalnızca kendi skorlarını tek mesajda önizle. Paylaş menüsü desteklenmiyorsa Kopyala seçeneğini kullan. Gönderilen düz metin mesajında skorlar görülebilir. Cevap veya tahmin satırları tabloya ve mesaja eklenmez.
9. Dilersen başka bir Mağdurs mesajını Sonuç içe aktar ile önizle ve onayla. Bu satırlar yalnızca kullandığın tarayıcı ve gruba özgüdür. Diğer üyenin adına sunucuya yazılmaz. Grupta zaten bulunan üyeler kendi skorlarını kendileri girmelidir.

## Özel HTTPS dağıtımı

[Dağıtım arşivi](release/magdurs-web.zip) · [Kısa kurulum](deploy/README.md)

Arşiv veritabanı, üye, davet veya gerçek anahtar içermez. Kendi sunucunda kullanacağın HTTPS alan adı belirlendikten sonra dağıtım yönergesini uygula. Kaynak dosyaları güncellenirse arşivi `python3 make-release.py` ile yenile. Geliştirme sunucusunu internete doğrudan açma.

## Test

[Doğrulama raporu](WEB-TEST.md). Playwright Chromium ortamında `node test-phone.cjs http://<bilgisayarın-IP-adresi>:8766` komutu yalnızca ayrı LAN deneme sunucusuyla çalıştırılmalıdır. Bu test yapay grup ve üyeler oluşturur. Yerel geliştirme testleri için `node test-web.cjs` geçici bir sunucu ve bağımsız test veritabanı kullanır.
