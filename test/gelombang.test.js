import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { kecepatan, medanWaktu, waktuTiba } from "../js/gelombang.js";
import { busur, keKm, sejauh } from "../js/tempuh.js";

const { data } = JSON.parse(await readFile(new URL("acuan-taup.json", import.meta.url)));

test("kecepatan mengikuti model iasp91, termasuk di batas lapisan", () => {
  assert.equal(kecepatan(0, "P"), 5.8);
  assert.equal(kecepatan(10, "S"), 3.36);
  assert.ok(Math.abs(kecepatan(77.5, "P") - 8.045) < 1e-9);
  assert.ok(kecepatan(659, "P") < 10.21 && kecepatan(661, "P") > 10.78);
});

test("waktu tiba cocok dengan ObsPy TauP: meleset kurang dari 1 detik dan 2 persen", () => {
  for (const dalam of new Set(data.map((d) => d[0]))) {
    const medan = { P: medanWaktu(dalam, "P"), S: medanWaktu(dalam, "S") };
    for (const [, derajat, p, s] of data.filter((d) => d[0] === dalam)) {
      for (const [jenis, acuan] of [
        ["P", p],
        ["S", s],
      ]) {
        if (acuan == null) continue;
        const selisih = Math.abs(waktuTiba(medan[jenis], derajat) - acuan);
        const ket = `${jenis} ${dalam} km, ${derajat} derajat: meleset ${selisih.toFixed(2)} dari ${acuan}`;
        assert.ok(selisih < 1, ket);
        assert.ok(selisih / acuan < 0.02, ket);
      }
    }
  }
});

test("P selalu lebih dulu dari S, dan makin jauh makin lama", () => {
  const [p, s] = [medanWaktu(22, "P"), medanWaktu(22, "S")];
  for (let d = 0; d < 46; d += 0.5) {
    assert.ok(waktuTiba(p, d) < waktuTiba(s, d));
    assert.ok(waktuTiba(p, d) <= waktuTiba(p, d + 0.5));
  }
});

test("sejauh() adalah kebalikan waktuTiba()", () => {
  const p = medanWaktu(100, "P");
  for (const d of [0.7, 3, 11, 29]) assert.ok(Math.abs(sejauh(p, waktuTiba(p, d)) - d) < 0.02);
  assert.equal(sejauh(p, 0), 0); // gelombang masih di dalam bumi
});

test("jarak di permukaan bumi", () => {
  const km = keKm(busur({ lintang: -6.21, bujur: 106.85 }, { lintang: -7.25, bujur: 112.75 }));
  assert.ok(km > 655 && km < 670, `Jakarta ke Surabaya ${km}`);
  assert.equal(busur({ lintang: 1, bujur: 2 }, { lintang: 1, bujur: 2 }), 0);
});
