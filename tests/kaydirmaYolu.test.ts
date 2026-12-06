import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  araDeger,
  capalariHesapla,
  durakKonumu,
  esitCapalar,
  type Durak,
} from "../src/kaydirmaYolu.ts";

const yakin = (a: number, b: number, tolerans = 1e-9) =>
  assert.ok(Math.abs(a - b) <= tolerans, `${a} ≈ ${b} bekleniyordu`);

/**
 * Telefonda (390×844) ölçülen gerçek düzen: 8 niş bölümü, ardından uzun
 * Sofra / Ziyaret / dipnot. Eski eşit aralıklı yöntem bu düzende son nişte
 * kamerayı 6.96. durakta (Fırat) bırakıyordu.
 */
const PENCERE = 844;
const telefonBolumleri = Array.from({ length: 8 }, (_, i) => ({
  ust: 844 + i * 1000,
  yukseklik: 1000,
}));
const TELEFON_EN_FAZLA = 844 + 8 * 1000 + 2600 - PENCERE;

describe("capalariHesapla", () => {
  it("başta 0, sonda en fazla kaydırma; arada bölüm sayısı kadar çapa", () => {
    const c = capalariHesapla(telefonBolumleri, PENCERE, TELEFON_EN_FAZLA);
    assert.equal(c.length, 10);
    assert.equal(c[0], 0);
    assert.equal(c[9], TELEFON_EN_FAZLA);
  });

  it("her çapa, o bölümün ortası ekranın ortasına geldiği kaydırmadır", () => {
    const c = capalariHesapla(telefonBolumleri, PENCERE, TELEFON_EN_FAZLA);
    telefonBolumleri.forEach((b, i) => {
      assert.equal(c[i + 1], b.ust + b.yukseklik / 2 - PENCERE / 2);
    });
  });

  it("sayfa kısaysa çapalar en fazla kaydırmayı aşmaz", () => {
    const c = capalariHesapla(telefonBolumleri, PENCERE, 3000);
    assert.ok(c.every((x) => x >= 0 && x <= 3000));
    assert.equal(c.at(-1), 3000);
  });

  it("ilk bölüm ekranın üstündeyse negatif çapa olmaz", () => {
    const c = capalariHesapla([{ ust: 0, yukseklik: 100 }], 800, 5000);
    assert.deepEqual(c, [0, 0, 5000]);
  });

  it("bölümler sırasız ölçülse bile çapalar geri gitmez", () => {
    const c = capalariHesapla(
      [{ ust: 2000, yukseklik: 800 }, { ust: 500, yukseklik: 800 }],
      800,
      9000,
    );
    for (let i = 1; i < c.length; i++) assert.ok(c[i] >= c[i - 1]);
  });

  it("kaydırılamayan sayfada (enFazla ≤ 0) hepsi 0", () => {
    assert.deepEqual(capalariHesapla(telefonBolumleri, PENCERE, -5), Array(10).fill(0));
  });
});

describe("durakKonumu", () => {
  const capalar = [0, 100, 300, 600];

  it("çapada tam o durağı verir", () => {
    capalar.forEach((c, i) => assert.equal(durakKonumu(c, capalar), i));
  });

  it("iki çapa arasında doğrusal ilerler", () => {
    yakin(durakKonumu(50, capalar), 0.5);
    yakin(durakKonumu(200, capalar), 1.5);
    yakin(durakKonumu(450, capalar), 2.5);
  });

  it("aralık dışını sınırlar", () => {
    assert.equal(durakKonumu(-40, capalar), 0);
    assert.equal(durakKonumu(10_000, capalar), 3);
  });

  it("artan kaydırmada durak hiç geri gitmez", () => {
    let onceki = -1;
    for (let y = 0; y <= 600; y += 7) {
      const d = durakKonumu(y, capalar);
      assert.ok(d >= onceki, `y=${y}`);
      onceki = d;
    }
  });

  it("aynı yere düşen iki çapada sıfıra bölmez (NaN yok)", () => {
    const c = [0, 200, 200, 500];
    for (let y = 0; y <= 500; y += 25) assert.ok(Number.isFinite(durakKonumu(y, c)));
    assert.equal(durakKonumu(200, c), 2);
  });

  it("tek ya da boş çapa listesinde 0", () => {
    assert.equal(durakKonumu(123, [0]), 0);
    assert.equal(durakKonumu(123, []), 0);
  });
});

describe("hata senaryosu: metin ile kamera aynı nişte", () => {
  it("telefonda her niş metni ortadayken kamera tam o nişin durağında", () => {
    const c = capalariHesapla(telefonBolumleri, PENCERE, TELEFON_EN_FAZLA);
    telefonBolumleri.forEach((b, i) => {
      const kaydirma = b.ust + b.yukseklik / 2 - PENCERE / 2;
      assert.equal(durakKonumu(kaydirma, c), i + 1, `niş ${i + 1}`);
    });
  });

  it("eski eşit aralıklı yöntem aynı düzende son nişi kaçırıyordu", () => {
    const eski = esitCapalar(10, TELEFON_EN_FAZLA);
    const son = telefonBolumleri[7];
    const kaydirma = son.ust + son.yukseklik / 2 - PENCERE / 2;
    const durak = durakKonumu(kaydirma, eski);
    assert.ok(durak < 7.5, `eski yöntem ${durak.toFixed(2)}. durakta`);
  });
});

describe("esitCapalar", () => {
  it("uçlar 0 ve enFazla, aralıklar eşit", () => {
    assert.deepEqual(esitCapalar(5, 400), [0, 100, 200, 300, 400]);
  });
  it("tek durakta bölme hatası yok", () => {
    assert.deepEqual(esitCapalar(1, 400), [0]);
  });
});

describe("araDeger", () => {
  const D: Durak[] = [
    { aci: -40, yuk: 30, uzak: 88, bakY: 17 },
    { aci: 0, yuk: 38.8, uzak: 19, bakY: 38.5 },
    { aci: 90, yuk: 34.2, uzak: 19, bakY: 33.9 },
    { aci: 700, yuk: 10, uzak: 66, bakY: 14 },
  ];

  it("tam sayı durakta kamera tam o durakta", () => {
    D.forEach((d, i) => {
      const s = araDeger(i, D);
      yakin(s.aci, d.aci);
      yakin(s.yuk, d.yuk);
      yakin(s.uzak, d.uzak);
      yakin(s.bakY, d.bakY);
    });
  });

  it("aralık dışı durak sınırlanır", () => {
    assert.equal(araDeger(-3, D).aci, -40);
    assert.equal(araDeger(99, D).aci, 700);
  });

  it("derinlik 0'dan başlar, 1'de biter ve hiç azalmaz", () => {
    assert.equal(araDeger(0, D).derinlik, 0);
    assert.equal(araDeger(D.length - 1, D).derinlik, 1);
    let onceki = -1;
    for (let s = 0; s <= D.length - 1; s += 0.05) {
      const k = araDeger(s, D).derinlik;
      assert.ok(k >= onceki - 1e-12 && k >= 0 && k <= 1, `s=${s}`);
      onceki = k;
    }
  });
});
