// Lindu: merangkai peta, data BMKG, pita, kartu, pemutar gelombang, dan irisan bumi.
/* global L */

import { buatBelah } from "./belah.js";
import { buatBenang } from "./benang.js";
import { urai, uraiJejak, uraiLempeng } from "./bidang.js";
import { ambilBmkg, awasTsunami, cocokSaring, gabung, uraiSemua } from "./bmkg.js";
import { isiCara } from "./cara.js";
import { buatCari } from "./cari.js";
import { angka, lalu, lamaSingkat, magnitudo, tanggal } from "./format.js";
import { KISI } from "./gelombang.js";
import { animasi, batasi, el, kurangiGerak } from "./gerak.js";
import { buatKartu, letakGempa } from "./kartu.js";
import { buatBendera, buatNamaKota, letakTempat, muatTempat, tempatTerdekat } from "./kota.js";
import { buatNavigasi, buatPetaLeaflet, ikutiTetikus } from "./navigasi.js";
import { buatPemutar } from "./pemutar.js";
import { keY, PetaKertas } from "./peta-kertas.js";
import { buatPin } from "./pin.js";
import { buatPita } from "./pita.js";
import { busur, hitungTempuh, keKm, sejauh, tiba } from "./tempuh.js";
import { buatTitik, jariTitik, pasangGradasi, skalaTitik } from "./titik.js";

const SIMPAN_KOTA = "lindu-kota";
const JEDA_SEGAR = 120_000; // BMKG memperbarui jawabannya paling cepat 2 menit sekali
const JAUH_HITUNG = 47; // derajat; waktu tempuh hanya dihitung sampai 50 derajat
const LEBAR_BLOK = 34; // px di luar lembar peta yang masih boleh dibelah

const cari = (id) => document.getElementById(id);
const alamat = new URLSearchParams(location.search);
const keadaan = {
  gempa: [], // semua gempa dari BMKG, dari yang terlama
  pilih: null,
  saring: "semua",
  kota: null,
  tempuh: null, // hasil hitungan waktu tempuh untuk gempa yang dipilih
  menandai: null, // janji berisi tempat-tempat yang merasakan gempa itu
  diambil: 0,
  cadangan: false, // sedang memakai data tersimpan karena BMKG tidak terhubung
  lengkap: true, // ketiga daftar BMKG berhasil diambil
};

let lapis = null; // peta kertas; null kalau WebGL tidak ada
let adaWebgl = true;
let siapPeta = null;
let belah = null;

pasangGradasi();
isiCara(cari("cara"));
cari("buka-cara").addEventListener("click", () => cari("cara").showModal());

// ---------- peta ----------
// sama dengan titik pindah di css/lembar.css
const TEGAK = matchMedia("(max-width: 879px) and (min-height: 521px), (max-width: 639px)");
const terbelah = () => Boolean(belah?.aktif());

// bagian layar yang tidak tertutup lembar dan tombol
function ruang() {
  const [kop, alat] = [".kop", ".alat"].map((e) =>
    document.querySelector(e).getBoundingClientRect(),
  );
  if (TEGAK.matches) {
    const atas = (terbelah() ? kop : alat).bottom + 8;
    const isi = Number.parseFloat(getComputedStyle(cari("isi")).paddingTop);
    return { x: 8, y: atas, w: innerWidth - 16, h: Math.max(isi - atas - 12, 60) };
  }
  const bawah = cari(pemutar.terbuka() ? "pemutar" : "pita").getBoundingClientRect().top;
  const kiri = kop.right + 16;
  // di HP yang direbahkan tombolnya berderet di atas; di layar lain bertumpuk di kanan
  const berderet = alat.width > alat.height && !terbelah();
  const atas = berderet ? alat.bottom + 8 : 14;
  const kanan = berderet ? innerWidth - 10 : alat.left - 12;
  return {
    x: kiri,
    y: atas,
    w: Math.max(kanan - kiri, 160),
    h: Math.max(bawah - atas - 14, 120),
  };
}

