# Mağdurs · özel grup kurulumu

Bu paket kaynak kod içerir. Veritabanı, üye, davet, kimlik bilgisi veya önceden üretilmiş anahtar içermez. Kurulum yeni bir grup alanı açar.

## 1. Adres ve sunucu

Docker Engine ve Docker Compose v2 bulunan tek bir sunucu seç. Kullanacağın alt alan adının DNS kaydını bu sunucuya yönlendir. Sunucuya gelen 80 ve 443 numaralı TCP portları Caddy'ye ulaşmalıdır. Bu adımları yalnızca yayın kararı verildiğinde uygula. Paket tek başına yayın yapmaz.

## 2. Kurulum

Arşivin içindeki magdurs dizininde aşağıdaki komutları çalıştır. İlk satırdaki örneği kontrol ettiğin gerçek alan adıyla değiştir. https, port veya yol ekleme.

    printf 'DOMAIN=%s\n' 'oyun.example.org' > .env
    docker compose config --quiet
    docker compose up -d --build
    docker compose ps
    docker compose exec -T app python production.py code

Caddy sertifika alıp HTTPS yönlendirmesini yönetir. Uygulama portu dışarı açılmaz. Son komut yalnız yöneticiye ait grup oluşturma kodunu gösterir. Bu kodu günlük, mesaj, ekran görüntüsü veya kaynak kontrolünde paylaşma. Tarayıcıda HTTPS adresini aç. Grup oluştururken istenen kodu gir. Davet et düğmesiyle kişi başına ayrı, tek kullanımlık 24 saatlik bağlantı oluştur. Yeni bağlantı öncekini iptal eder. Katılacak kişilere yönetici kodu verilmez.

## 3. Telefonlar

Önce aynı HTTPS adresinden tarayıcı menüsüyle ana ekrana ekle. Daveti kullanacağın ortamda aç veya Gruplar bölümüne yapıştır. Üyelik o ortama bağlıdır. Verileri silersen üyelik anahtarını kaybedersin. Parola veya hesap kurtarma yoktur.

Oyunlar otomatik okunmaz. Destekleyen kurulu PWA'larda metni oyun paylaşım menüsünden Mağdurs'a gönder. Diğer cihazlarda kopyala ve Sonucu yapıştır seçeneğini kullan. Oyun ve skoru kontrol edip Kaydet. Oyun siteleri kendi gizlilik koşullarına tabidir.

## 4. Bakım

- İlk açılışta groups biriminde 32 rastgele baytlık instance.key ve kullanım başladığında groups.db oluşur. Anahtar üretim grubuna özeldir. Aynı anahtar olmadan eski üyelikler geri yüklenemez.
- Yedekleme için uygulamayı docker compose stop app ile durdur. groups biriminin tamamını dosya izinleriyle birlikte şifrelenmiş bir yedeğe al ve docker compose start app çalıştır. Geri yüklemede aynı birimi iki dosyayla birlikte geri getir. Anahtar veya veri dosyasını tek başına değiştirme. docker compose down -v kullanma.
- Güncellemede aynı proje adını ve birimleri koru. Önce yedek al. Kaynak dosyalarını yenileyip docker compose up -d --build çalıştır. Canlı eşitleme tek uygulama süreci gerektirir.
- HTTPS adresi internete açıksa giriş sayfası herkesçe görülebilir. Grup içerikleri üyelik, grup oluşturma ise yönetici kodu gerektirir. Yalnız grup üyelerinin siteye ulaşması isteniyorsa ayrıca ağ erişimini özel ağa sınırla. Küçük arkadaş grupları için hazırlanmıştır.

[Caddy HTTPS](https://caddyserver.com/docs/automatic-https) · [Docker birimleri](https://docs.docker.com/engine/storage/volumes/) · [Web Share Target](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/share_target)

