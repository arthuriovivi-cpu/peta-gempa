import assert from "node:assert/strict";
import test from "node:test";
import { hari, jam, jarak, lalu, lama, lamaSingkat, magnitudo, tanggal } from "../js/format.js";
import { golongan, jariTitik, lapisTembus } from "../js/titik.js";

const t = Date.parse("2026-12-29T16:36:38Z"); // 23.36 WIB
const menit = 6e4;

test("jam dan tanggal selalu WIB, di zona waktu mana pun halamannya dibuka", () => {
  assert.equal(jam(t), "23.36 WIB");
  assert.match(tanggal(t), /^Selasa, 29 Des 2026$/);
  assert.match(tanggal(t + 30 * menit), /^Rabu, 30 Des 2026$/);
});

test("waktu lalu", () => {
  assert.equal(lalu(t, t + 20_000), "Baru saja");
  assert.equal(lalu(t, t + 59 * menit), "59 menit lalu");
  assert.equal(lalu(t, t + 23.9 * 60 * menit), "23 jam lalu");
  assert.equal(lalu(t, t + 24.1 * 60 * menit), "Kemarin");
  assert.equal(lalu(t, t + 72 * 60 * menit), "3 hari lalu");
  assert.equal(hari(t, t + 30 * menit), "Kemarin"); // sudah lewat tengah malam
  assert.equal(hari(t, t + 5 * menit), "Hari ini");
});

test("lama dan jarak", () => {
  assert.equal(lama(44.4), "44 detik");
  assert.equal(lama(59.7), "1 menit");
  assert.equal(lama(77), "1 menit 17 detik");
  assert.equal(lamaSingkat(65), "1:05");
  assert.equal(jarak(4.26), "4,3 km");
  assert.equal(jarak(1234.4), "1.234 km");
  assert.equal(magnitudo(5), "5,0");
});

test("lubang: makin kuat makin lebar, makin dalam makin banyak lapisan", () => {
  assert.ok(jariTitik(7) > jariTitik(6) && jariTitik(6) > jariTitik(3));
  assert.deepEqual([5, 45, 120, 250, 400, 679].map(lapisTembus), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual([59, 60, 300, 301].map(golongan), ["dangkal", "menengah", "menengah", "dalam"]);
});