const peta = buatPetaLeaflet("peta");
const navigasi = buatNavigasi(peta, { ruang, terkunci: terbelah });
const benang = buatBenang(peta, cari("benang"));
const titik = buatTitik(peta, (id) => pilih(id));
const bendera = buatBendera(peta);
const namaKota = buatNamaKota(peta, halangan);
ikutiTetikus(
  () => lapis,
  () => !terbelah(),
);

cari("dekat").addEventListener("click", () => navigasi.dekatkan(0.8));
cari("jauh").addEventListener("click", () => navigasi.dekatkan(-0.8));
cari("semua").addEventListener("click", () => navigasi.lihatSemua(1));
cari("putar-kiri").addEventListener("click", () => belah?.putarTombol(-1));
cari("putar-kanan").addEventListener("click", () => belah?.putarTombol(1));
cari("jejak").addEventListener("click", gantiJejak);

// kotak [kiri, atas, kanan, bawah] di layar yang tidak boleh ditimpa nama kota
function halangan() {
  const skala = skalaTitik(peta.getZoom());
  const titikGempa = gempaTampil().map((g) => {
    const { x, y } = peta.latLngToContainerPoint([g.lintang, g.bujur]);
    const r = jariTitik(g.besar) * skala + 4;
    return [x - r, y - r, x + r, y + r];
  });
  const lembar = [...document.querySelectorAll(".kop, .kartu, .pita, .pemutar, .bulat")]
    .filter((e) => e.offsetWidth) // yang disembunyikan lebarnya nol
    .map((e) => {
      const r = e.getBoundingClientRect();
      return [r.left - 4, r.top - 4, r.right + 4, r.bottom + 10];
    });
  return [...titikGempa, ...bendera.rapikan(), ...pin.kotak(), ...benang.kotak(), ...lembar];
}

// mendekat ke gempa; tempat-tempat yang merasakannya ikut terlihat
function terbangKe(g, tempat = []) {
  if (!tempat.length) {
    const lebar = TEGAK.matches ? 13 : 20;
    navigasi.arahkan([g.lintang, g.bujur], navigasi.zoomMuat(lebar, lebar * 0.62));
    return;
  }
  muatkan([g, ...tempat.map((d) => d.letak)], { lebar: 4.5, tinggi: 3.4 });
}

// menaruh semua titik di ruang kosong, dengan sisa ruang di pinggirnya
function muatkan(titikTitik, paling) {
  const [b, l] = [titikTitik.map((t) => t.bujur), titikTitik.map((t) => t.lintang)];
  const [barat, timur, selatan, utara] = [
    Math.min(...b),
    Math.max(...b),
    Math.min(...l),
    Math.max(...l),
  ];
  const lebar = Math.max((timur - barat) * 1.6, paling.lebar);
  const tinggi = Math.max((utara - selatan) * 1.7, paling.tinggi);
  navigasi.arahkan(
    [(selatan + utara) / 2, (barat + timur) / 2],
    navigasi.zoomMuat(lebar, tinggi),
    0.9,
  );
}

const keAtas = () =>
  scrollY > 40 && scrollTo({ top: 0, behavior: kurangiGerak() ? "auto" : "smooth" });

