# Web doğrulama raporu

25 Aralık 2026 · WSL Ubuntu · test-web.cjs

Tek uçtan uca senaryoda 375 × 812 dokunmatik telefon ve 1280 × 850 masaüstü için Chromium'da iki ayrı tarayıcı profili çalıştırıldı. Sunucu yalnızca test ortamının 127.0.0.1 adresinde geçici portta çalıştı. Gerçek veritabanı yerine test.db kullanıldı. Davet bağlantısı yalnızca iki test oturumu arasında kullanıldı. Paylaşım için taklit alıcı kullanıldı.

| Kontrol | Sonuç |
|---|---|
| Ana ekrandan Ada ile grup oluşturma, Bora ile katılma | Geçti |
| Oda adresiyle yetkisiz yazma ve mevcut grubu sahiplenme | Reddedildi |
| Yönetici olmayanın davet oluşturması ve harcanan davetin tekrarı | Reddedildi |
| Manifest, service worker ve yeniden yükleme | Geçti |
| Kopyalanmış örnek Wordle TR ve Krillion metninden skor, elle giriş, düzenleme | Geçti |
| İki yönlü değişiklikler ve yenilemeden canlı güncelleme | Geçti |
| Oynanmayan oyunların API ve tabloda gizlenmesi | Geçti |
| Yalnızca kendi sonuçlarından tek paylaşım ve kullanıcı tıklaması | Geçti |
| İstanbul gün değişimi, önceki gün, sunucuyu yeniden başlatma | Geçti |
| Ayrı grup, üyeyi çıkarma ve çıkarılanın yazamaması | Geçti |
| İki genişlikte sayfa taşması, gömülü ekran ve dış oyun adresleri | Geçti |

İlk testte çok satırlı girişin erken temizlendiği görüldü. Yapıştırma işleyicisi düzeltildi ve aynı senaryo baştan sona geçti.

Bu web sürümünde oyun sitelerinden otomatik skor okuma yoktur. İzole senaryo gerçek oyun sitelerine erişmeden adresleri kontrol eder. Fiziksel iPhone, Android, Safari, Wi-Fi üzerinden telefon erişimi, gerçek ana ekran kurulumu ve dış dağıtım doğrulanmadı. Native uygulamanın eski raporları web sürümüne ait değildir. Bu teslimde native derleme veya kurulum yapılmadı.

## Son teslim · mobil paylaşım ve paket

- WSL deneme süreci <bilgisayarın-IP-adresi>:8766 adresine bağlandı. Diğer arabirimler için genel dinleme açılmadı. Farklı Host başlığı 403 aldı. Ayrı .lan-demo/demo.db ile yapay veriler kullanıldı. localhost:8765 üzerinde yalnızca statik sayfa ve manifest kontrol edildi.
- İki bağımsız dokunmatik Chromium profili, 375 × 812 ve 412 × 915. Yerel ağ URL'sinden yapıştırma, onay öncesi kaydın oluşmaması, çoklu skor çelişkisinin reddi, canlı karşılaştırma, kilitli skorlar ve yeniden yükleme geçti.
- Sistem paylaşımı simülasyondur. Gerçek sw.js POST işleyicisi geçici FormData ile ayrı bir JS ortamında çalıştırıldı. Üretilen kodlanmış veri tarayıcıdaki uygulamaya test girdisi olarak verildi. Mesaj HTML olarak yürütülmedi. Kullanıcı onayından sonra örnek skor kaydedildi. İşletim sistemi paylaşım menüsü, fiziksel cihaz, Windows üzerinden erişim veya gerçek HTTPS üzerinden PWA kurulumu doğrulanmadı.
- ZIP dosyaları izin listesiyle seçildi. Arşiv bütünlüğü, Compose YAML yapısı ve arşivden açılan WSGI uygulamasında yönetici kodu, üyelik reddi, kalıcı test kaydı ve anahtarın yeniden kullanımı doğrulandı. Gerçek anahtar ve veri arşivde yoktur.
- Docker Compose eklentisi bu WSL ortamında yüklü değildi. Docker imajı, çalışan proxy, DNS ve gerçek TLS sertifikası test edilmedi. İnternet yayını, gerçek davet, cihaz kurulumu veya dış gönderim yapılmadı.
