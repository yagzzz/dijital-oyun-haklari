# Dijital Oyun Hakları

Dijital oyun sahipliği, çevrimdışı erişim ve oyunların korunması üzerine Türkçe bir yayın sitesi. Manifesto, yazılar ve kaynaklar statik sayfalarda sunulur. İçerik editörü yazıları düzenleyip yayımlanabilir dosyalar olarak dışa aktarır.

![Dijital Oyun Hakları ana sayfası](docs/screenshots/homepage.png)

## Bölümler

| Sayfa | İçerik |
| --- | --- |
| Ana sayfa | Giriş ve öne çıkan içerikler |
| Manifesto | Dijital oyun sahipliğine ilişkin ilkeler |
| Blog | Yazı listesi ve yazı şablonları |
| Kaynaklar ve kampanyalar | İlgili kaynaklar ve kampanya bağlantıları |
| Yönetim | Yazı hazırlama, içe aktarma ve dışa aktarma |

<details>
<summary>Manifesto görünümü</summary>

![Dijital oyun sahipliği manifestosu](docs/screenshots/manifesto.png)

</details>

## Yerelde çalıştırma

Node.js 22 veya üzeri gerekir.

```sh
DOH_INSECURE_DEV=1 node server.mjs
```

PowerShell:

```powershell
$env:DOH_INSECURE_DEV = "1"
node server.mjs
```

Sitenin yerel adresi `http://127.0.0.1:8767`. Yönetim paneli `/yonetim.html` adresindedir. İlk yönetici parolası terminalde belirlenir. Üretim HTTPS ve Nginx ayarları kurulum belgesinde yer alır. [Kurulum belgesi](KURULUM.md)

## Yazı yayımlama

1. Yerel yönetim panelinde yazının başlığını, açıklamasını ve içeriğini düzenleyin.
2. İçerik paketini dışa aktarın.
3. Dışa aktarılan içerikleri dağıtım kopyasındaki `site/` dizinine yerleştirin.
4. Blog listesini ve yazının doğrudan bağlantısını yerelde kontrol edin.

`site/data/posts.json` yeni kurulumlarda boş bir yazı listesiyle başlar. Site tasarımı `site/assets/`, giriş ve oturum işlemleri `server.mjs` içindedir.
