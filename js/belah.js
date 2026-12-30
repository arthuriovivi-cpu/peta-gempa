// Membelah bumi tepat di pusat gempa: kamera dimiringkan, separuh depan disingkirkan.

import { angka } from "./format.js";
import { animasi, batasi, campur, el, kurangiGerak, lembut } from "./gerak.js";
import { keLintang, keY, kmPerDerajat } from "./peta-kertas.js";
import { jariTitik, lubang } from "./titik.js";

const DERAJAT = Math.PI / 180;
const LEMBAR_BAWAH = 11; // tebal tumpukan peta, dalam lembar
// garis kedalaman yang ditulis, tergantung sedalam apa irisannya
const garisUntuk = (dalam) =>
  dalam > 400 ? [100, 200, 410, 660] : dalam > 200 ? [35, 100, 200] : [10, 35, 100];
const NAMA_LAPIS = [
  ["Kerak", 0, 35],
  ["Mantel atas", 35, 410],
  ["Zona transisi", 410, 660],
  ["Mantel bawah", 660, 2900],
];

export function namaLempeng(lapis, bujur, lintang) {
  if (lapis === 0) return "Lempeng Indo-Australia";
  if (lapis === 1) return "Lempeng Laut Maluku";
  if (lapis === 2) return "Lempeng Laut Filipina";
  if (lintang > 11) return "Lempeng Laut Cina Selatan";
  if (bujur < 127) return "Lempeng Laut Sulawesi";
  if (bujur < 143.5 && lintang > -6) return "Lempeng Pasifik";
  return "Lempeng Laut Solomon";
}

