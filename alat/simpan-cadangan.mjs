// Menyimpan jawaban BMKG saat ini ke data/cadangan.json, dipakai kalau BMKG sedang tidak bisa dihubungi.
// Pakai: node alat/simpan-cadangan.mjs

import { writeFile } from "node:fs/promises";

const alamat = {
  terbaru: "https://www.bmkg.go.id/publik/gempa",
  dirasakan: "https://www.bmkg.go.id/publik/gempa/dirasakan",
  m5: "https://www.bmkg.go.id/publik/gempa/m5",
};
const isi = {};
for (const [nama, url] of Object.entries(alamat)) isi[nama] = await (await fetch(url)).json();
const hasil = {
  sumber: "BMKG, https://www.bmkg.go.id/data/gempabumi",
  diambil: new Date().toISOString(),
  isi,
};
await writeFile(new URL("../data/cadangan.json", import.meta.url), `${JSON.stringify(hasil)}\n`);
console.log("tersimpan", hasil.diambil);