// ---------- lembar-lembar ----------
const pita = buatPita(cari("daftar"), (id, opsi) => pilih(id, opsi));
cari("mundur").addEventListener("click", () => pita.pindah(-1));
cari("maju").addEventListener("click", () => pita.pindah(1));
const kartu = buatKartu(cari("kartu"), {
  gelombang: () => (pemutar.terbuka() ? pemutar.tutup() : putarGelombang()),
  belah: gantiBelah,
  cariKota: () => bukaCari(),
});
const pemutar = buatPemutar(cari("pemutar"), { saatDetik: gambarGelombang, saatTutup: redakan });
const bukaCari = buatCari(cari("cari"), (kota) => {
  pasangKota(kota);
  if (terbelah() || !keadaan.pilih) return;
  keAtas();
  if (pemutar.terbuka())
    putarGelombang(); // ulang, supaya sampai ke kota yang baru
  else muatkan([keadaan.pilih, kota], { lebar: 3.2, tinggi: 2.4 });
});
const pin = buatPin(peta, {
  saatGeser: (letak) => {
    keadaan.kota = { nama: "pinmu", ...letak };
    perbaruiJarak();
  },
  saatLepas: async (letak) => {
    let nama = "pinmu";
    try {
      nama = tempatTerdekat(await muatTempat(), letak)?.nama ?? nama;
    } catch {
      // tanpa daftar tempat, tetap disebut "pinmu"
    }
    pasangKota({ nama, ...letak });
  },
});

const gempaTampil = () => keadaan.gempa.filter(cocokSaring[keadaan.saring]);
const KOSONG = {
  semua: "Belum ada gempa di daftar BMKG.",
  dirasakan: "Belum ada gempa yang dirasakan di daftar ini.",
  m5: "Belum ada gempa M 5 ke atas di daftar ini.",
};

function pasangDaftar() {
  const daftar = gempaTampil();
  titik.pasang(daftar);
  pita.pasang(daftar, KOSONG[keadaan.saring]);
  cari("judul-pita").textContent = `${daftar.length} gempa terkini`;
  namaKota.rapikan();
}

const tombolSaring = document.querySelectorAll("[data-saring]");
function saring(nama) {
  keadaan.saring = nama;
  for (const b of tombolSaring) b.setAttribute("aria-pressed", b.dataset.saring === nama);
  pasangDaftar();
}

for (const b of tombolSaring) {
  b.addEventListener("click", () => {
    saring(b.dataset.saring);
    const daftar = gempaTampil();
    if (daftar.length && !daftar.some((g) => g.id === keadaan.pilih?.id)) pilih(daftar.at(-1).id);
    else pita.tandai(keadaan.pilih?.id);
  });
}

// ---------- memilih gempa ----------
function pilih(id, { terbang = true, dariPita = false } = {}) {
  const g = keadaan.gempa.find((x) => x.id === id);
  if (!g) return;
  const berganti = keadaan.pilih?.id !== id;
  keadaan.pilih = g;
  if (!cocokSaring[keadaan.saring](g)) saring("semua"); // gempanya harus terlihat di pita dan peta
  titik.tandai(id);
  pita.tandai(id, !dariPita);
  // memilih gempa lain selagi bumi merapat: langsung selesaikan, lalu terbang ke sana
  if (terbelah() && (belah.merapat() || (berganti && !bisaDibelah(g)))) {
    belah.batal();
    navigasi.kunci(false);
  }
  if (berganti) {
    pemutar.tutup();
    isiKartu();
  }
  if (terbelah()) {
    if (berganti) {
      // peta di belakangnya ikut pindah, supaya saat dirapatkan sudah di tempat yang benar
      peta.setView([g.lintang, g.bujur], peta.getZoom(), { animate: false });
      lapis.gempa = g;
      belah.buka(g);
      kartu.tandaiBelah(true);
    }
  } else if (lapis) lapis.gempa = g;
  if (berganti) keadaan.menandai = tandaiDirasakan(g);
  if (terbang && !terbelah()) dekati(g);
  tulisAlamat();
}

// menunggu sebentar letak tempat yang merasakannya, supaya petanya hanya terbang sekali
async function dekati(g) {
  const tempat = await Promise.race([keadaan.menandai, new Promise((r) => setTimeout(r, 450))]);
  if (keadaan.pilih === g && !terbelah() && !pemutar.terbuka()) terbangKe(g, tempat);
}

// data tersimpan atau yang tidak lengkap belum tentu memuat gempa terbaru
const yangTerbaru = () =>
  keadaan.pilih === keadaan.gempa.at(-1) && keadaan.lengkap && !keadaan.cadangan;

