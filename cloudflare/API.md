# Mağdurs ortak API

Web ve Flutter aynı HTTPS köküne POST /api gönderir. Content-Type application/json ve en fazla 8192 bayt gerekir. Web için aynı origin zorunlu. Flutter doğrudan bağlanır, yönlendirmeyi izlemez. Oturum çerezi kullanılmaz. Yanıtlar cache dışıdır.

Her istekte room ve token birbirinden farklı, güvenli rastgele üretilmiş 16 baytlık küçük harfli hex değerlerdir. Giriş yapan tarayıcı bütün gruplarda tek token kullanır. Hesaptan önceki üyelerin her grup için ayrı token değeri çalışmaya devam eder. Sunucu yalnız HMAC özeti tutar. Token hiçbir davet, sorgu dizesi veya paylaşım metnine girmez. day İstanbul takviminde YYYY-MM-DD biçimindedir. En erken 2026-12-25 (yanıttaki since), en geç bugün.

| action | Ek alanlar ve koşullar |
|---|---|
| register, login | name, password, isteğe bağlı links. room ve day gerekmez. password, şifreden tarayıcıda türetilen 64 haneli hex anahtardır (PBKDF2-SHA256, 600000 tur, tuz `magdurs:v1:` + küçük harfli ad). Şifrenin kendisi gönderilmez. links, hesaptan önce katılınan grupların room ve token çiftleridir, hesaba bağlanır. |
| account | Hesabın adını ve gruplarını döner. |
| signout | Bu tarayıcının girişini kapatır. |
| password | current ve password. Şifreyi değiştirir, diğer cihazların girişini kapatır. |
| reset | name ve password. Yalnız admins tablosundaki hesaplar başkasına geçici şifre verebilir. |
| create | title. Giriş gerekir. Yeni room ile çağır. |
| invite | Grubun kurucusu ve admin için 24 saatlik 48 haneli hex invite döner. Önceki davet kapanır. |
| cancel | Kurucu veya admin bekleyen daveti iptal eder. |
| join | invite. Giriş gerekir, ad hesaptan gelir. Zaten üyeysen davet harcanmaz. Bağlantı biçimi https://alan.adı/#ROOM.INVITE. Oda kimliği tek başına yetmez. |
| read | Varsayılan işlem. İsteğe bağlı wait önceki sürüm metnidir. |
| stats | Üyelerin oyun başına bu hafta (pazartesiden beri) ve genel birincilik, oynama ve ortalama değerleri. Bugün kendi skorunu girmediğin oyun hesaba katılmaz. |
| lab | Advanced sayfasının ham verisi: oyuncu adları, oyunlar ve en yeni 20.000 skor `[oyuncu, oyun, gün, değer, üst sınır]`. Kilit `stats` ile aynıdır, bütün hesap tarayıcıda yapılır. |
| rename | name. Grup içinde etkin ad tekildir. Adlar en çok 24 karakter. |
| save | Yalnız İstanbul saatiyle bugüne skor girilir, başka gün 409 döner. Bugünün skorları kendi skorunu girince, geçmiş günlerinki herkese görünür. Skor, hesabın etkin olduğu bütün gruplara yazılır ve kesindir: farklı değer veya boş metin 409 döner, aynı değer sorunsuz tekrarlanabilir. Gruptan çıkıp dönmek de skoru açmaz. Gruba katılınca o günün skorları da gelir. game tamsayısı ve score metni. 0 Wordle TR, 1 Wordle EN için 1/6…6/6 veya X/6. 2 Krillion ve 3 Nadidle için 0 m…7000 m. 4 Size It Up için 0 puan…500 puan. 5 Minellion için 0 blok…210 blok. İsteğe bağlı grid, oyunun paylaşım metnindeki emoji satırlarıdır. Wordle için deneme sayısı kadar 5 karelik satır, Krillion, Nadidle ve Minellion için 7 emoji, Size It Up için 5 karelik ve puanlı 5 satır (`🟥🟥🟥🟥⬜ 82`). Yalnız oyunun kendi emojileri kabul edilir. Linkle eklenen oyunlarda (game 100 ve üstü) score `4/6`, `X/6`, `X`, `128.5`, `38123/50000` veya `+2` olabilir. grid en çok 10 satır, satırda en çok 12 emoji ve sonunda bir sayı taşıyabilir. |
| void | target ve game. Yalnız admin. Adı verilen üyenin o günkü skorunu, oyuncunun bütün gruplarında siler. Oyuncu aynı gün yeniden girebilir. İz, yanıttaki voids alanında herkese görünür (kind: removed, changed, added), eski değer kendi skorunu girmeyene gösterilmez. |
| set | target, game, score ve isteğe bağlı grid. Yalnız admin. Herhangi bir günün skorunu düzeltir veya ekler, iz bırakır. |
| group | title. Yalnız admin. Grubun adını değiştirir. |
| suggest | url, title veya ikisi. Link verilirse örnek sonuç zorunludur: result (4/6 gibi), isteğe bağlı lower ve rule. rule, sonucun paylaşım metnindeki yerini anlatır (k tür, b ve a komşu sözcük, l satır, n sıra, o toplam, e sayılacak emoji), örneğin kendisini ya da skoru içermez. Link varsa sunucu sayfayı açar. Sayfada oyun varsa ve verilen ad sayfadaki adla uyuşuyorsa oyun gruba hemen eklenir, outcome.added adını döner. Uymuyorsa öneri olarak bekler, outcome.note nedenini söyler. Yalnız title verilirse öneri olarak bekler. Link http veya https, en çok 300 karakter. Ad en çok 40 karakter. Grup başına 30 eklenmiş oyun ve 50 öneri. |
| adopt | id. Yalnız admin, denetimden geçmeyen linkli öneriyi yine de ekler. |
| tune | game ile lower (1 en az olan, 0 en çok olan kazanır), rule veya ikisi. Oyunu ekleyen veya admin. Belirtilmezse ilk sonuç belirler. |
| drop | game. Oyunu gruptan çıkarır. Oyunu ekleyen veya admin. Skorlar saklanır, oyun geri eklenirse görünür. |
| unsuggest | id. Kendi önerini, admin ise herkesinkini siler. |
| remove | Yalnız admin. target alanındaki adlı üyeyi çıkarır. Açık davet kapanır. |
| logout | Kurucu dışındaki üyenin erişimini iptal eder. signedOut true döner. |
| rotate | Yalnız hesapsız eski üyeler için. Yeni rastgele nextToken ile eski anahtarı iptal eder. rotated true döner. |

