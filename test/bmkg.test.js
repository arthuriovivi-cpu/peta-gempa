import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  ambilBmkg,
  awasTsunami,
  gabung,
  rapikanWilayah,
  uraiDirasakan,
  uraiGempa,
  uraiSemua,
} from "../js/bmkg.js";

const contoh = JSON.parse(await readFile(new URL("contoh-bmkg.json", import.meta.url)));

test("wilayah dari daftar M 5 dirapikan tanpa mengubah isinya", () => {
  const pasangan = {
    "17 km TimurLaut BURU-MALUKU": "17 km timur laut Buru, Maluku",
    "80 km BaratLaut PULAUKARATUNG-SULUT": "80 km barat laut Pulau Karatung, Sulawesi Utara",
    "104 km BaratLaut TOLI-TOLI-SULTENG": "104 km barat laut Toli-Toli, Sulawesi Tengah",
    "99 km BaratDaya KEP-MENTAWAI-SUMBAR": "99 km barat daya Kep. Mentawai, Sumatera Barat",
    "201 km BaratDaya SERAMBAGIANTIMUR-MALUKU": "201 km barat daya Seram Bagian Timur, Maluku",
    "102 km BaratLaut SABURAIJUA-NTT": "102 km barat laut Sabu Raijua, Nusa Tenggara Timur",
    "92 km TimurLaut TAHUNA-KEP.SANGIHE-SULUT":
      "92 km timur laut Tahuna, Kep. Sangihe, Sulawesi Utara",
    "87 km Tenggara PACITAN-JATIM": "87 km tenggara Pacitan, Jawa Timur",
    "138 km BaratDaya MALUKUTENGGARA": "138 km barat daya Maluku Tenggara",
  };
  for (const [asli, rapi] of Object.entries(pasangan))
    assert.equal(rapikanWilayah(asli).teks, rapi);
});

test("kalimat lokasi gempa yang dirasakan dipecah jadi letak dan arah", () => {
  assert.deepEqual(rapikanWilayah("Pusat gempa berada di laut 80 km barat daya Kab. Pangandaran"), {
    letak: "di laut",
    teks: "80 km barat daya Kab. Pangandaran",
    tempat: "Pangandaran",
  });
  assert.equal(
    rapikanWilayah("Pusat gempa berada di laut 75 km arah Barat Daya Kab. Pangandaran").teks,
    "75 km barat daya Kab. Pangandaran",
  );
  assert.equal(
    rapikanWilayah("Pusat gempa berada di laut 99 km BaratDaya Kep-Mentawai").teks,
    "99 km barat daya Kep. Mentawai",
  );
  assert.equal(rapikanWilayah("Laut Jawa").teks, "Laut Jawa");
});

test("daftar tempat yang merasakan gempa", () => {
  assert.deepEqual(uraiDirasakan("II - III Sangkulirang, Kutai Timur"), [
    { mmi: "II-III", angka: 3, tempat: "Sangkulirang, Kutai Timur" },
  ]);
  assert.deepEqual(
    uraiDirasakan("III-IV Siberut Selatan, II Padang").map((d) => [d.mmi, d.angka, d.tempat]),
    [
      ["III-IV", 4, "Siberut Selatan"],
      ["II", 2, "Padang"],
    ],
  );
  assert.deepEqual(uraiDirasakan(), []);
  assert.deepEqual(uraiDirasakan(null), []);
});

test("data rusak dilewati, bukan ditampilkan", () => {
  assert.equal(
    uraiGempa(
      { DateTime: "kapan-kapan", Coordinates: "1,2", Magnitude: "5", Kedalaman: "10 km" },
      "m5",
    ),
    null,
  );
  assert.equal(
    uraiGempa(
      {
        DateTime: "2026-12-29T16:36:38+00:00",
        Coordinates: "",
        Magnitude: "5",
        Kedalaman: "10 km",
      },
      "m5",
    ),
    null,
  );
  assert.equal(uraiGempa(undefined, "m5"), null);
});

