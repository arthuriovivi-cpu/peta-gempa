// Isi lembar "Cara baca": keterangan lubang, pita, gelombang, irisan, dan sumber data.

import { el, tutupDariLuar } from "./gerak.js";
import { lubang } from "./titik.js";

const tautan = (alamat, teks) => el("a", { href: alamat, rel: "noopener" }, teks);

function contoh(daftar) {
  return el(
    "ul",
    { class: "contoh" },
    daftar.map(([besar, dalam, teks]) => {
      const gambar = el("span", {});
      gambar.innerHTML = lubang(besar, dalam);
      return el("li", {}, gambar, teks);
    }),
  );
}

const mmi = (tingkat, kelas, teks) =>
  el("li", {}, el("span", { class: `mmi ${kelas}` }, tingkat), el("span", {}, teks));

export function isiCara(dialog) {
  dialog.append(
    el(
      "form",
      { method: "dialog", class: "dialog-atas" },
      // judulnya yang difokuskan saat dibuka, jadi pembaca layar mulai dari sana
      el("h2", { id: "judul-cara", tabindex: "-1", autofocus: true }, "Cara baca peta ini"),
      el("button", { class: "tautan", value: "tutup" }, "Tutup"),
    ),
    el("h3", {}, "Makin lebar lubangnya, makin kuat gempanya"),
    contoh([
      [3, 5, "M 3"],
      [4, 5, "M 4"],
      [5, 5, "M 5"],
      [6, 5, "M 6"],
      [7, 5, "M 7"],
    ]),
    el("p", {}, "Naik 1 angka magnitudo berarti energinya sekitar 32 kali lipat."),
    el("h3", {}, "Makin banyak lapisannya, makin dalam pusatnya"),
    contoh([
      [5, 10, "10"],
      [5, 45, "45"],
      [5, 120, "120"],
      [5, 250, "250"],
      [5, 400, "400"],
      [5, 600, "600 km"],
    ]),
    el("h3", {}, "Pita di bawah peta"),
    el(
      "p",
      {},
      "Gempa diurutkan dari yang lama di kiri sampai yang terbaru di kanan. Isinya 15 gempa M 5 ke atas dan 15 gempa dirasakan yang terakhir dibagikan BMKG, jadi gempa kecil yang tidak terasa tidak ada di sini.",
    ),
    el(
      "p",
      {},
      "Coretannya gambar hiasan, bukan rekaman alat: makin tinggi, makin besar magnitudonya.",
    ),
    el("h3", {}, "Gelombang P dan S"),
    el(
      "p",
      {},
      "Gelombang P datang duluan, getarannya lemah. Gelombang S menyusul dan mengguncang lebih kuat. Waktu tibanya perkiraan, dihitung dari model kecepatan gelombang di dalam bumi (iasp91). Gelombang yang sampai belum tentu terasa.",
    ),
    el("h3", {}, "Belah bumi"),
    el(
      "p",
      {},
      "Bumi diiris tepat di pusat gempa. Tinggi dan lebarnya memakai skala yang sama, hanya peta di atasnya yang sengaja dibuat tebal supaya kelihatan. Pita biru adalah lempeng yang menyusup menurut model Slab2 dari USGS. Titik putih adalah gempa M 5 ke atas sejak 1970 yang dekat dengan irisan.",
    ),
    el("h3", {}, "Angka Romawi di bendera"),
    el("p", {}, "Itu skala MMI, seberapa kuat gempa dirasakan di satu tempat."),
    el(
      "ul",
      { class: "contoh-mmi" },
      mmi("II", "mmi-2", "Terasa oleh beberapa orang"),
      mmi("III", "mmi-3", "Terasa nyata di dalam rumah"),
      mmi("IV", "mmi-4", "Jendela dan pintu berderik"),
      mmi("V", "mmi-5", "Barang-barang bisa terpelanting"),
      mmi("VI", "mmi-6", "Plester dinding bisa jatuh"),
      mmi("VII", "mmi-7", "Bangunan yang kurang baik bisa retak atau hancur"),
    ),
    el(
      "p",
      { class: "kecil" },
      "Lengkapnya ada di ",
      tautan("https://www.bmkg.go.id/gempabumi/skala-mmi", "halaman skala MMI BMKG"),
      ".",
    ),
    el("h3", {}, "Bukan peringatan dini"),
    el(
      "p",
      {},
      "Halaman ini hanya menampilkan ulang data BMKG. Saat ada gempa, ikuti arahan ",
      tautan("https://www.bmkg.go.id", "BMKG"),
      " atau telepon 196. BMKG juga menulis ",
      tautan(
        "https://www.bmkg.go.id/gempabumi/mitigasi/antisipasi-gempabumi",
        "apa yang harus dilakukan saat gempa",
      ),
      ".",
    ),
    el("h3", {}, "Sumber"),
    el(
      "ul",
      { class: "sumber-data" },
      el(
        "li",
        {},
        "Gempa: ",
        tautan("https://www.bmkg.go.id/data/gempabumi", "Data Gempabumi Terbuka BMKG"),
        ".",
      ),
      el(
        "li",
        {},
        "Bentuk laut dan daratan: ",
        tautan("https://doi.org/10.25921/fd45-gt74", "ETOPO 2022, NOAA"),
        ".",
      ),
      el("li", {}, "Lempeng: ", tautan("https://doi.org/10.5066/F7PV6JNV", "Slab2, USGS"), "."),
      el(
        "li",
        {},
        "Gempa lama: ",
        tautan("https://earthquake.usgs.gov/earthquakes/search/", "katalog USGS"),
        ".",
      ),
      el(
        "li",
        {},
        "Nama tempat: ",
        tautan("https://www.geonames.org", "GeoNames"),
        " (CC BY 4.0).",
      ),
      el(
        "li",
        {},
        "Kode: ",
        tautan("https://github.com/arthuriovivi-cpu/peta-gempa", "GitHub"),
        ".",
      ),
    ),
  );
  tutupDariLuar(dialog);
}
