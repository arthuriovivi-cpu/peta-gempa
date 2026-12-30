// Nama kota di peta, pencarian tempat, dan bendera "dirasakan".
/* global L */

import { el } from "./gerak.js";

// urutan = prioritas saat ruang di peta sempit
const KOTA = [
  ["Jakarta", -6.21, 106.85],
  ["Surabaya", -7.25, 112.75],
  ["Medan", 3.58, 98.67],
  ["Makassar", -5.15, 119.43],
  ["Jayapura", -2.53, 140.72],
  ["Manado", 1.48, 124.85],
  ["Kupang", -10.17, 123.61],
  ["Pontianak", -0.03, 109.33],
  ["Padang", -0.95, 100.35],
  ["Ambon", -3.7, 128.18],
  ["Samarinda", -0.49, 117.15],
  ["Banda Aceh", 5.54, 95.33],
  ["Palembang", -2.92, 104.75],
  ["Denpasar", -8.65, 115.22],
  ["Bandung", -6.92, 107.61],
  ["Sorong", -0.88, 131.26],
  ["Palu", -0.91, 119.87],
  ["Merauke", -8.5, 140.41],
  ["Semarang", -6.99, 110.42],
  ["Banjarmasin", -3.32, 114.59],
  ["Kendari", -3.98, 122.52],
  ["Bengkulu", -3.8, 102.27],
  ["Tarakan", 3.3, 117.63],
  ["Ternate", 0.79, 127.38],
  ["Yogyakarta", -7.8, 110.36],
  ["Mataram", -8.58, 116.12],
  ["Pekanbaru", 0.52, 101.44],
  ["Timika", -4.55, 136.89],
  ["Gorontalo", 0.54, 123.06],
  ["Manokwari", -0.86, 134.06],
  ["Bandar Lampung", -5.43, 105.26],
  ["Malang", -7.98, 112.63],
  ["Pangkalpinang", -2.13, 106.11],
  ["Palangkaraya", -2.21, 113.92],
  ["Jambi", -1.6, 103.62],
  ["Waingapu", -9.66, 120.26],
  ["Maumere", -8.62, 122.21],
  ["Tual", -5.64, 132.75],
  ["Mamuju", -2.68, 118.89],
  ["Cilacap", -7.73, 109.02],
];

const bertumpuk = (a, b) => a[2] > b[0] && a[0] < b[2] && a[3] > b[1] && a[1] < b[3];

// halangan() = kotak-kotak di layar yang tidak boleh ditimpa: lubang gempa, bendera, lembar
export function buatNamaKota(peta, halangan) {
  const kelompok = L.layerGroup().addTo(peta);
  const daftar = KOTA.map(([nama, lintang, bujur]) => {
    const m = L.marker([lintang, bujur], {
      icon: L.divIcon({
        className: "kota",
        iconSize: [0, 0],
        html: `<div><i></i><b>${nama}</b><span></span></div>`,
      }),
      interactive: false,
      keyboard: false,
      zIndexOffset: -30000,
    }).addTo(kelompok);
    const e = m.getElement();
    return {
      nama,
      lintang,
      bujur,
      m,
      e,
      pil: e.querySelector("span"),
      lebar: nama.length * 7.4 + 16,
    };
  });

  // tampilkan nama yang tidak menimpa nama lain atau lubang gempa; coba kanan dulu, lalu kiri
  let tambah = 0;
  let sembunyi = ""; // kota yang sudah ditandai pin
  const rapikan = (lebih = tambah) => {
    tambah = lebih;
    const kotak = halangan();
    for (const k of daftar) {
      const { x, y } = peta.latLngToContainerPoint([k.lintang, k.bujur]);
      const lebar = k.lebar + tambah;
      const pilihan = [
        [x - 5, y - 10, x + lebar + 5, y + 10],
        [x - lebar - 5, y - 10, x + 5, y + 10],
      ];
      const di =
        k.nama === sembunyi ? -1 : pilihan.findIndex((r) => !kotak.some((o) => bertumpuk(o, r)));
      k.e.classList.toggle("sembunyi", di < 0);
      k.e.classList.toggle("kiri", di === 1);
      if (di >= 0) kotak.push(pilihan[di]);
    }
  };
  const sembunyikan = (nama) => {
    sembunyi = nama;
    rapikan();
  };
  let tunda = 0;
  peta.on("moveend zoomend resize", () => {
    clearTimeout(tunda);
    tunda = setTimeout(() => rapikan(), 90);
  });
  return { daftar, rapikan, sembunyikan };
}

let janji = null;
export function muatTempat() {
  janji ??= fetch("data/tempat.txt")
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error("tempat.txt"))))
    .then(uraiTempat)
    .catch((e) => {
      janji = null;
      throw e;
    });
  return janji;
}

