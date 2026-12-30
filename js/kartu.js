// Lembar rincian gempa yang sedang dipilih.

import { awasTsunami, HALAMAN_TSUNAMI, halamanBmkg, PETA_GUNCANGAN } from "./bmkg.js";
import { angka, jarak, lalu, lama, magnitudo, tanggalJam } from "./format.js";
import { el } from "./gerak.js";
import { golongan, lapisTembus, lubang } from "./titik.js";

// ringkasan skala MMI BMKG (https://www.bmkg.go.id/gempabumi/skala-mmi)
const RASA = [
  "",
  "hampir tidak ada yang merasakan",
  "terasa oleh beberapa orang, benda ringan yang digantung bergoyang",
  "terasa nyata di dalam rumah, seperti ada truk lewat",
  "banyak orang di dalam rumah merasakannya, jendela dan pintu berderik",
  "hampir semua orang merasakannya, barang-barang bisa terpelanting",
  "semua orang merasakannya, plester dinding bisa jatuh",
  "orang keluar rumah, bangunan yang kurang baik bisa retak atau hancur",
  "bangunan yang kuat pun bisa rusak ringan",
  "bangunan yang kuat ikut rusak",
  "rumah kayu yang kuat pun rusak, tanah terbelah",
  "hanya sedikit bangunan yang tetap berdiri",
  "hancur sama sekali",
];

const besarHuruf = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// "Di laut, 80 km barat daya Kab. Pangandaran"
export const letakGempa = ({ wilayah: { letak, teks } }) =>
  letak ? `${besarHuruf(letak)}, ${teks}` : besarHuruf(teks);

const tautan = (alamat, teks) => el("a", { href: alamat, rel: "noopener" }, teks);

function dirasakan(g) {
  if (!g.dirasakan.length) return "";
  const urut = [...g.dirasakan].sort((a, b) => b.angka - a.angka);
  const [kuat] = urut;
  return el(
    "section",
    { class: "bagian" },
    el("h3", {}, "Dirasakan di"),
    el(
      "ul",
      { class: "rasa" },
      urut.map((d) =>
        el("li", {}, el("span", { class: `mmi mmi-${Math.min(d.angka, 8)}` }, d.mmi), d.tempat),
      ),
    ),
    el("p", { class: "kecil" }, `${kuat.mmi} di skala MMI: ${RASA[kuat.angka]}.`),
  );
}

// peringatan tsunami ditaruh paling atas
const bahaya = (g) =>
  awasTsunami(g.potensi)
    ? el(
        "div",
        { class: "bahaya", role: "alert" },
        el("strong", {}, "Peringatan tsunami"),
        `BMKG: ${g.potensi}. `,
        tautan(HALAMAN_TSUNAMI, "Ikuti arahan BMKG"),
      )
    : "";

