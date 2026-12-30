// Meminta hitungan waktu tempuh ke Web Worker, lalu menyimpannya per kedalaman.
import { JARI_BUMI, KISI, medanWaktu, waktuTiba } from "./gelombang.js";

const simpanan = new Map();
const antre = new Map();
let pekerja = null; // false kalau Web Worker-nya gagal dimuat
let nomor = 0;

function mintaPekerja(dalam) {
  if (pekerja === null) {
    pekerja = new Worker(new URL("./pekerja-gelombang.js", import.meta.url), { type: "module" });
    pekerja.onmessage = ({ data }) => {
      antre.get(data.nomor)?.beres({ p: data.p, s: data.s });
      antre.delete(data.nomor);
    };
    pekerja.onerror = () => {
      pekerja = false;
      for (const { gagal } of antre.values()) gagal();
      antre.clear();
    };
  }
  if (!pekerja) return Promise.reject(new Error("Web Worker tidak tersedia"));
  return new Promise((beres, gagal) => {
    antre.set(++nomor, { beres, gagal });
    pekerja.postMessage({ nomor, dalam });
  });
}

export function hitungTempuh(dalam) {
  const kunci = Math.round(dalam);
  if (!simpanan.has(kunci)) {
    if (simpanan.size > 7) simpanan.delete(simpanan.keys().next().value);
    const hasil = (async () => {
      try {
        return await mintaPekerja(kunci);
      } catch {
        // tanpa pekerja, dihitung di sini; halamannya berhenti sebentar
        return { p: medanWaktu(kunci, "P"), s: medanWaktu(kunci, "S") };
      }
    })();
    simpanan.set(kunci, hasil);
  }
  return simpanan.get(kunci);
}

// jarak busur di permukaan bumi, dalam derajat
export function busur(a, b) {
  const r = Math.PI / 180;
  const s = Math.sin(((b.lintang - a.lintang) * r) / 2) ** 2;
  const c = Math.sin(((b.bujur - a.bujur) * r) / 2) ** 2;
  return (
    (2 *
      Math.asin(
        Math.min(1, Math.sqrt(s + Math.cos(a.lintang * r) * Math.cos(b.lintang * r) * c)),
      )) /
    r
  );
}
export const keKm = (derajat) => (derajat * Math.PI * JARI_BUMI) / 180;

export const tiba = (tempuh, derajat) => ({
  p: waktuTiba(tempuh.p, derajat),
  s: waktuTiba(tempuh.s, derajat),
});

// kebalikannya: sejauh mana (derajat) gelombang sudah sampai di permukaan pada detik tertentu
export function sejauh(medan, detik) {
  if (detik <= medan[0]) return 0;
  let [a, b] = [0, KISI.lebar - 1];
  if (detik >= medan[b]) return b * KISI.dDerajat;
  while (b - a > 1) {
    const t = (a + b) >> 1;
    if (medan[t] <= detik) a = t;
    else b = t;
  }
  return (a + (detik - medan[a]) / Math.max(medan[b] - medan[a], 1e-6)) * KISI.dDerajat;
}