test("gempa yang sama di beberapa daftar hanya muncul sekali", () => {
  const semua = uraiSemua(contoh.isi);
  assert.equal(new Set(semua.map((g) => g.id)).size, semua.length);
  const buru = semua.find((g) => g.id === "20261227040309");
  assert.deepEqual(buru.asal.sort(), ["dirasakan", "m5"]);
  assert.equal(buru.potensi, "Tidak berpotensi tsunami");
  assert.equal(buru.dirasakan[0].tempat, "Namlea");
  assert.equal(buru.wilayah.letak, "di laut");
  assert.ok(semua.every((g, i) => !i || semua[i - 1].waktu <= g.waktu));
  assert.equal(gabung([null, null]).length, 0);
});

test("satu alamat BMKG gagal, sisanya tetap dipakai", async () => {
  const palsu = async (alamat) => {
    if (alamat.endsWith("/m5")) throw new Error("putus");
    const kunci = alamat.endsWith("dirasakan") ? "dirasakan" : "terbaru";
    return { ok: true, json: async () => contoh.isi[kunci] };
  };
  const hasil = await ambilBmkg({ ambil: palsu });
  assert.equal(hasil.lengkap, false);
  assert.ok(hasil.gempa.length >= 15);
  await assert.rejects(ambilBmkg({ ambil: async () => ({ ok: false, status: 503 }) }));
});

test("daftar yang lambat tidak menahan daftar lain", async () => {
  const lepas = Promise.withResolvers();
  const palsu = async (alamat) => {
    if (alamat.endsWith("/m5")) await lepas.promise;
    const kunci = alamat.split("/").at(-1);
    return { ok: true, json: async () => contoh.isi[kunci === "gempa" ? "terbaru" : kunci] };
  };
  const datang = [];
  const semua = ambilBmkg({ ambil: palsu, sabar: 20, sebagian: (d) => datang.push(d) });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(datang.length, 1);
  assert.equal(datang[0].lengkap, false);
  lepas.resolve();
  const hasil = await semua;
  assert.equal(hasil.lengkap, true);
  assert.ok(hasil.gempa.length > datang[0].gempa.length);
});

test("satu baris yang aneh tidak menggagalkan yang lain", () => {
  const isi = structuredClone(contoh.isi);
  isi.dirasakan.Infogempa.gempa[1].Dirasakan = null;
  isi.dirasakan.Infogempa.gempa[2] = { DateTime: "2026-12-28T18:45:30+00:00", Coordinates: 5 };
  isi.m5.Infogempa.gempa[0].Potensi = 7;
  assert.equal(uraiSemua(isi).length, uraiSemua(contoh.isi).length - 1);
});

test("peringatan tsunami tidak tertutup kata tidak", () => {
  assert.equal(awasTsunami("Tidak berpotensi tsunami"), false);
  assert.equal(awasTsunami("Gempa ini TIDAK BERPOTENSI TSUNAMI"), false);
  assert.equal(awasTsunami("Gempa ini dirasakan untuk diteruskan pada masyarakat"), false);
  assert.equal(awasTsunami("Berpotensi tsunami untuk diteruskan pada masyarakat"), true);
  assert.equal(awasTsunami("Berpotensi tsunami, tetapi tidak di semua wilayah"), true);
});

test("kalau dua daftar berbeda, peringatan tsunami yang dipakai", () => {
  const satu = (Potensi, asal, Coordinates = "-4.10,102.00") =>
    uraiGempa(
      {
        DateTime: "2026-12-30T00:05:00+00:00",
        Coordinates,
        Magnitude: "7.4",
        Kedalaman: "10 km",
        Wilayah: "40 km BaratDaya BENGKULU",
        Potensi,
      },
      asal,
    );
  const [g] = gabung([
    satu("Tidak berpotensi tsunami", "terbaru"),
    satu("Berpotensi tsunami untuk diteruskan pada masyarakat", "m5"),
  ]);
  assert.equal(awasTsunami(g.potensi), true);
  // dua gempa berjauhan di detik yang sama tetap dua gempa
  assert.equal(gabung([satu("", "terbaru"), satu("", "m5", "1.20,126.00")]).length, 2);
});
