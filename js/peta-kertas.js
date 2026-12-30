// Lapisan Leaflet yang menggambar peta kertas dengan WebGL, menggantikan ubin peta biasa.
/* global L */

import { FRAGMEN, FRAGMEN_JEJAK, VERTEKS, VERTEKS_JEJAK } from "./shader.js";

// lembar 0 (palung) sampai 15 (puncak): makin tinggi makin terang
export const WARNA = [
  "#0a2766",
  "#0b3f8c",
  "#0d62b4",
  "#1480c6",
  "#1c9ed0",
  "#36b7d4",
  "#5fccd3",
  "#8fdfd5",
  "#b2ecdb",
  "#d2f7e8",
  "#ffc52e",
  "#ffd658",
  "#ffe482",
  "#fff0ae",
  "#fff8d8",
  "#ffffff",
];
// kerak sampai mantel bawah: makin dalam makin pekat
export const BUMI = [
  "#ff9a3d",
  "#ff7d4a",
  "#fb6358",
  "#f04c66",
  "#df3a73",
  "#c22d7b",
  "#a2277c",
  "#7b2074",
  "#561a63",
];
const LAUT = "#0d62b4"; // warna meja di peta datar: seolah lautnya berlanjut
const LANGIT = "#c3ebfa"; // saat bumi terbelah

const keRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export const keY = (lintang) =>
  (Math.log(Math.tan(Math.PI / 4 + (lintang * Math.PI) / 360)) * 180) / Math.PI;
export const keLintang = (y) => (Math.atan(Math.exp((y * Math.PI) / 180)) * 360) / Math.PI - 90;
export const skalaZoom = (zoom) => (256 * 2 ** zoom) / 360;
export const kmPerDerajat = 111.195;

function rakit(gl, jenis, isi) {
  const s = gl.createShader(jenis);
  gl.shaderSource(s, isi);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

function program(gl, verteks, fragmen) {
  const p = gl.createProgram();
  gl.attachShader(p, rakit(gl, gl.VERTEX_SHADER, verteks));
  gl.attachShader(p, rakit(gl, gl.FRAGMENT_SHADER, fragmen));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const banyak = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < banyak; i++) {
    const nama = gl.getActiveUniform(p, i).name.replace("[0]", "");
    u[nama] = gl.getUniformLocation(p, nama);
  }
  return { p, u };
}