function isiKartu() {
  const g = keadaan.pilih;
  kartu.isi(g, { bisaBelah: bisaDibelah(g), terbaru: yangTerbaru() });
  perbaruiJarak();
}

// menancapkan bendera MMI; mengembalikan tempat-tempat yang letaknya ketemu
async function tandaiDirasakan(g) {
  bendera.pasang([]);
  if (!g.dirasakan.length) return [];
  try {
    const semua = await muatTempat();
    if (keadaan.pilih !== g) return [];
    const tempat = g.dirasakan
      .map((d) => ({ ...d, letak: letakTempat(semua, d.tempat, g) }))
      .filter((d) => d.letak);
    bendera.pasang(tempat);
    namaKota.rapikan();
    return tempat;
  } catch {
    return []; // tanpa daftar tempat, kartu tetap menyebut nama-namanya
  }
}

function tulisAlamat() {
  const g = keadaan.pilih;
  const q = new URLSearchParams();
  if (g && g !== keadaan.gempa.at(-1)) q.set("gempa", g.id);
  if (terbelah() && !belah.merapat()) q.set("belah", "1");
  const teks = q.toString();
  history.replaceState(null, "", teks ? `?${teks}` : location.pathname);
  if (g) document.title = `M ${magnitudo(g.besar)} ${letakGempa(g)} | Lindu`;
}

// ---------- jarak dari kotamu ----------
function pasangKota(kota) {
  keadaan.kota = kota;
  try {
    localStorage.setItem(SIMPAN_KOTA, JSON.stringify(kota));
  } catch {
    // penyimpanan dimatikan: cukup diingat selama halaman terbuka
  }
  pin.taruh(kota);
  perbaruiJarak();
  namaKota.sembunyikan(kota.nama);
}

function kotaTersimpan() {
  try {
    const k = JSON.parse(localStorage.getItem(SIMPAN_KOTA));
    const wajar =
      Math.abs(k?.lintang) <= 85 && Math.abs(k?.bujur) <= 180 && typeof k?.nama === "string";
    return wajar ? { nama: k.nama.slice(0, 40), lintang: k.lintang, bujur: k.bujur } : null;
  } catch {
    return null;
  }
}

async function perbaruiJarak() {
  const { pilih: g, kota } = keadaan;
  if (!terbelah()) benang.tarik(g, kota);
  if (!g) return;
  if (!kota) {
    kartu.isiKota(null);
    return;
  }
  pin.hadap(g);
  const derajat = busur(g, kota);
  const dasar = { nama: kota.nama, km: keKm(derajat) };
  if (derajat > JAUH_HITUNG) {
    kartu.isiKota({ ...dasar, kejauhan: true });
    return;
  }
  if (keadaan.tempuh?.id === g.id) {
    const waktu = tiba(keadaan.tempuh.isi, derajat);
    kartu.isiKota({ ...dasar, ...waktu });
    if (pemutar.terbuka() && !terbelah()) {
      pemutar.tandaiKota(waktu);
      taruhMukaGelombang(pemutar.detik());
    }
    return;
  }
  kartu.isiKota(dasar);
  if (await siapkanTempuh(g)) perbaruiJarak();
}

// menghitung waktu tempuh untuk gempa ini; false kalau sementara itu pilihannya berganti
async function siapkanTempuh(g) {
  const isi = await hitungTempuh(g.dalam);
  if (keadaan.pilih !== g) return false;
  keadaan.tempuh = { id: g.id, isi };
  return true;
}