Olağan başarılı yanıt örneği

```json
{"title":"Deneme","version":"örnek","admin":true,"poll":true,"players":[{"me":true,"name":"Ada","scores":["4/6","","","","",""],"grids":["","","","","",""],"played":[true,false,false,false,false,false],"extra":{"100":{"score":"3/6","grid":"","played":true}}}],"games":[{"id":100,"title":"Örnek","url":"https://example.com/oyun","lang":"tr","topic":"word","lower":1,"rule":null,"by":"Ada","mine":true}],"suggestions":[{"id":"…","title":"Deneme","url":"","note":"","by":"Ada","mine":true}]}
```

version opak bir metindir. Tarih ya da grup değişince wait gönderilmez. Değişiklik yoksa unchanged ve poll true ile version döner. Aktif sekmede kısa sorgular 8 saniyeden 120 saniyeye seyrekleşir, beş dakika boşta durur. Flutter arka planda ve oyun sırasında da durur. D1 tetikleyicileri sürümü kalıcı artırır. Aynı skor tekrarı sürümü değiştirmez.

Kişinin skor girmediği oyunda diğer üyelerin değerleri SQL sorgusunda filtrelenir, yalnız oynayıp oynamadıkları played alanında döner. Bu, yanlışlıkla sonuç görmeyi önler. Skorlar oyuncunun beyanıdır. Oyun cevabı, tahminler ve ham pano içeriği API'ye gönderilmez. İptal erişimi keser, geçmiş satırları silmez. Üyelik hesaba bağlıdır, aynı hesapla girilen her cihazda açılır. Unutulan şifreyi yalnız site yöneticisi sıfırlar.

Hatalar JSON metnidir. 400 girdi, 401 giriş gerekli veya hatalı, 403 erişim, 405 yöntem, 409 ad veya oda çakışması, 429 günlük deneme sınırı, 503 yapılandırma ya da işlem hatası. Yanıtı kaybolan yazmada yeniden okumayla durumu denetle.

## Admin hesabı

`admins` tablosunda adı olan hesap bütün grupları üye olmadan açar. Hiçbir grupta oyuncu değildir, skor girmez ve kilitsiz görür. Grup isteklerinde `boss: true` gönderir, sunucu hakkı her istekte hesaptan doğrular. Bu alanı başka bir hesabın göndermesi hiçbir şey değiştirmez. Hesap isteklerinden `overview` (bütün gruplar ve kullanıcılar), `reset` (şifre sıfırlama), `deletegroup` (room) ve `deleteaccount` (name) yalnız ona açıktır. Grubun kurucusu yalnız kendi grubuna davet eder. Admin'in adını kimse gruplarda kullanamaz.

Hesap önce normal kayıtla açılır, sonra adı elle eklenir: `INSERT INTO admins(slug) VALUES('admin')`.

Admin girişi 12 saat sonra, diğer girişler 90 gün ziyaret edilmeyince biter ve 401 döner. `overview` yanıtındaki `log` alanı son 40 admin işlemini verir. Korumaların tamamı [SECURITY.md](../SECURITY.md) içindedir.