export const PetaKertas = L.Layer.extend({
  initialize(bidang, { saatHilang } = {}) {
    this._bidang = bidang;
    this._lempeng = null;
    this._saatHilang = saatHilang;
    this.gempa = null; // {bujur, lintang, dalam}
    this.detik = -1;
    this.kuat = 5;
    this.jejakTampak = false;
    this._mutu = 1;
    this.kamera = {
      geserX: 0,
      geserY: 0,
      susun: 16,
      tebal: 4.5,
      belah: 0,
      miring: 0,
      putar: 0,
      skala: 0,
      bidikX: 0,
      bidikY: 0,
      langit: 0,
      zTuju: 0,
      pisau: -4000,
      jari: 6000,
      alas: 0,
    };
  },

  onAdd(peta) {
    this._peta = peta;
    const k = document.createElement("canvas");
    k.className = "kanvas-peta";
    k.setAttribute("aria-hidden", "true");
    peta.getContainer().prepend(k);
    this._kanvas = k;
    k.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this._gl = null;
      this._saatHilang?.(new Error("GPU berhenti melayani halaman ini"));
    });
    this._siapkan();
    this._ukur();
  },

  onRemove() {
    this._kanvas.remove();
    this._gl = null;
  },

  getEvents() {
    return { move: this._segera, resize: this._ukur };
  },

  _siapkan() {
    const gl = this._kanvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL2 tidak tersedia");
    this._gl = gl;
    const { p, u } = program(gl, VERTEKS, FRAGMEN);
    this._program = p;
    this._u = u;
    this._jejak = null;
    gl.useProgram(p);
    this._layarPenuh = gl.createVertexArray();
    gl.bindVertexArray(this._layarPenuh);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const { lebar, tinggi, half, barat, timur, selatan, utara } = this._bidang;
    this._tekstur(0, gl.LINEAR, gl.R16F, lebar, tinggi, gl.RED, gl.HALF_FLOAT, half);
    this._tempuh = this._tekstur(
      1,
      gl.NEAREST,
      gl.RG32F,
      2,
      2,
      gl.RG,
      gl.FLOAT,
      new Float32Array(8).fill(1e6),
    );
    gl.uniform1i(this._u.uH, 0);
    gl.uniform1i(this._u.uTempuh, 1);
    gl.uniform1i(this._u.uLempeng, 2);
    gl.uniform1i(this._u.uTebalLempeng, 3);
    gl.uniform4f(this._u.uBatas, barat, timur, selatan, utara);
    gl.uniform3fv(this._u.uWarna, WARNA.flatMap(keRgb));
    gl.uniform3fv(this._u.uBumi, BUMI.flatMap(keRgb));
  },

  _tekstur(unit, saring, dalam, lebar, tinggi, bentuk, jenis, isi) {
    const gl = this._gl;
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, dalam, lebar, tinggi, 0, bentuk, jenis, isi);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, saring);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, saring);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  },

  pasangLempeng(m) {
    const gl = this._gl;
    this._lempeng = m;
    this._tekstur(2, gl.LINEAR, gl.RGBA16F, m.lebar, m.tinggi, gl.RGBA, gl.HALF_FLOAT, m.dalam);
    this._tekstur(3, gl.LINEAR, gl.RGBA8, m.lebar, m.tinggi, gl.RGBA, gl.UNSIGNED_BYTE, m.tebal);
  },

  // gempa lama: larik berisi bujur, y, kedalaman, magnitudo berulang
  pasangJejak(isi) {
    const gl = this._gl;
    const { p, u } = program(gl, VERTEKS_JEJAK, FRAGMEN_JEJAK);
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, isi, gl.STATIC_DRAW);
    const g = gl.getAttribLocation(p, "g");
    gl.enableVertexAttribArray(g);
    gl.vertexAttribPointer(g, 4, gl.FLOAT, false, 0, 0);
    this._jejak = { p, u, v, banyak: isi.length / 4 };
  },

  banyakJejak() {
    return this._jejak?.banyak ?? 0;
  },

  // dua medan waktu (P dan S) dari js/gelombang.js
  pasangTempuh(p, s, lebar, dalam) {
    const gl = this._gl;
    const isi = new Float32Array(p.length * 2);
    for (let i = 0; i < p.length; i++) {
      isi[2 * i] = p[i];
      isi[2 * i + 1] = s[i];
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this._tempuh);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, lebar, dalam, 0, gl.RG, gl.FLOAT, isi);
  },

  // layar biasa digambar 1,5 kali lebih rapat supaya guntingannya halus; turun kalau GPU keteteran
  _ukur() {
    const { x, y } = this._peta.getSize();
    const rapat = Math.max(
      Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2) * this._mutu,
      0.75,
    );
    this._kanvas.width = Math.round(x * rapat);
    this._kanvas.height = Math.round(y * rapat);
    this._rapat = rapat;
    this._segera();
  },

  // dipanggil di tiap bingkai animasi. Kalau rata-rata di bawah 38 bingkai per detik, kerapatannya
  // diturunkan; kalau itu tidak menolong (misalnya HP sedang hemat baterai), dikembalikan lagi
  catatLaju(kini) {
    const selang = kini - (this._terakhir ?? 0);
    this._terakhir = kini;
    if (this._cukup || selang > 250) return;
    const c = (this._catatan ??= { jumlah: 0, banyak: 0 });
    c.jumlah += selang;
    c.banyak++;
    if (c.banyak < 20) return;
    const rata = c.jumlah / c.banyak;
    this._catatan = null;
    if (this._semula && rata > this._semula * 0.85) {
      this._mutu /= 0.75;
      this._cukup = true;
    } else if (rata > 26 && this._mutu > 0.5) {
      this._mutu *= 0.75;
      this._semula = rata;
    } else {
      this._semula = 0;
      return;
    }
    this._ukur();
  },

  hitungKamera() {
    const { x: w, y: h } = this._peta.getSize();
    const k = this.kamera;
    const jauh = Math.max(w, h) * 1.15;
    const [sm, cm, sp, cp] = [
      Math.sin(k.miring),
      Math.cos(k.miring),
      Math.sin(k.putar),
      Math.cos(k.putar),
    ];
    const putarkan = ([x, y, z]) => [x * cp - y * sp, x * sp + y * cp, z];
    const kanan = putarkan([1, 0, 0]);
    const atas = putarkan([0, cm, sm]);
    const depan = putarkan([0, sm, -cm]);
    let pusat;
    let bidik;
    let skala;
    if (k.belah > 0) {
      pusat = [this.gempa.bujur, keY(this.gempa.lintang)];
      bidik = [k.bidikX, k.bidikY];
      skala = k.skala;
    } else {
      const c = this._peta.containerPointToLatLng([w / 2, h / 2]);
      pusat = [c.lng, keY(c.lat)];
      bidik = [w / 2, h / 2];
      skala = skalaZoom(this._peta.getZoom());
    }
    const mata = depan.map((v, i) => -v * jauh + kanan[i] * k.geserX + atas[i] * k.geserY);
    mata[2] += k.zTuju;
    return { w, h, jauh, kanan, atas, depan, pusat, bidik, skala, mata, potong: [sp, -cp] };
  },

  // titik di ruang kamera (px dari titik bidik, z ke atas) menjadi letak di layar
  keLayar(c, [x, y, z]) {
    const r = [x - c.mata[0], y - c.mata[1], z - c.mata[2]];
    const titik = (v) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2];
    const f = c.jauh / Math.max(titik(c.depan), 1);
    return [
      c.bidik[0] + titik(c.kanan) * f + this.kamera.geserX,
      c.bidik[1] - titik(c.atas) * f - this.kamera.geserY,
    ];
  },

  // kedalaman dan tebal keempat lapis lempeng di satu tempat
  lempeng(bujur, y) {
    const { barat, timur, selatan, utara } = this._bidang;
    const { lebar, tinggi, angka, tebal } = this._lempeng;
    const x = Math.min(
      Math.max(((bujur - barat) / (timur - barat)) * lebar - 0.5, 0),
      lebar - 1.001,
    );
    const b = Math.min(
      Math.max(((utara - y) / (utara - selatan)) * tinggi - 0.5, 0),
      tinggi - 1.001,
    );
    const [i, j] = [Math.floor(x), Math.floor(b)];
    const [fx, fy] = [x - i, b - j];
    const hasil = [];
    for (let n = 0; n < 4; n++) {
      const baca = (isi) => {
        const di = (a, c) => isi[(c * lebar + a) * 4 + n];
        return (
          (di(i, j) * (1 - fx) + di(i + 1, j) * fx) * (1 - fy) +
          (di(i, j + 1) * (1 - fx) + di(i + 1, j + 1) * fx) * fy
        );
      };
      hasil.push({ dalam: baca(angka) / 8, tebal: (baca(tebal) / 255) * 72 });
    }
    return hasil;
  },

  // paling banyak sekali per bingkai layar; permintaan berikutnya menunggu bingkai sesudahnya
  gambar() {
    if (document.timeline.currentTime !== this._bingkai) this._segera();
    else
      this._tunda ??= requestAnimationFrame(() => {
        this._tunda = null;
        this._segera();
      });
  },

  // saat peta digeser, kanvasnya harus serempak dengan titik-titik di atasnya
  _segera() {
    cancelAnimationFrame(this._tunda);
    this._tunda = null;
    this._bingkai = document.timeline.currentTime;
    this._lukis();
  },

  _lukis() {
    const gl = this._gl;
    if (!gl || !this._peta?._loaded) return;
    const k = this.kamera;
    const c = this.hitungKamera();
    const g = this.gempa ?? { bujur: 0, lintang: 0, dalam: 0 };
    const pxKm = c.skala / (kmPerDerajat * Math.cos((g.lintang * Math.PI) / 180));
    const bersama = (u) => {
      gl.uniform2f(u.uLayar, c.w, c.h);
      gl.uniform1f(u.uRapat, this._rapat);
      gl.uniform2f(u.uPusat, ...c.pusat);
      gl.uniform2f(u.uBidik, ...c.bidik);
      gl.uniform1f(u.uSkala, c.skala);
      gl.uniform3f(u.uMata, ...c.mata);
      gl.uniformMatrix3fv(u.uArah, false, [...c.kanan, ...c.atas, ...c.depan]);
      gl.uniform1f(u.uFokus, c.jauh);
      gl.uniform2f(u.uLensa, k.geserX, k.geserY);
      gl.uniform1f(u.uTebal, k.tebal);
      gl.uniform3f(u.uGempa, g.bujur, keY(g.lintang), g.dalam);
      gl.uniform1f(u.uPxKm, pxKm);
      gl.uniform1f(u.uBelah, k.belah);
      gl.uniform3f(u.uPotong, ...c.potong, k.pisau);
      gl.uniform1f(u.uJari, k.jari);
      gl.uniform1f(u.uAlas, k.alas);
    };
    gl.viewport(0, 0, this._kanvas.width, this._kanvas.height);
    gl.useProgram(this._program);
    gl.bindVertexArray(this._layarPenuh);
    bersama(this._u);
    gl.uniform1f(this._u.uSusun, k.susun);
    gl.uniform1f(this._u.uDetik, this.detik);
    gl.uniform1f(this._u.uKuat, this.kuat);
    const [laut, langit] = [keRgb(LAUT), keRgb(LANGIT)];
    gl.uniform3fv(
      this._u.uLatar,
      laut.map((v, i) => v + (langit[i] - v) * k.langit),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (this._jejak && (this.jejakTampak || (k.belah > 0 && k.pisau > -4))) {
      const j = this._jejak;
      gl.useProgram(j.p);
      gl.bindVertexArray(j.v);
      bersama(j.u);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.POINTS, 0, j.banyak);
      gl.disable(gl.BLEND);
    }
  },
});