// ---------- gelombang ----------
async function putarGelombang() {
  const { pilih: g, kota } = keadaan;
  if (!g || !(await siapkanTempuh(g))) return;
  const { isi } = keadaan.tempuh;
  if (lapis) {
    lapis.pasangTempuh(isi.p, isi.s, KISI.lebar, KISI.dalam);
    lapis.kuat = batasi(2 + (g.besar - 3) * 2.2, 2.5, 11);
  }
  for (const k of namaKota.daftar) k.tiba = tiba(isi, busur(g, k));
  document.body.classList.add("bergelombang");
  kartu.tandaiGelombang(true);
  namaKota.rapikan(54); // sisakan tempat untuk jam tibanya

  const jauhKota = kota ? busur(g, kota) : 0;
  if (terbelah()) {
    // cukup sampai gelombang S lewat di tepi irisan
    pemutar.buka(bulatkan(tiba(isi, keDerajat(belah.jariKm()) * 1.15).s));
  } else {
    const jauh = batasi(jauhKota * 1.12, 8, JAUH_HITUNG);
    pemutar.buka(bulatkan(tiba(isi, jauh).s));
    if (kota && jauhKota <= JAUH_HITUNG) pemutar.tandaiKota(tiba(isi, jauhKota));
    if (kota && jauhKota < 30) muatkan([g, kota], { lebar: 5, tinggi: 4 });
    else navigasi.arahkan([g.lintang, g.bujur], navigasi.zoomMuat(15, 11), 0.8);
  }
  pemutar.putar();
  if (TEGAK.matches) keAtas();
  else pemutar.tombol.focus({ preventScroll: true });
}

const bulatkan = (detik) => Math.max(Math.ceil(detik / 10) * 10, 20);
const keDerajat = (km) => km / 111.195;

// dipanggil pemutar tiap kali waktunya berubah; mengembalikan jarak tempuh (km)
function gambarGelombang(detik) {
  const { tempuh } = keadaan;
  if (!tempuh) return null;
  if (lapis) {
    lapis.detik = detik;
    lapis.gambar();
    if (pemutar.berjalan()) lapis.catatLaju(performance.now());
  }
  for (const k of namaKota.daftar) {
    const tahap = detik >= k.tiba.s ? "s" : detik >= k.tiba.p ? "p" : "";
    if (k.tahap === tahap) continue;
    k.tahap = tahap;
    k.e.dataset.tahap = tahap;
    k.pil.textContent = tahap ? `${tahap.toUpperCase()} ${lamaSingkat(k.tiba[tahap])}` : "";
  }
  taruhMukaGelombang(detik);
  return { p: keKm(sejauh(tempuh.isi.p, detik)), s: keKm(sejauh(tempuh.isi.s, detik)) };
}

function taruhMukaGelombang(detik) {
  const { pilih: g, kota, tempuh } = keadaan;
  const jauh = [sejauh(tempuh.isi.p, detik), sejauh(tempuh.isi.s, detik)];
  if (terbelah()) {
    benang.taruhKeping(jauh.map((d) => (d > 0 ? belah.diBibir(keKm(d)) : null)));
    return;
  }
  benang.taruhKeping(benang.diPeta(g, kota, jauh));
  if (!lapis) benang.gambarCincin(g, jauh);
}

function redakan(fokus) {
  document.body.classList.remove("bergelombang");
  kartu.tandaiGelombang(false);
  if (lapis) {
    lapis.detik = -1;
    lapis.gambar();
  }
  benang.bersihkan();
  for (const k of namaKota.daftar) {
    k.tahap = "";
    delete k.e.dataset.tahap;
    k.pil.textContent = "";
  }
  namaKota.rapikan(0);
  if (fokus) document.querySelector(".utama").focus({ preventScroll: true });
}

peta.on("move resize", () => {
  if (terbelah()) return;
  benang.tarik(keadaan.pilih, keadaan.kota);
  if (pemutar.terbuka()) taruhMukaGelombang(pemutar.detik());
});

// ---------- belah bumi ----------
let tambahan = null;
function muatTambahan() {
  tambahan ??= Promise.all([ambilBerkas("data/lempeng.bin"), ambilBerkas("data/jejak.bin")])
    .then(async ([a, b]) => {
      lapis.pasangLempeng(await uraiLempeng(a));
      lapis.pasangJejak(await uraiJejak(b, keY));
    })
    .catch((e) => {
      tambahan = null;
      throw e;
    });
  return tambahan;
}