const JENIS = { T: "Kota", K: "Kabupaten", C: "Kecamatan" };
export const kunci = (nama) =>
  nama
    .toLowerCase()
    .replace(/\b(kab|kota|kep|kec)\.?\s+/g, "")
    .replace(/[^a-z]/g, "");

export function uraiTempat(teks) {
  const [atas, ...baris] = teks.trim().split("\n");
  const provinsi = atas.split("|");
  return baris.map((b) => {
    const [jenis, nama, p, lintang, bujur] = b.split("|");
    return {
      nama,
      jenis: JENIS[jenis],
      provinsi: provinsi[p],
      lintang: +lintang,
      bujur: +bujur,
      kunci: kunci(nama),
    };
  });
}

// kota dan kabupaten didahulukan, lalu kecamatan; awalan yang cocok lebih dulu
export function cariTempat(tempat, tanya, batas = 7) {
  const k = kunci(tanya);
  if (!k) return [];
  const nilai = (t) => {
    const letak = t.kunci.indexOf(k);
    if (letak < 0) return Infinity;
    const jenis = t.jenis === "Kota" ? 0 : t.jenis === "Kabupaten" ? 1 : 3;
    return (letak === 0 ? 0 : 10) + (t.kunci === k ? -5 : 0) + jenis + t.kunci.length / 100;
  };
  return tempat
    .map((t) => [nilai(t), t])
    .filter(([n]) => n < Infinity)
    .sort((a, b) => a[0] - b[0])
    .slice(0, batas)
    .map(([, t]) => t);
}

// cari letak tempat yang disebut BMKG: nama sama persis dan paling dekat dengan pusat gempa
export function letakTempat(tempat, nama, gempa, terjauh = 6) {
  for (const bagian of nama.split(",").map(kunci).filter(Boolean)) {
    let terbaik = null;
    for (const t of tempat) {
      if (t.kunci !== bagian && !(bagian.length > 5 && t.kunci.startsWith(bagian))) continue;
      const jauh =
        Math.hypot(t.lintang - gempa.lintang, t.bujur - gempa.bujur) + (t.kunci === bagian ? 0 : 1);
      if (jauh < terjauh && (!terbaik || jauh < terbaik.jauh)) terbaik = { ...t, jauh };
    }
    if (terbaik) return terbaik;
  }
  return null;
}

// tempat paling dekat dengan satu titik, untuk memberi nama pin yang diseret
export function tempatTerdekat(tempat, { lintang, bujur }, terjauh = 0.7) {
  let terbaik = null;
  let jauh = terjauh;
  for (const t of tempat) {
    const d =
      Math.hypot(t.lintang - lintang, t.bujur - bujur) + (t.jenis === "Kecamatan" ? 0.05 : 0);
    if (d < jauh) [terbaik, jauh] = [t, d];
  }
  return terbaik;
}

// bendera skala MMI di tempat-tempat yang merasakan gempa; yang terkuat didahulukan
export function buatBendera(peta) {
  const kelompok = L.layerGroup().addTo(peta);
  let semua = [];
  const pasang = (daftar) => {
    kelompok.clearLayers();
    const bernama = daftar.length <= 3;
    semua = [...daftar]
      .sort((a, b) => b.angka - a.angka)
      .map(({ mmi, angka, letak }) => {
        const isi = el("b", {}, mmi);
        const kain = el(
          "span",
          { class: `bendera mmi-${Math.min(angka, 8)}${bernama ? " bernama" : ""}` },
          isi,
          bernama ? letak.nama : "",
        );
        const m = L.marker([letak.lintang, letak.bujur], {
          icon: L.divIcon({ className: "tiang", iconSize: [0, 0], html: kain.outerHTML }),
          interactive: false,
          keyboard: false,
          zIndexOffset: 30_000 + angka * 10,
        }).addTo(kelompok);
        const lebar = 18 + mmi.length * 7 + (bernama ? letak.nama.length * 7 + 6 : 0);
        return { letak, lebar, e: m.getElement() };
      });
  };
  // kotak-kotak yang dipakai bendera; yang bertumpuk disembunyikan
  const rapikan = () => {
    const kotak = [];
    for (const { letak, lebar, e } of semua) {
      const { x, y } = peta.latLngToContainerPoint([letak.lintang, letak.bujur]);
      const r = [x - 2, y - 30, x + lebar, y];
      const muat = !kotak.some((o) => bertumpuk(o, r));
      e.classList.toggle("sembunyi", !muat);
      if (muat) kotak.push(r);
    }
    return kotak;
  };
  return { pasang, rapikan };
}
