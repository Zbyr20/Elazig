import { duvarlar } from "./data/icerik";
import { capalariHesapla, durakKonumu, esitCapalar } from "./kaydirmaYolu";

/**
 * Sayfa kaydırma ilerlemesini React render döngüsünün dışında tutar.
 * 3B sahne bu değeri her karede okur; böylece kaydırma sırasında
 * React yeniden render edilmez ve kare hızı düşmez.
 */
export const scrollState = {
  /** 0 = sayfa başı, 1 = sayfa sonu */
  progress: 0,
  /**
   * Kameranın bulunması gereken durak: 0 = giriş, 1..8 = nişler,
   * 9 = kapanış. Kesirli olabilir. Ekranın ortasındaki niş metni ile
   * kameranın baktığı niş her ekran boyunda aynı olsun diye sayfadaki
   * gerçek bölümlerden hesaplanır.
   */
  durak: 0,
  /** Kullanıcı hareket azaltma tercihi belirtmişse true */
  reducedMotion: false,
};

/** Giriş + sekiz niş + kapanış */
const DURAK_SAYISI = duvarlar.length + 2;

let capalar: number[] = [];

/** Bölümlerin yerini ölçer. Yalnızca düzen değişince çağrılır. */
function capalariOlc() {
  const h = document.documentElement;
  const enFazla = Math.max(0, h.scrollHeight - h.clientHeight);
  const bolumler = [];
  for (const d of duvarlar) {
    const el = document.getElementById(d.id);
    if (!el) {
      capalar = esitCapalar(DURAK_SAYISI, enFazla);
      return;
    }
    const r = el.getBoundingClientRect();
    bolumler.push({ ust: r.top + h.scrollTop, yukseklik: r.height });
  }
  capalar = capalariHesapla(bolumler, h.clientHeight, enFazla);
}

function olc() {
  const h = document.documentElement;
  const kaydirilabilir = h.scrollHeight - h.clientHeight;
  scrollState.progress = kaydirilabilir > 0 ? h.scrollTop / kaydirilabilir : 0;
  scrollState.durak = durakKonumu(h.scrollTop, capalar);
}

function yenidenOlc() {
  capalariOlc();
  olc();
}

export function scrollDinleyiciBasla(): () => void {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  scrollState.reducedMotion = mq.matches;
  const mqDegisti = () => (scrollState.reducedMotion = mq.matches);

  yenidenOlc();
  window.addEventListener("scroll", olc, { passive: true });
  window.addEventListener("resize", yenidenOlc);
  mq.addEventListener("change", mqDegisti);

  // Yazı tipi geç yüklenince bölümlerin boyu değişir; pencere boyu
  // değişmese de çapaları yeniden ölç.
  const gozcu = new ResizeObserver(yenidenOlc);
  gozcu.observe(document.body);

  return () => {
    window.removeEventListener("scroll", olc);
    window.removeEventListener("resize", yenidenOlc);
    mq.removeEventListener("change", mqDegisti);
    gozcu.disconnect();
  };
}