async function ambilBerkas(nama) {
  const jawaban = await fetch(nama);
  if (!jawaban.ok) throw new Error(`${nama} menjawab ${jawaban.status}`);
  return jawaban.arrayBuffer();
}

// menunggu peta dan data tambahannya; false kalau tidak bisa
async function siapkanIrisan() {
  await siapPeta;
  if (!lapis) return false;
  try {
    await muatTambahan();
    return Boolean(lapis);
  } catch {
    kabari("Data tambahannya gagal dimuat. Periksa internetmu, lalu coba lagi.");
    return false;
  }
}

const bisaDibelah = (g) => {
  if (!adaWebgl) return false;
  const [y, b] = [keY(g.lintang), g.bujur];
  const tepi = LEBAR_BLOK / 10;
  return b > 84 + tepi && b < 152 - tepi && y > keY(-24) + tepi && y < keY(20) - tepi;
};

async function gantiBelah() {
  if (terbelah() && !belah.merapat()) await rapatkan();
  else await belahDiGempa();
}

async function belahDiGempa() {
  const g = keadaan.pilih;
  if (!g || !bisaDibelah(g) || !(await siapkanIrisan())) return;
  if (keadaan.pilih !== g || (terbelah() && !belah.merapat())) return;
  belah ??= buatBelah({
    peta,
    lapis,
    irisan: cari("irisan"),
    benang: cari("benang"),
    cerita: cari("cerita"),
    kota: namaKota.daftar,
    ruang,
    saatBerubah: () => pemutar.terbuka() && taruhMukaGelombang(pemutar.detik()),
  });
  pemutar.tutup();
  navigasi.kunci(true);
  kartu.tandaiBelah(true);
  benang.tarik(null);
  keAtas();
  lapis.gempa = g;
  const selesai = belah.buka(g);
  tulisAlamat();
  await selesai;
}

async function rapatkan() {
  pemutar.tutup();
  kartu.tandaiBelah(false);
  const selesai = belah.tutup();
  tulisAlamat();
  if (!(await selesai)) return; // keburu dibelah lagi
  navigasi.kunci(false);
  lapis.gempa = keadaan.pilih;
  benang.tarik(keadaan.pilih, keadaan.kota);
}

async function gantiJejak() {
  if (!(await siapkanIrisan())) return;
  lapis.jejakTampak = !lapis.jejakTampak;
  cari("jejak").setAttribute("aria-pressed", lapis.jejakTampak);
  lapis.gambar();
  cari("legenda").replaceChildren(
    ...(lapis.jejakTampak
      ? [
          el("b", {}, `${angka(lapis.banyakJejak())} gempa M 5 ke atas`),
          el("span", { class: "tangga" }, "dangkal", el("i"), "dalam"),
        ]
      : []),
  );
}

// ---------- kabar dan kesegaran data ----------
let tundaKabar = 0;
// kabar biasa hilang sendiri; peringatan menunggu ditutup
function kabari(teks, { tombol = "", awas = false } = {}) {
  const k = cari("kabar");
  k.replaceChildren(el("span", {}, teks), tombol);
  k.classList.toggle("awas", awas);
  k.classList.add("tampak");
  clearTimeout(tundaKabar);
  if (!awas) tundaKabar = setTimeout(tutupKabar, tombol ? 14_000 : 6000);
}
const tutupKabar = () => cari("kabar").classList.remove("tampak");

