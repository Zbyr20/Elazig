/**
 * Kaydırma konumunu kamera durağına çeviren saf fonksiyonlar.
 *
 * Neden ayrı dosya: Bu hesap DOM'a ve Three.js'e bağlı değildir; böylece
 * `node --test` ile tarayıcı açmadan test edilebilir.
 *
 * Eski yöntem durakları sayfanın toplam yüksekliğine EŞİT aralıkla
 * dağıtıyordu (`ilerleme × 9`). Ama sayfadaki bölümler eşit aralıklı
 * değil: hero, sekiz niş, sonra boyu ekrana göre değişen Sofra / Ziyaret /
 * dipnot. Telefonda son bölümler uzadığı için "Çayda Çıra" metni ekranın
 * ortasındayken kamera hâlâ Fırat nişine bakıyordu.
 *
 * Yeni yöntem: her durağın bir "çapası" var — o durağa tam varılması
 * gereken kaydırma değeri (piksel). Çapalar sayfadaki gerçek bölümlerden
 * ölçülür, aradaki kaydırma doğrusal olarak paylaştırılır.
 */

export type Durak = { aci: number; yuk: number; uzak: number; bakY: number };

export type Bolum = {
  /** Bölümün sayfa başından uzaklığı (px) */
  ust: number;
  /** Bölümün yüksekliği (px) */
  yukseklik: number;
};

/**
 * Çapaları hesaplar: [sayfa başı, her bölümün ekran ortasına geldiği
 * kaydırma değeri…, sayfa sonu]. Sonuç her zaman artan (azalmayan) sıradadır
 * ve [0, enFazla] aralığında kalır.
 *
 * @param bolumler  Nişlerin bölümleri, sayfadaki sırasıyla
 * @param pencere   Görünür alan yüksekliği (clientHeight)
 * @param enFazla   Kaydırılabilecek en büyük değer (scrollHeight - clientHeight)
 */
export function capalariHesapla(
  bolumler: readonly Bolum[],
  pencere: number,
  enFazla: number,
): number[] {
  const ust = Math.max(0, enFazla);
  const capalar = [0];
  let onceki = 0;
  for (const b of bolumler) {
    const orta = b.ust + b.yukseklik / 2 - pencere / 2;
    // Sınır dışına taşma ve geri gitme olmasın (çok kısa sayfa, tuhaf düzen)
    const c = Math.min(Math.max(orta, onceki), ust);
    capalar.push(c);
    onceki = c;
  }
  capalar.push(ust);
  return capalar;
}

/**
 * Kaydırma değerini durak numarasına çevirir: 0 = giriş, 1..8 = nişler,
 * son = kapanış. Ara değerler kesirli döner (2.5 = 2. ve 3. durağın ortası).
 */
export function durakKonumu(kaydirma: number, capalar: readonly number[]): number {
  const son = capalar.length - 1;
  if (son <= 0) return 0;
  if (kaydirma <= capalar[0]) return 0;
  if (kaydirma >= capalar[son]) return son;
  for (let i = 0; i < son; i++) {
    const a = capalar[i], b = capalar[i + 1];
    if (kaydirma < b) {
      // a === b ise bu dilim sıfır uzunlukta; doğrudan sonraki durağa geç
      return b > a ? i + (kaydirma - a) / (b - a) : i + 1;
    }
  }
  return son;
}

/** Bölümler ölçülemezse kullanılan eski davranış: eşit aralıklı çapalar. */
export function esitCapalar(durakSayisi: number, enFazla: number): number[] {
  const n = durakSayisi - 1;
  return Array.from({ length: durakSayisi }, (_, i) => (n > 0 ? (enFazla * i) / n : 0));
}

const yumusat = (t: number) => t * t * (3 - 2 * t);

/**
 * Durak numarasından (kesirli olabilir) kameranın konumunu üretir.
 * Tam sayı durakta kamera tam o durağın değerlerindedir.
 */
export function araDeger(durak: number, duraklar: readonly Durak[]) {
  const n = duraklar.length - 1;
  const x = Math.min(Math.max(durak, 0), n);
  const i = Math.min(Math.floor(x), n - 1);
  const t = yumusat(x - i);
  const a = duraklar[i], b = duraklar[i + 1];
  const nisSayisi = n - 1;
  // Girişten ilk nişe inerken derinlik 0 → 0.1; nişler boyunca 0.1 → 1.
  // (Eskiden ilk nişe varınca 0.1'den 0'a geri sıçrıyor, güneş bir anda
  // parlıyordu.)
  const GIRIS = 0.1;
  const derinlik = i === 0 ? t * GIRIS : GIRIS + (1 - GIRIS) * ((i - 1 + t) / nisSayisi);
  return {
    aci: a.aci + (b.aci - a.aci) * t,
    yuk: a.yuk + (b.yuk - a.yuk) * t,
    uzak: a.uzak + (b.uzak - a.uzak) * t,
    bakY: a.bakY + (b.bakY - a.bakY) * t,
    derinlik: Math.min(Math.max(derinlik, 0), 1),
  };
}
