// Gerak peta: mendekat halus, terbang ke satu titik, dan mata yang mengikuti tetikus.
/* global L */

import { batasi, kurangiGerak } from "./gerak.js";
import { keY } from "./peta-kertas.js";

const INDONESIA = { selatan: -10.6, barat: 95, utara: 5.8, timur: 141 };

export function buatPetaLeaflet(id) {
  return L.map(id, {
    zoomControl: false,
    attributionControl: false,
    zoomSnap: 0,
    zoomAnimation: false, // gerak zoomnya diatur di sini, supaya kanvas dan titik selalu serempak
    scrollWheelZoom: false,
    doubleClickZoom: false,
    boxZoom: false,
    minZoom: 3.3,
    maxZoom: 8.6,
    maxBounds: [
      [-80, 30],
      [78, 200],
    ],
    maxBoundsViscosity: 0.7,
    inertiaDeceleration: 2600,
    keyboardPanDelta: 90,
  }).setView([-2.4, 118], 5);
}

// ruang() = bagian layar yang tidak tertutup lembar; terkunci() = peta sedang tidak boleh digerakkan
export function buatNavigasi(peta, { ruang, terkunci }) {
  // menaruh satu titik peta di tengah ruang kosong
  const arahkan = ([lintang, bujur], zoom, detik = 1.1) => {
    const r = ruang();
    const { x, y } = peta.getSize();
    const geser = L.point(r.x + r.w / 2 - x / 2, r.y + r.h / 2 - y / 2);
    const tuju = peta.unproject(peta.project([lintang, bujur], zoom).subtract(geser), zoom);
    berhenti();
    if (kurangiGerak() || !detik) peta.setView(tuju, zoom, { animate: false });
    else peta.flyTo(tuju, zoom, { duration: detik });
  };

  const zoomMuat = (derajatLebar, derajatTinggi) => {
    const r = ruang();
    // di layar yang sangat pendek lebih baik sedikit terpotong daripada terlalu jauh
    const px = Math.min(r.w / derajatLebar, Math.max(r.h, 130) / derajatTinggi);
    return batasi(Math.log2((px * 360) / 256), peta.getMinZoom(), peta.getMaxZoom());
  };

  const lihatSemua = (detik) => {
    const { selatan, barat, utara, timur } = INDONESIA;
    const zoom = zoomMuat(timur - barat + 2, keY(utara) - keY(selatan) + 3);
    arahkan([(selatan + utara) / 2, (barat + timur) / 2], zoom, detik);
  };

  // zoom mengejar tujuannya sedikit demi sedikit
  let tujuan = null;
  let jangkar = null;
  let bingkai = 0;
  const berhenti = () => {
    cancelAnimationFrame(bingkai);
    bingkai = 0;
    tujuan = null;
    peta.stop();
  };
  const dekatkan = (selisih, titik) => {
    peta.stop();
    tujuan = batasi((tujuan ?? peta.getZoom()) + selisih, peta.getMinZoom(), peta.getMaxZoom());
    jangkar = titik;
    if (bingkai) return;
    let sebelum = performance.now();
    const langkah = (t) => {
      const zoom = peta.getZoom();
      const f = kurangiGerak() ? 1 : 1 - Math.exp(-Math.max(t - sebelum, 1) / 80);
      sebelum = t;
      const sampai = Math.abs(tujuan - zoom) < 0.004 || f === 1;
      peta.setZoomAround(jangkar, sampai ? tujuan : zoom + (tujuan - zoom) * f, { animate: false });
      if (sampai) {
        bingkai = 0;
        tujuan = null;
      } else bingkai = requestAnimationFrame(langkah);
    };
    bingkai = requestAnimationFrame(langkah);
  };
  const tengah = () => {
    const r = ruang();
    return L.point(r.x + r.w / 2, r.y + r.h / 2);
  };

  peta.getContainer().addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (terkunci()) return;
      const skala = e.deltaMode === 1 ? 0.05 : e.ctrlKey ? 0.012 : 0.0024;
      dekatkan(batasi(-e.deltaY * skala, -0.8, 0.8), peta.mouseEventToContainerPoint(e));
    },
    { passive: false },
  );
  peta.on("dblclick", (e) => terkunci() || dekatkan(1, e.containerPoint));

  const kunci = (ya) => {
    berhenti();
    for (const h of [peta.dragging, peta.touchZoom, peta.keyboard])
      h?.[ya ? "disable" : "enable"]();
  };

  return { arahkan, zoomMuat, lihatSemua, dekatkan: (s) => dekatkan(s, tengah()), berhenti, kunci };
}

// mata bergeser mengikuti tetikus, jadi lembar kertasnya terasa bertingkat
export function ikutiTetikus(lapisan, bolehkah) {
  const m = { x: 0, y: 0, tx: 0, ty: 0, terakhir: 0 };
  const langkah = (t) => {
    const lapis = lapisan();
    if (!lapis || !bolehkah()) {
      m.terakhir = 0;
      return;
    }
    const f = 1 - Math.exp(-batasi(t - m.terakhir, 0, 60) / 130);
    m.terakhir = t;
    m.x += (m.tx - m.x) * f;
    m.y += (m.ty - m.y) * f;
    Object.assign(lapis.kamera, { geserX: m.x, geserY: m.y });
    lapis.gambar();
    if (Math.hypot(m.tx - m.x, m.ty - m.y) > 1.5) requestAnimationFrame(langkah);
    else m.terakhir = 0;
  };
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || e.buttons || kurangiGerak() || !lapisan() || !bolehkah())
      return;
    m.tx = (e.clientX / innerWidth - 0.5) * 520;
    m.ty = (0.5 - e.clientY / innerHeight) * 380;
    if (m.terakhir) return;
    m.terakhir = performance.now();
    requestAnimationFrame(langkah);
  });
}