function tulisSegar() {
  const s = cari("segar");
  const cobaLagi = () => {
    const onclick = () => {
      s.textContent = "Menghubungi BMKG lagi";
      segarkan();
    };
    return el("button", { type: "button", class: "tautan", onclick }, "Coba lagi");
  };
  if (!keadaan.gempa.length) {
    s.replaceChildren("Data gempa gagal dimuat. Periksa internetmu. ", cobaLagi());
  } else if (keadaan.cadangan) {
    const [, hari] = tanggal(keadaan.diambil).split(", ");
    s.replaceChildren(`BMKG tidak terhubung, ini data ${hari}. `, cobaLagi());
  } else {
    s.textContent = keadaan.lengkap
      ? `Gempa terkini di Indonesia, data BMKG ${lalu(keadaan.diambil).toLowerCase()}`
      : "Gempa terkini di Indonesia, sebagian data BMKG belum masuk";
  }
  kartu.segarkanWaktu(yangTerbaru());
}

async function segarkan() {
  // BMKG yang lama menjawab tidak boleh membuat halaman kosong
  const lambat = setTimeout(async () => {
    if (keadaan.gempa.length) return;
    await pakaiCadangan();
    tampilkan();
  }, 4000);
  try {
    const sebagian = (data) => {
      terima(data);
      tampilkan();
    };
    terima(await ambilBmkg({ sebagian }));
  } catch {
    if (!keadaan.gempa.length) await pakaiCadangan();
  }
  clearTimeout(lambat);
  await tampilkan();
}

async function tampilkan() {
  tulisSegar();
  if (keadaan.gempa.length && !keadaan.pilih) await bukaAwal();
}

async function pakaiCadangan() {
  try {
    const { isi, diambil } = JSON.parse(
      new TextDecoder().decode(await ambilBerkas("data/cadangan.json")),
    );
    if (keadaan.gempa.length) return; // sementara itu BMKG sudah menjawab
    Object.assign(keadaan, {
      gempa: uraiSemua(isi),
      diambil: Date.parse(diambil),
      cadangan: true,
    });
    pasangDaftar();
  } catch {
    // data tersimpannya pun tidak terambil: tulisSegar() menawarkan coba lagi
  }
}

function terima({ gempa: masuk, lengkap }) {
  const { gempa: semula, pilih: terpilih } = keadaan;
  // gempa yang sedang dilihat tidak hilang walau sudah keluar dari daftar BMKG;
  // kalau ada daftar yang gagal diambil, semua yang sudah ada dipertahankan
  const gempa = gabung([...masuk, ...semula.filter((g) => !lengkap || g === terpilih)]);
  Object.assign(keadaan, { gempa, lengkap, diambil: Date.now(), cadangan: false });
  pasangDaftar();
  if (!terpilih) return;
  const di = gempa.findIndex((g) => g.id === terpilih.id);
  const isi = (g) => JSON.stringify({ ...g, asal: null }); // daftar asalnya boleh berganti
  if (isi(gempa[di]) === isi(terpilih)) gempa[di] = terpilih;
  else {
    // BMKG kadang memperbarui magnitudo, kedalaman, atau keterangannya
    keadaan.pilih = keadaan.tempuh = null;
    pilih(terpilih.id, { terbang: false });
  }
  tulisAlamat(); // yang terbaru bisa sudah berganti
  const baru = gempa.at(-1);
  if (baru.waktu > semula.at(-1).waktu) kabariGempaBaru(baru);
}

function kabariGempaBaru(g) {
  const lihat = el("button", { type: "button", class: "tautan" }, "Lihat");
  lihat.addEventListener("click", () => {
    tutupKabar();
    keAtas();
    pilih(g.id);
  });
  const awas = awasTsunami(g.potensi);
  const awal = awas ? "Peringatan tsunami dari BMKG" : "Gempa baru";
  kabari(`${awal}: M ${magnitudo(g.besar)}, ${g.wilayah.teks}`, { tombol: lihat, awas });
}