export function buatBelah({ peta, lapis, irisan, benang, cerita, kota, ruang, saatBerubah }) {
  const k = lapis.kamera;
  let gempa = null;
  let nyala = false; // bumi sedang terbelah, termasuk selama membuka dan merapat
  let merapat = false;
  let membuka = false; // selama ini bumi belum boleh diputar, supaya bukanya tidak berhenti di tengah
  let gerakan = null;
  let akhir = null; // keadaan kamera saat terbelah penuh
  const label = {};
  const sumur = el("line", { class: "sumur" });

  const pxKm = () => k.skala / (kmPerDerajat * Math.cos(gempa.lintang * DERAJAT));
  // selama potongannya masih memanjang ke bawah, tulisan yang belum sampai jangan muncul dulu
  const sudahSampai = (km) => -LEMBAR_BAWAH * k.tebal - km * pxKm() > k.alas + 3;

  // letak gempa terhadap lempeng terdekat: jauh (km) negatif berarti di atasnya
  const terdekat = (g) => {
    let hasil = null;
    const y = keY(g.lintang);
    lapis.lempeng(g.bujur, y).forEach((s, n) => {
      if (s.tebal < 40) return;
      const e = 0.2;
      const km = kmPerDerajat * Math.cos(g.lintang * DERAJAT) * 2 * e;
      const gx =
        (lapis.lempeng(g.bujur + e, y)[n].dalam - lapis.lempeng(g.bujur - e, y)[n].dalam) / km;
      const gy =
        (lapis.lempeng(g.bujur, y + e)[n].dalam - lapis.lempeng(g.bujur, y - e)[n].dalam) / km;
      const jauh = (g.dalam - s.dalam) / Math.hypot(1, gx, gy);
      const nilai = jauh < 0 ? -jauh : Math.max(jauh - 72, 0);
      if (!hasil || nilai < hasil.nilai)
        hasil = { n, nilai, jauh, nama: namaLempeng(n, g.bujur, g.lintang) };
    });
    return hasil;
  };

  // arah irisan: searah kemiringan lempeng, supaya terlihat menyusup
  const arahTerbaik = () => {
    const x = gempa.bujur;
    const y = keY(gempa.lintang);
    let terbaik = [0.3, 0, 0];
    for (let n = 0; n < 4; n++) {
      const di = lapis.lempeng(x, y)[n];
      if (di.tebal < 30) continue;
      const e = 0.35;
      const gx = lapis.lempeng(x + e, y)[n].dalam - lapis.lempeng(x - e, y)[n].dalam;
      const gy = lapis.lempeng(x, y + e)[n].dalam - lapis.lempeng(x, y - e)[n].dalam;
      const curam = Math.hypot(gx, gy);
      const dekat = curam / (1 + Math.abs(di.dalam - gempa.dalam) / 60);
      if (dekat > terbaik[0]) terbaik = [dekat, gx, gy];
    }
    if (!terbaik[1] && !terbaik[2]) return 0.2;
    const sudut = Math.atan2(terbaik[2], terbaik[1]);
    return sudut > Math.PI / 2 ? sudut - Math.PI : sudut < -Math.PI / 2 ? sudut + Math.PI : sudut;
  };

  const susun = () => {
    const r = ruang();
    r.h -= cerita.offsetHeight + 12; // tempat keterangan di bawahnya
    const dalam = batasi(gempa.dalam * 1.24, 130, 860);
    const miring = 63 * DERAJAT;
    const tebal = batasi(r.h / 150, 2.6, 5);
    const jari = Math.min(r.w * 0.485, r.h * 0.95);
    const muka = Math.min(
      (r.h * 0.94 - jari * Math.cos(miring) * 0.86) / Math.sin(miring) - LEMBAR_BAWAH * tebal,
      r.h * 0.6,
    );
    const skala = (muka / dalam) * kmPerDerajat * Math.cos(gempa.lintang * DERAJAT);
    const tinggi =
      jari * Math.cos(miring) * 0.86 + (muka + LEMBAR_BAWAH * tebal) * Math.sin(miring) * 0.9;
    return {
      miring,
      putar: arahTerbaik(),
      skala,
      tebal,
      jari,
      pisau: 0,
      langit: 1,
      geserX: 0,
      geserY: 0,
      alas: -(muka + LEMBAR_BAWAH * tebal),
      bidikX: r.x + r.w / 2,
      bidikY: r.y + (r.h - tinggi) / 2 + jari * Math.cos(miring) * 0.86,
      dalam,
      r,
      tombol: [...document.querySelectorAll(".alat button")]
        .map((e) => e.getBoundingClientRect())
        .filter((e) => e.width)
        .map((e) => [e.left - 4, e.top - 4, e.right + 4, e.bottom + 10]),
    };
  };

  const datar = () => {
    const { x: w, y: h } = peta.getSize();
    const p = peta.latLngToContainerPoint([gempa.lintang, gempa.bujur]);
    const jauh = Math.hypot(w, h) * 1.2;
    return {
      miring: 0,
      putar: 0,
      skala: (256 * 2 ** peta.getZoom()) / 360,
      tebal: 4.5,
      jari: jauh,
      pisau: -jauh,
      geserX: w / 2 - p.x,
      geserY: p.y - h / 2,
      bidikX: p.x,
      bidikY: p.y,
      alas: 0,
      langit: 0,
    };
  };

  const pakai = (a, b, f) => {
    for (const n of Object.keys(a)) {
      if (!(n in b) || typeof a[n] !== "number") continue;
      k[n] = n === "skala" ? a[n] * (b[n] / a[n]) ** f : campur(a[n], b[n], f);
    }
  };

  const buatLabel = () => {
    irisan.replaceChildren();
    const buat = (kelas, ...isi) => {
      const e = el("div", { class: kelas }, ...isi);
      irisan.append(e);
      return e;
    };
    label.inti = buat("inti");
    label.inti.innerHTML = lubang(gempa.besar, gempa.dalam, batasi(jariTitik(gempa.besar), 9, 26));
    label.inti.append(el("b", {}, `${angka(gempa.dalam)} km`));
    label.garis = garisUntuk(akhir.dalam)
      .filter((d) => d < akhir.dalam * 0.97)
      .map((d) => [d, buat("garis-dalam", el("span", {}, `${d} km`))]);
    label.nama = NAMA_LAPIS.map(([n, a, b]) => [a, b, buat("nama-lapis", el("span", {}, n))]);
    label.lempeng = [0, 1, 2, 3].map(() => buat("nama-lempeng", el("span")));
    label.utara = buat("utara", el("span", {}, "Utara"));
    label.kota = kota.map((t) => [t, buat("kota", el("div", {}, el("i"), el("b", {}, t.nama)))]);
  };

  const letakkan = (e, titik, tampil = true) => {
    e.hidden = !tampil;
    if (tampil) e.style.transform = `translate(${titik[0].toFixed(1)}px,${titik[1].toFixed(1)}px)`;
  };

  // nama tiap lempeng ditulis di atas pitanya, di bagian yang tebal dan paling lurus
  const taruhNamaLempeng = (diMuka) => {
    const separuh = 70; // setengah panjang tulisannya
    const arah = [Math.cos(k.putar), Math.sin(k.putar)];
    const skalaKm = pxKm();
    const di = (u) => [
      gempa.bujur + (arah[0] * u) / k.skala,
      keY(gempa.lintang) + (arah[1] * u) / k.skala,
    ];
    const terbaik = [];
    for (let u = -k.jari + separuh + 76; u <= k.jari * 0.95 - separuh; u += 12) {
      const [kiri, tengah, kanan] = [u - separuh, u, u + separuh].map((v) =>
        lapis.lempeng(...di(v)),
      );
      tengah.forEach((s, n) => {
        if (Math.min(s.tebal, kiri[n].tebal, kanan[n].tebal) < 66 || s.dalam + 60 > akhir.dalam)
          return;
        const naik = (kanan[n].dalam - kiri[n].dalam) * skalaKm;
        const lengkung = Math.abs(kanan[n].dalam + kiri[n].dalam - 2 * s.dalam) * skalaKm;
        const jauhInti = Math.hypot(u, (s.dalam + 36 - gempa.dalam) * skalaKm);
        if (jauhInti < separuh + 24 || lengkung > 9 || Math.abs(naik) > separuh * 2) return;
        const nilai =
          Math.min(jauhInti, 200) * 0.2 -
          Math.abs(naik) * 0.35 -
          lengkung * 3 +
          Math.min(s.dalam * skalaKm, 60) * 0.5;
        if (nilai <= (terbaik[n]?.nilai ?? -Infinity)) return;
        terbaik[n] = { nilai, u, naik, km: s.dalam + 36 / Math.cos(Math.atan2(naik, separuh * 2)) };
      });
    }
    label.lempeng.forEach((e, n) => {
      const t = terbaik[n];
      e.hidden = !t || !sudahSampai(t.km);
      if (e.hidden) return;
      const miring = t.naik / skalaKm / 2;
      const [a, b] = [diMuka(t.u - separuh, t.km - miring), diMuka(t.u + separuh, t.km + miring)];
      const [bujur, y] = di(t.u);
      e.firstChild.textContent = namaLempeng(n, bujur, keLintang(y));
      const putar = Math.atan2(b[1] - a[1], b[0] - a[0]);
      e.style.transform = `translate(${(a[0] + b[0]) / 2}px,${(a[1] + b[1]) / 2}px) rotate(${putar}rad)`;
    });
  };

  // nama lapisan bumi ditulis di pinggir kanan, digeser ke kiri kalau di situ ada lempeng
  const taruhNamaLapis = (diMuka, inti) => {
    const arah = [Math.cos(k.putar), Math.sin(k.putar)];
    const [x0, y0] = [gempa.bujur, keY(gempa.lintang)];
    const adaLempeng = (u, km) =>
      lapis
        .lempeng(x0 + (arah[0] * u) / k.skala, y0 + (arah[1] * u) / k.skala)
        .some((s) => s.tebal > 15 && km > s.dalam - 14 && km < s.dalam + 86);
    for (const [a, b, e] of label.nama) {
      const km = (a + Math.min(b, akhir.dalam)) / 2;
      let tempat = null;
      for (const f of k.jari > 230 && a < akhir.dalam ? [0.96, 0.72, 0.48, -0.3] : []) {
        const u = k.jari * f;
        const tinggi = diMuka(u, Math.min(b, akhir.dalam))[1] - diMuka(u, a)[1];
        const [x, y] = diMuka(u, km);
        const kenaInti = x > inti[0] - 30 && x - 90 < inti[0] + 110 && Math.abs(y - inti[1]) < 30;
        if (tinggi < 17 || kenaInti || !sudahSampai(km)) continue;
        if (adaLempeng(u, km) || adaLempeng(u - 80, km)) continue;
        tempat = [x, y];
        break;
      }
      letakkan(e, tempat, Boolean(tempat));
    }
  };

  const perbarui = () => {
    if (!nyala || !gempa) return;
    const c = lapis.hitungKamera();
    const arah = [Math.cos(k.putar), Math.sin(k.putar)];
    const skalaKm = pxKm();
    const zPeta = -LEMBAR_BAWAH * k.tebal;
    const diMuka = (u, km) => lapis.keLayar(c, [arah[0] * u, arah[1] * u, zPeta - km * skalaKm]);
    const siap = k.miring > 0.6 && k.pisau > -30 && !merapat;
    irisan.classList.toggle("tampak", siap);
    cerita.classList.toggle("tampak", siap);

    const inti = diMuka(0, gempa.dalam);
    letakkan(label.inti, inti, sudahSampai(gempa.dalam));
    const alas = lapis.keLayar(c, [0, 0, k.alas]);
    cerita.style.transform = `translate(${akhir.bidikX}px,${Math.min(alas[1] + 14, akhir.r.y + akhir.r.h + 6)}px) translateX(-50%)`;
    const atas = lapis.keLayar(c, [0, 0, 0]);
    if (siap && sudahSampai(gempa.dalam)) {
      const ujung = { x1: atas[0], y1: atas[1], x2: inti[0], y2: inti[1] };
      for (const [n, v] of Object.entries(ujung)) sumur.setAttribute(n, v);
      if (!sumur.isConnected) benang.append(sumur);
    } else sumur.remove();

    let bawah = -99;
    for (const [d, e] of label.garis) {
      const p = diMuka(-k.jari * 0.985, d);
      const muat = p[1] - bawah > 17 && sudahSampai(d);
      if (muat) bawah = p[1];
      letakkan(e, p, muat);
    }
    taruhNamaLempeng(diMuka);
    taruhNamaLapis(diMuka, inti);

    const potong = [Math.sin(k.putar), -Math.cos(k.putar)];
    // tulisan "Utara" ada di garis utara, digeser ke dalam kalau tertutup tombol
    const kotak = [...akhir.tombol];
    const kosong = (r) =>
      kotak.every((o) => r[2] < o[0] || r[0] > o[2] || r[3] < o[1] || r[1] > o[3]);
    let utara = null;
    for (const f of -potong[1] > 0.12 ? [0.93, 0.78, 0.62, 0.45] : []) {
      const [x, y] = lapis.keLayar(c, [0, k.jari * f, 0]);
      const r = [x - 34, y - 12, x + 34, y + 12];
      if (r[2] > innerWidth || !kosong(r)) continue;
      utara = [x, y];
      kotak.push(r);
      break;
    }
    letakkan(label.utara, utara, Boolean(utara));

    for (const [t, e] of label.kota) {
      const x = (t.bujur - gempa.bujur) * k.skala;
      const y = (keY(t.lintang) - keY(gempa.lintang)) * k.skala;
      const v = -(x * potong[0] + y * potong[1]);
      let muat = v > 4 && Math.hypot(x, y) < k.jari * 0.95;
      let p = null;
      if (muat) {
        p = lapis.keLayar(c, [x, y, 0]);
        const r = [p[0] - 6, p[1] - 10, p[0] + t.lebar, p[1] + 10];
        muat = r[2] < innerWidth && kosong(r);
        if (muat) kotak.push(r);
      }
      letakkan(e, p, muat);
    }
    saatBerubah();
  };

  const gerakkan = async (dari, ke, ms) => {
    gerakan?.henti();
    const ini = animasi(
      kurangiGerak() ? 0 : ms,
      (f) => {
        pakai(dari, ke, f);
        lapis.gambar();
        lapis.catatLaju(performance.now());
        perbarui();
      },
      lembut,
    );
    gerakan = ini;
    return ini.selesai;
  };

  const buka = async (g) => {
    const dari = !nyala ? "datar" : gempa !== g ? "ganti" : "lanjut";
    gempa = g;
    nyala = membuka = true;
    merapat = false;
    document.body.dataset.mode = "belah"; // dulu, karena ukuran ruangnya ikut berubah
    cerita.replaceChildren(
      ...ceritakan(g),
      el("small", {}, "Titik putih: gempa M 5 ke atas sejak 1970. Seret untuk memutar."),
    );
    akhir = susun();
    buatLabel();
    k.belah = 1;
    const [mulai, ms] = {
      datar: [datar(), 1500],
      ganti: [{ ...akhir, jari: akhir.jari * 0.8, alas: akhir.alas * 0.25 }, 700],
      lanjut: [{ ...k }, 1000],
    }[dari];
    if (await gerakkan(mulai, akhir, ms)) membuka = false;
  };

  const batal = () => {
    lepas();
    gerakan?.henti();
    nyala = merapat = membuka = false;
    irisan.classList.remove("tampak");
    cerita.classList.remove("tampak");
    cerita.textContent = "";
    sumur.remove();
    Object.assign(k, {
      belah: 0,
      langit: 0,
      geserX: 0,
      geserY: 0,
      miring: 0,
      putar: 0,
      tebal: 4.5,
    });
    delete document.body.dataset.mode;
  };

  // true kalau benar-benar sampai rapat, false kalau keburu dibelah lagi
  const tutup = async () => {
    if (!nyala) return true;
    lepas();
    merapat = true;
    membuka = false;
    delete document.body.dataset.mode;
    if (!(await gerakkan({ ...k }, datar(), 1000)) || !merapat) return false;
    batal();
    lapis.gambar();
    return true;
  };

  // menyeret layar memutar bumi yang terbelah
  const wadah = peta.getContainer();
  let tarik = null;
  wadah.addEventListener(
    "pointerdown",
    (e) => {
      if (!nyala || merapat || !e.isPrimary || (e.pointerType === "mouse" && e.button)) return;
      e.stopPropagation();
      e.preventDefault();
      if (membuka) return;
      gerakan?.henti();
      tarik = { id: e.pointerId, x: e.clientX, y: e.clientY, putar: k.putar, miring: k.miring };
      wadah.classList.add("memutar");
    },
    { capture: true },
  );
  addEventListener("pointermove", (e) => {
    if (!tarik || e.pointerId !== tarik.id) return;
    k.putar = tarik.putar - (e.clientX - tarik.x) * 0.006;
    k.miring = batasi(tarik.miring - (e.clientY - tarik.y) * 0.004, 0.72, 1.36);
    lapis.gambar();
    perbarui();
  });
  const lepas = (e) => {
    if (!tarik || (e && e.pointerId !== tarik.id)) return;
    tarik = null;
    wadah.classList.remove("memutar");
  };
  addEventListener("pointerup", lepas);
  addEventListener("pointercancel", lepas);

  const putarTombol = (arah) => {
    if (merapat || membuka) return;
    const dari = { putar: k.putar };
    gerakkan(dari, { putar: k.putar + arah * 0.35 }, 350);
  };

  // ukuran layar berubah; di HP ini juga terjadi saat bilah alamatnya muncul atau hilang
  const ukurUlang = () => {
    if (!nyala || merapat) return;
    const { putar, miring } = k;
    akhir = susun();
    buatLabel();
    if (membuka) {
      gerakkan({ ...k }, akhir, 900).then((beres) => {
        if (beres) membuka = false;
      });
      return;
    }
    gerakan?.henti();
    pakai(akhir, akhir, 1);
    Object.assign(k, { putar, miring });
    lapis.gambar();
    perbarui();
  };

  // satu kalimat tentang letak gempa terhadap lempeng; model dan letak gempanya bisa meleset 10-15 km
  const ceritakan = (g) => {
    const t = terdekat(g);
    if (!t || t.nilai > 250)
      return ["Model Slab2 tidak mencatat lempeng tepat di bawah gempa ini."];
    const kira = `${angka(Math.max(Math.round(t.nilai / 5) * 5, 5))} km`;
    let di = `sekitar ${kira} di bawah`;
    if (t.jauh < -12) di = `sekitar ${kira} di atas`;
    else if (t.jauh < 12) di = "di sekitar permukaan";
    else if (t.nilai <= 25) di = "di dalam";
    return [
      `Gempa ini terjadi ${di} `,
      el("span", { class: "utuh" }, t.nama),
      " yang menyusup (pita biru).",
    ];
  };

  // letak muka gelombang (km dari pusat) di bibir irisan, atau null kalau sudah lewat
  const diBibir = (km) => {
    const u = km * pxKm();
    if (!irisan.classList.contains("tampak") || u > k.jari * 0.97) return null;
    return lapis.keLayar(lapis.hitungKamera(), [Math.cos(k.putar) * u, Math.sin(k.putar) * u, 0]);
  };
  const jariKm = () =>
    akhir.jari / (akhir.skala / (kmPerDerajat * Math.cos(gempa.lintang * DERAJAT)));

  return {
    buka,
    tutup,
    batal,
    ukurUlang,
    putarTombol,
    diBibir,
    jariKm,
    aktif: () => nyala,
    merapat: () => merapat,
  };
}
