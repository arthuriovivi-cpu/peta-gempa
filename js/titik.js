// Lubang gempa: lebar lubang = magnitudo, banyaknya lapisan yang tembus = kedalaman.
/* global L */

import { angka, magnitudo, tanggalJam } from "./format.js";
import { batasi } from "./gerak.js";

// batas kedalaman (km) tempat lubang menembus satu lapisan lagi, dan warnanya
const TEMBUS = [
  [0, "#ff9a3d"],
  [20, "#f4554d"],
  [60, "#ec4468"],
  [150, "#c22d7b"],
  [300, "#8e2478"],
  [500, "#561a63"],
];

export const jariTitik = (besar) => 2.3 * 1.45 ** besar;
export const lapisTembus = (dalam) => TEMBUS.filter(([batas]) => dalam > batas || !batas).length;
export const golongan = (dalam) => (dalam < 60 ? "dangkal" : dalam <= 300 ? "menengah" : "dalam");
// di peta yang jauh lubangnya mengecil, supaya tidak bertumpuk
export const skalaTitik = (zoom) => batasi(0.62 + (zoom - 3.6) * 0.32, 0.6, 1.1);

// gambar SVG lubang; gradasi bayangannya ada di pasangGradasi()
export function lubang(besar, dalam, r = jariTitik(besar)) {
  const n = lapisTembus(dalam);
  const bibir = batasi(r * 0.12, 1, 2);
  const sisi = r * 1.25 + 5;
  let isi = `<circle cx="${(r * 0.1 + 1).toFixed(1)}" cy="${(r * 0.16 + 2).toFixed(1)}" r="${(r + 3).toFixed(1)}" fill="url(#jatuh)"/>`;
  isi += `<circle r="${(r + bibir).toFixed(2)}" fill="#fff"/>`;
  for (let i = 0; i < n; i++) {
    const rr = (r * (1 - i / (n + 0.8))).toFixed(2);
    isi += `<circle r="${rr}" fill="${TEMBUS[i][1]}"/><circle r="${rr}" fill="url(#cekung)"/>`;
  }
  const s = (2 * sisi).toFixed(1);
  return `<svg class="lubang" width="${s}" height="${s}" viewBox="${-sisi} ${-sisi} ${s} ${s}" aria-hidden="true">${isi}</svg>`;
}

export function pasangGradasi() {
  const wadah = document.createElement("div");
  wadah.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <radialGradient id="cekung" cx="0.58" cy="0.63" r="0.62">
      <stop offset="0.62" stop-color="#2a0530" stop-opacity="0"/>
      <stop offset="1" stop-color="#2a0530" stop-opacity="0.62"/>
    </radialGradient>
    <radialGradient id="jatuh"><stop offset="0.72" stop-color="#062048" stop-opacity="0.42"/>
      <stop offset="1" stop-color="#062048" stop-opacity="0"/></radialGradient>
  </defs></svg>`;
  document.body.prepend(wadah.firstElementChild);
}

export function buatTitik(peta, saatPilih) {
  const kelompok = L.layerGroup().addTo(peta);
  const semua = new Map();
  let terpilih = null;

  const aturSkala = () =>
    peta.getContainer().style.setProperty("--skala-titik", skalaTitik(peta.getZoom()).toFixed(3));
  peta.on("zoom", aturSkala);
  aturSkala();

  // BMKG kadang mengubah letak atau magnitudonya; kalau begitu lubangnya dibuat ulang
  const ciri = (g) => [g.besar, g.dalam, g.lintang, g.bujur].join();
  const pasang = (daftar) => {
    const ada = new Map(daftar.map((g) => [g.id, ciri(g)]));
    for (const [id, { m, isi }] of semua) {
      if (ada.get(id) !== isi) {
        kelompok.removeLayer(m);
        semua.delete(id);
      }
    }
    for (const g of daftar) {
      if (semua.has(g.id)) continue;
      const r = jariTitik(g.besar);
      const sisi = Math.max(2 * r, 36);
      const ikon = L.divIcon({
        className: "titik",
        iconSize: [sisi, sisi],
        html: `<span class="titik-isi">${lubang(g.besar, g.dalam, r)}</span>`,
      });
      const dasar = Math.round((10 - g.besar) * 1000); // yang kecil di atas yang besar
      const m = L.marker([g.lintang, g.bujur], {
        icon: ikon,
        keyboard: false,
        zIndexOffset: dasar,
      });
      m.on("click", () => saatPilih(g.id));
      m.addTo(kelompok);
      const e = m.getElement();
      e.title = `M ${magnitudo(g.besar)} ${g.wilayah.tempat}, ${tanggalJam(g.waktu)}, sedalam ${angka(g.dalam)} km`;
      e.style.setProperty("--r", `${r.toFixed(1)}px`);
      semua.set(g.id, { m, dasar, isi: ciri(g) });
    }
    tandai(terpilih);
  };

  const tandai = (id) => {
    terpilih = id;
    for (const [kunci, { m, dasar }] of semua) {
      m.getElement()?.classList.toggle("dipilih", kunci === id);
      m.setZIndexOffset(kunci === id ? 20_000 : dasar);
    }
  };

  return { pasang, tandai };
}
