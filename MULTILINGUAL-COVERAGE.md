# Çok dilli kapsam kontrolü

Başlangıç denetimi: 2026-12-18. index.html blob: `feff2b9e48f2f1c9a2ac6a3307d3a1ac4fc3a986`, sürüm: 1.2.54.

## Kabul ölçütleri

- [ ] Altı dil × A1–B2 × mevcut açık kelime kategorileri: kategori başına 300 benzersiz, doğrulanmış, seviyeye uygun öğe. Kapalı sınıflar gerçek kapsamla değerlendirilir.
- [ ] Eksik çeviriler, uygun isim artikelleri, dile özgü gramer, fiil çekimleri ve örnekler.
- [ ] Flash kart, test, yazma, dinleme, meditasyon, AI sohbet ve ilerleme: altı dilde regresyon.
- [ ] PDF çevirisi: aşağıdaki 30 yön için yerel sonuç, izin reddi, izinli dış hizmet, hata ve yanlış dil testleri.
- [ ] Hesaplar, üyelikler, depolama anahtarları, mevcut PDF ve tasarım korunur.
- [ ] Sözdizimi, kapsam, cihaz ve yayın doğrulaması.

## PDF yönleri

- [ ] it→tr
- [ ] it→en
- [ ] it→de
- [ ] it→uz
- [ ] it→ku
- [ ] tr→it
- [ ] tr→en
- [ ] tr→de
- [ ] tr→uz
- [ ] tr→ku
- [ ] en→it
- [ ] en→tr
- [ ] en→de
- [ ] en→uz
- [ ] en→ku
- [ ] de→it
- [ ] de→tr
- [ ] de→en
- [ ] de→uz
- [ ] de→ku
- [ ] uz→it
- [ ] uz→tr
- [ ] uz→en
- [ ] uz→de
- [ ] uz→ku
- [ ] ku→it
- [ ] ku→tr
- [ ] ku→en
- [ ] ku→de
- [ ] ku→uz

## Başlangıç bulguları

- MyMemory çağrısında sabit it→tr: true.
- Dış hizmet için açık izin kontrolü kaynakta mevcut: true.
- Puter bağlam gönderimi için onay metni kaynakta mevcut: true.
- Bunlar statik kaynak kontrolleridir; çalışma zamanı veya dil doğruluğu testi değildir. Diğer kapsam sayıları henüz ölçülmedi.

Her güncellemede güncel SHA, doğrulanmış içerik sayısı, test sonucu ve kalan eksikler kaydedilir. Belge değişiklikleri uygulama sürümünü artırmaz.

## 2026-12-20 — 1.2.58

- Kaynak: `a1312345fa27c80767464ef24782e1dee85b12ec` (1.2.57). Ekrandaki 15 A1 sayı değeri it→ku kaynak görünümüyle birebir eşleşti; it→tr de 300/kategori hedefinden uzak.
- 297 yeni İtalyanca–Türkçe kart, 306 yeni Kurmancî sözlük karşılığı; bağlama dayalı farklı gramer örnekleri. İtalyanca–Türkçe toplam 3650→3947, İtalyanca–Kurmancî 456→793 (dört seviyenin gerçek gösterilen öğeleri; makine sayımı, bağımsız dil uzmanı doğrulaması değil).
- Görünüm: etkin dil çifti ve seviye gösteriliyor; eksik çeviri/eksik içerik ayrımı, boş seviyede gezinme korunuyor. Yeni kartlar mevcut konu ve pratik havuzlarını kullanıyor.
- Test: 96 gramer kategorisi×seviye×dil çifti kontrolü, 120 dil yönü×seviye sentetik render kontrolü; eski öğrenme ve zor kelime anahtarları korundu; 30 yön için mevcut kategori-seviye sayılarında gerileme yok. Node VM sentetik DOM/depolama kullanıldı; gerçek cihaz, çevrimiçi servisler, bağımsız Kurmancî dil incelemesi ve PDF yönleri tamamlanmadı.
- Açık kelime kategorilerinde 300 hedefi ve altı dil arasında eşit kapsam henüz karşılanmadı. PDF/üyelik/depolama kodu değiştirilmedi.