// ---------- mulai ----------
async function pasangPeta() {
  const bidang = await urai(await ambilBerkas("data/peta.bin"));
  const baru = new PetaKertas(bidang, { saatHilang: tanpaWebgl });
  baru.kamera.susun = kurangiGerak() ? 16 : 0;
  try {
    baru.addTo(peta);
  } catch (e) {
    baru.remove(); // kalau tidak, Leaflet tetap menyuruhnya menggambar
    throw e;
  }
  baru.gempa = keadaan.pilih;
  lapis = baru;
  if (kurangiGerak()) return;
  // lembar kertas turun satu per satu, dari palung sampai puncak gunung
  await animasi(1500, (f) => {
    baru.kamera.susun = f * 16;
    baru.gambar();
  }).selesai;
}

// peta diganti gambar biasa; gelombang tetap bisa diputar, bumi tidak bisa dibelah
function tanpaWebgl(sebab) {
  console.warn("Peta kertas diganti gambar biasa:", sebab.message);
  if (terbelah()) {
    belah.batal();
    navigasi.kunci(false);
  }
  lapis?.remove();
  lapis = null;
  adaWebgl = false;
  document.body.classList.add("tanpa-webgl");
  L.imageOverlay(
    "data/peta.webp",
    [
      [-24, 84],
      [20, 152],
    ],
    { className: "gambar-peta" },
  ).addTo(peta);
  if (!keadaan.pilih) return;
  pemutar.tutup();
  isiKartu();
  tulisAlamat();
}

// dipanggil sekali, begitu ada data gempa
async function bukaAwal() {
  document.body.classList.remove("memuat");
  const kota = kotaTersimpan();
  if (kota) pasangKota(kota);

  const minta = alamat.get("gempa");
  const diminta = keadaan.gempa.find((g) => g.id === minta);
  const mintaBelah = alamat.get("belah") === "1";
  if (minta && !diminta) kabari("Gempa di tautan itu sudah tidak ada di daftar BMKG.");
  // kartu diisi begitu datanya datang; peta baru mendekat setelah lembarnya tersusun
  const awal = diminta ?? keadaan.gempa.at(-1);
  pilih(awal.id, { terbang: false });
  await siapPeta;
  if (keadaan.pilih?.id !== awal.id || terbelah()) return;
  // di layar lebar seluruh Indonesia terlihat dulu; di HP langsung mendekat
  if (diminta || TEGAK.matches) await dekati(keadaan.pilih);
  if (mintaBelah) await belahDiGempa();
}

async function mulai() {
  navigasi.lihatSemua(0);
  siapPeta = pasangPeta().catch(tanpaWebgl);
  await segarkan();
  document.documentElement.dataset.siap = "";

  setInterval(() => {
    tulisSegar();
    if (keadaan.gempa.length) pasangDaftar(); // "Hari ini" bisa sudah jadi "Kemarin"
  }, 30_000);
  setInterval(() => document.visibilityState === "visible" && segarkan(), JEDA_SEGAR);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Date.now() - keadaan.diambil > JEDA_SEGAR)
      segarkan();
  });
}

addEventListener("resize", () => terbelah() && belah.ukurUlang());
// HP direbahkan atau ditegakkan: ruang petanya pindah, jadi gempanya ditaruh di tengah lagi
TEGAK.addEventListener("change", () => {
  if (terbelah() || !keadaan.pilih) return;
  peta.invalidateSize({ pan: false });
  if (pemutar.terbuka()) putarGelombang();
  else dekati(keadaan.pilih);
});
// tinggi kop dan lembar bawah bisa berubah; kartu dan tombol peta menyesuaikan
const ukurLembar = new ResizeObserver((daftar) => {
  for (const { target } of daftar) {
    if (!target.offsetHeight) continue; // sedang disembunyikan
    const nama = target.matches(".kop") ? "--kop" : "--bawah";
    document.documentElement.style.setProperty(nama, `${target.offsetHeight}px`);
  }
});
for (const e of document.querySelectorAll(".kop, .pita, .pemutar")) ukurLembar.observe(e);
mulai();

// dipakai saat menguji
export const dalaman = {
  peta,
  keadaan,
  get lapis() {
    return lapis;
  },
};
