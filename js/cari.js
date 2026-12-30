// Kotak pencarian kota atau kecamatan.

import { el, tutupDariLuar } from "./gerak.js";
import { cariTempat, muatTempat } from "./kota.js";

const keterangan = (t) => (t.jenis ? `${t.jenis}, ${t.provinsi}` : t.provinsi);

export function buatCari(dialog, saatPilih) {
  const masukan = el("input", {
    type: "search",
    id: "kotak-cari",
    autocomplete: "off",
    autocapitalize: "words",
    spellcheck: "false",
    placeholder: "Misalnya Sidoarjo",
    "aria-controls": "hasil-cari",
  });
  const hasil = el("ul", { id: "hasil-cari", class: "hasil" });
  const pesan = el("p", { class: "kecil", role: "status" });
  const lokasi = el("button", { type: "button", class: "tanya-kota" }, "Pakai lokasiku");
  dialog.append(
    el(
      "form",
      { method: "dialog", class: "dialog-atas" },
      el("h2", { id: "judul-cari" }, "Kamu di mana?"),
      el("button", { class: "tautan", value: "tutup" }, "Tutup"),
    ),
    el("label", { for: "kotak-cari", class: "sr" }, "Nama kota atau kecamatan"),
    masukan,
    hasil,
    pesan,
    lokasi,
    el(
      "p",
      { class: "kecil" },
      "Letaknya hanya disimpan di perangkat ini. Pin di peta nanti bisa digeser.",
    ),
  );

  let tempat = null;
  let kunjungan = 0; // naik tiap kali dialognya dibuka
  const pilih = (t) => {
    dialog.close();
    saatPilih({ nama: t.nama, lintang: t.lintang, bujur: t.bujur });
  };

  const tampilkan = () => {
    if (!tempat) return;
    const cocok = cariTempat(tempat, masukan.value);
    hasil.replaceChildren(
      ...cocok.map((t) =>
        el(
          "li",
          {},
          el(
            "button",
            { type: "button", onclick: () => pilih(t) },
            el("b", {}, t.nama),
            " ",
            el("span", {}, keterangan(t)),
          ),
        ),
      ),
    );
    pesan.textContent =
      masukan.value.trim() && !cocok.length
        ? "Tidak ada tempat dengan nama itu. Coba nama kecamatannya."
        : "";
  };

  masukan.addEventListener("input", tampilkan);
  masukan.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      hasil.querySelector("button")?.click();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      hasil.querySelector("button")?.focus();
    }
  });
  hasil.addEventListener("keydown", (e) => {
    const semua = [...hasil.querySelectorAll("button")];
    const di = semua.indexOf(document.activeElement);
    if (e.key === "ArrowDown") semua[di + 1]?.focus();
    else if (e.key === "ArrowUp") (semua[di - 1] ?? masukan).focus();
    else return;
    e.preventDefault();
  });

  lokasi.addEventListener("click", () => {
    if (!navigator.geolocation) {
      pesan.textContent = "Browser ini tidak bisa membaca lokasi.";
      return;
    }
    pesan.textContent = "Mencari lokasimu";
    const ini = kunjungan;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        // sudah keburu memilih kota lain atau menutup dialognya
        if (!dialog.open || ini !== kunjungan) return;
        dialog.close();
        saatPilih({ nama: "lokasimu", lintang: coords.latitude, bujur: coords.longitude });
      },
      () => (pesan.textContent = "Lokasi tidak didapat. Ketik nama kotanya saja."),
      { timeout: 10000, maximumAge: 6e5 },
    );
  });

  tutupDariLuar(dialog);

  return async () => {
    kunjungan++;
    masukan.value = "";
    hasil.replaceChildren();
    pesan.textContent = "";
    dialog.showModal();
    masukan.focus();
    try {
      tempat = await muatTempat();
      tampilkan();
    } catch {
      pesan.textContent = "Daftar kota gagal dimuat. Periksa internetmu, lalu buka lagi.";
    }
  };
}