export function buatKartu(wadah, aksi) {
  const kota = el("div", { class: "bagian dari-kota" });
  const waktu = el("p", { class: "lewat" });
  const gelombang = el("button", { type: "button", class: "utama", onclick: aksi.gelombang });
  const belah = el("button", {
    type: "button",
    class: "kedua",
    id: "tombol-belah",
    onclick: aksi.belah,
  });
  let gempa = null;

  const isiTombol = (tombol, nyala, gambar, teks, teksNyala) => {
    tombol.setAttribute("aria-pressed", nyala);
    tombol.replaceChildren(nyala ? "" : gambar(), nyala ? teksNyala : teks);
  };
  const tandaiGelombang = (nyala) =>
    isiTombol(gelombang, nyala, ikonPutar, "Putar gelombang", "Tutup gelombang");
  const tandaiBelah = (nyala) =>
    isiTombol(belah, nyala, ikonBelah, "Belah bumi", "Kembali ke peta");

  const isiKota = (hitungan) => {
    // tombolnya dibuat ulang, jadi fokusnya dipindahkan ke yang baru
    const fokus = kota.contains(document.activeElement);
    tulisKota(hitungan);
    if (fokus) kota.querySelector("button").focus({ preventScroll: true });
  };
  const tulisKota = (hitungan) => {
    if (!hitungan) {
      kota.replaceChildren(
        el(
          "button",
          { type: "button", class: "tanya-kota", onclick: aksi.cariKota },
          ikonPin(),
          "Seberapa jauh dari kotamu?",
        ),
      );
      return;
    }
    const { nama, km, p, s, kejauhan } = hitungan;
    const baris = (huruf, teks) =>
      el("li", {}, el("i", { class: huruf.toLowerCase() }, huruf), teks);
    kota.replaceChildren(
      el(
        "h3",
        {},
        `${jarak(km)} dari ${nama}`,
        el("button", { type: "button", class: "tautan", onclick: aksi.cariKota }, "Ganti"),
      ),
      el(
        "ul",
        { class: "tiba" },
        s == null
          ? el(
              "li",
              {},
              kejauhan
                ? "Terlalu jauh untuk dihitung waktu tibanya."
                : "Menghitung waktu tiba gelombangnya",
            )
          : [
              baris("P", `tiba ${lama(p)} setelah gempa`),
              baris("S", `tiba ${lama(s)}, lebih kuat`),
            ],
      ),
    );
  };

  const segarkanWaktu = (terbaru) => {
    if (!gempa) return;
    const l = lalu(gempa.waktu);
    waktu.textContent = terbaru ? `Gempa terbaru, ${l.toLowerCase()}` : l;
  };

  const isi = (g, opsi) => {
    if (gempa?.id !== g.id) wadah.scrollTop = 0;
    gempa = g;
    segarkanWaktu(opsi.terbaru);
    tandaiGelombang(false);
    tandaiBelah(false);
    const r = 26 + (Math.min(Math.max(g.besar, 1), 9) - 2) * 8;
    const nama = besarHuruf(g.wilayah.tempat);
    // hurufnya mengecil kalau ada kata panjang, supaya namanya tidak terpenggal di samping lubang
    const terpanjang = Math.max(...nama.split(/[\s-]/).map((k) => k.length));
    wadah.style.cssText = `--r:${r}px;--huruf:${terpanjang}`;
    const besar = el("div", {
      class: lapisTembus(g.dalam) === 1 ? "lubang-besar tipis" : "lubang-besar",
    });
    besar.innerHTML = lubang(g.besar, g.dalam, r);
    besar.append(el("b", {}, magnitudo(g.besar)), el("small", {}, "magnitudo"));

    wadah.replaceChildren(
      bahaya(g),
      besar,
      waktu,
      el("p", { class: "tanggal" }, tanggalJam(g.waktu)),
      el("h2", {}, nama),
      el("p", { class: "letak" }, `${letakGempa(g)}.`),
      el(
        "p",
        { class: "dalamnya" },
        `Kedalaman ${angka(g.dalam)} km, gempa ${golongan(g.dalam)}.`,
        g.potensi && !awasTsunami(g.potensi) ? " Tidak berpotensi tsunami." : "",
      ),
      el("div", { class: "aksi" }, gelombang, opsi.bisaBelah ? belah : ""),
      kota,
      dirasakan(g),
      el(
        "p",
        { class: "sumber" },
        "Sumber: ",
        tautan(halamanBmkg(g), "BMKG"),
        g.guncangan ? ", " : "",
        g.guncangan ? tautan(PETA_GUNCANGAN + g.guncangan, "lihat peta guncangannya") : "",
      ),
    );
  };

  return { isi, isiKota, segarkanWaktu, tandaiGelombang, tandaiBelah };
}

const gambar = (sifat, ...isi) =>
  el("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", ...sifat }, ...isi);

const ikonPutar = () => gambar({}, el("path", { d: "M7 4.5v15l12.5-7.500z" }));

// bola bumi dengan seperempat bagian terpotong
const ikonBelah = () =>
  gambar(
    {},
    el("circle", { cx: 12, cy: 12, r: 10, fill: "#1c9ed0" }),
    el("path", { d: "M12 12V2a10 10 0 0 1 10 10z", fill: "#ff9a3d" }),
    el("path", { d: "M12 12V5a7 7 0 0 1 7 7z", fill: "#ec4468" }),
    el("path", { d: "M12 12V8.500a3.5 3.5 0 0 1 3.5 3.500z", fill: "#561a63" }),
  );

const ikonPin = () =>
  el(
    "svg",
    { viewBox: "0 0 15 19", "aria-hidden": "true" },
    el("path", {
      d: "M7.5 0A7.5 7.5 0 0 1 15 7.500C15 12.5 9.8 16 7.5 19 5.2 16 0 12.5 0 7.500A7.5 7.5 0 0 1 7.5 0zm0 4.700a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.600z",
    }),
  );
