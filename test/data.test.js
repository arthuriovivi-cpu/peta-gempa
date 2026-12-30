import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { keHalf, urai, uraiJejak, uraiLempeng } from "../js/bidang.js";
import { cariTempat, letakTempat, uraiTempat } from "../js/kota.js";

const baca = async (nama) => {
  const b = await readFile(new URL(`../data/${nama}`, import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
};
const keY = (l) => (Math.log(Math.tan(Math.PI / 4 + (l * Math.PI) / 360)) * 180) / Math.PI;

test("half float", () => {
  assert.equal(keHalf(0), 0);
  assert.equal(keHalf(1), 0x3c00);
  assert.equal(keHalf(0.5), 0x3800);
  assert.equal(keHalf(10.25), 0x4920);
});

test("peta: daratan, laut dangkal, palung, dan gunung ada di tempatnya", async () => {
  const b = await urai(await baca("peta.bin"));
  const di = (lintang, bujur) => {
    const i = Math.floor(((bujur - b.barat) / (b.timur - b.barat)) * b.lebar);
    const j = Math.floor(((b.utara - keY(lintang)) / (b.utara - b.selatan)) * b.tinggi);
    return Math.floor(b.angka[j * b.lebar + i] / b.halus);
  };
  assert.ok(di(-1.0, 113.5) >= 10, "Kalimantan itu daratan");
  assert.ok(di(-5.3, 110.5) === 9 || di(-5.3, 110.5) === 8, "Laut Jawa dangkal");
  assert.ok(di(-10.3, 110.5) <= 2, "Palung Jawa dalam");
  assert.ok(di(-4.08, 137.16) >= 14, "Puncak Jaya tinggi");
  assert.ok(di(-8.4, 115.2) >= 10, "Bali tidak hilang");
});

test("lempeng: kedalamannya sesuai model Slab2 yang asli", async () => {
  const m = await uraiLempeng(await baca("lempeng.bin"));
  // [lapis, lintang, bujur, kedalaman di berkas Slab2]
  const asli = [
    [0, -6.2, 106.85, 141.6],
    [0, -7.2, 123.45, 435.9],
    [0, -8.0, 112.0, 107.9],
    [0, -0.95, 100.35, 78.8],
    [1, 3.8, 123.05, 467.2],
    [1, 4.0, 125.0, 186.9],
  ];
  for (const [n, lintang, bujur, km] of asli) {
    const i = Math.floor(((bujur - 84) / 68) * m.lebar);
    const j = Math.floor(((keY(20) - keY(lintang)) / (keY(20) - keY(-24))) * m.tinggi);
    const terbaca = m.angka[(j * m.lebar + i) * 4 + n] / 8;
    assert.ok(
      Math.abs(terbaca - km) < 14,
      `${lintang},${bujur}: ${terbaca} km, seharusnya ${km} km`,
    );
    assert.equal(m.tebal[(j * m.lebar + i) * 4 + n], 255);
  }
});

test("jejak gempa: jumlah dan rentangnya masuk akal", async () => {
  const a = await uraiJejak(await baca("jejak.bin"), keY);
  assert.equal(a.length % 4, 0);
  assert.ok(a.length / 4 > 17000);
  for (let i = 0; i < a.length; i += 4) {
    assert.ok(
      a[i] >= 90 &&
        a[i] <= 146 &&
        a[i + 2] >= 0 &&
        a[i + 2] < 720 &&
        a[i + 3] >= 5 &&
        a[i + 3] < 9.3,
    );
  }
});

test("pencarian tempat", async () => {
  const tempat = uraiTempat(await readFile(new URL("../data/tempat.txt", import.meta.url), "utf8"));
  assert.equal(cariTempat(tempat, "sido")[0].nama, "Sidoarjo");
  assert.equal(cariTempat(tempat, "surabaya")[0].jenis, "Kota");
  assert.equal(cariTempat(tempat, "Kab. Cianjur")[0].nama, "Cianjur");
  assert.equal(cariTempat(tempat, "tolitoli")[0].nama, "Toli-Toli");
  assert.deepEqual(cariTempat(tempat, "zzz"), []);
  assert.deepEqual(cariTempat(tempat, "  "), []);
});

test("tempat yang disebut BMKG dicari yang paling dekat dengan pusat gempa", async () => {
  const tempat = uraiTempat(await readFile(new URL("../data/tempat.txt", import.meta.url), "utf8"));
  const plered = letakTempat(tempat, "Plered", { lintang: -6.72, bujur: 107.37 });
  assert.ok(Math.abs(plered.bujur - 107.4) < 0.1, "Plered di Purwakarta, bukan di Cirebon");
  assert.equal(
    letakTempat(tempat, "Sangkulirang, Kutai Timur", { lintang: 0.91, bujur: 117.96 }).nama,
    "Sangkulirang",
  );
  assert.equal(letakTempat(tempat, "Pantai Antah Berantah", { lintang: 0, bujur: 110 }), null);
});
