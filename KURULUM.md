# Dijital Oyun Hakları kurulumu

Node.js 22 veya üzerini kullanın. Statik web kökü `site/` dizinidir. `server.mjs` ve `private-data/` bu dizinin dışında tutulur.

İlk yönetici parolasını sunucu terminalinde belirleyin. Parola en az 12 karakter olmalı.

```bash
read -rsp 'İlk yönetici parolası: ' DOH_SETUP_PASS
printf '\n'
printf '%s' "$DOH_SETUP_PASS" | node server.mjs setup-admin
unset DOH_SETUP_PASS
node server.mjs
```

HTTPS altında `/api/admin/` isteklerini Nginx üzerinden yerel `127.0.0.1:8767` servisine yönlendirin. Nginx üzerinde `proxy_set_header X-Real-IP $remote_addr;` ayarladıysanız serviste `DOH_TRUST_PROXY=1` kullanabilirsiniz. Alan adını değiştirirseniz `DOH_ORIGINS` ile izin verilen HTTPS kökenlerini belirtin.

Yönetim paneli `yonetim.html` adresindedir. Yazı editörü içerik dosyalarını dışa aktarır. Yayımlamak için dışa aktarılan dosyaları `site/` altında ilgili konumlara yükleyin. Örnek kurulum boş bir yazı listesiyle başlar.

Yerel deneme için `DOH_INSECURE_DEV=1 node server.mjs` kullanın. Bu kip çalışma kopyasını yalnızca yerel bağlantıda HTTP ile sunar.
