// Pita seismograf: daftar gempa dari kiri (lama) ke kanan (baru).

import { hari, jam, lalu, magnitudo } from "./format.js";
import { batasi, el, kurangiGerak } from "./gerak.js";
import { lubang } from "./titik.js";

const LEBAR = 124;
const TENGAH = 20;

// coretan getaran yang selalu sama untuk gempa yang sama: P pelan dulu, lalu S yang besar
export function coretan(id, besar, lebar = LEBAR) {
  let benih = Number(id.slice(-9)) || 7;
  const acak = () => (benih = (benih * 16807) % 2147483647) / 2147483647;
  const tinggi = batasi((besar - 2) / 4.8, 0.12, 1) ** 1.35 * 19;
  let d = `M0 ${TENGAH}`;
  let tanda = 1;
  for (let x = 3; x < lebar - 2; x += 1.9) {
    const p = x > 24 && x < 42 ? 0.2 : 0;
    const s = x >= 42 ? Math.min((x - 40) / 6, 1) * Math.exp(-(x - 46) / 17) : 0;
    tanda = -tanda;
    const y = TENGAH + tanda * (0.35 + 0.65 * acak()) * (0.5 + tinggi * Math.max(p, s));
    d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d}L${lebar} ${TENGAH}`;
}

function sel(g, namaHari, kini) {
  const lubangKecil = el("span", { class: "mini" });
  lubangKecil.innerHTML = lubang(g.besar, g.dalam, batasi(2.5 + (g.besar - 2) * 1.9, 3, 12));
  return el(
    "li",
    { class: namaHari ? "ganti-hari" : null, "data-hari": namaHari },
    el(
      "button",
      { type: "button", "data-id": g.id, tabindex: "-1" },
      el(
        "svg",
        { viewBox: `0 0 ${LEBAR} 40`, width: LEBAR, height: 40, "aria-hidden": "true" },
        el("path", { d: coretan(g.id, g.besar) }),
      ),
      lubangKecil,
      el("b", {}, el("span", { class: "sr" }, "Magnitudo "), magnitudo(g.besar)),
      el("span", { class: "pukul" }, jam(g.waktu).replace(" WIB", "")),
      el("span", { class: "tempat" }, g.wilayah.tempat),
      el("span", { class: "sr" }, `, ${lalu(g.waktu, kini).toLowerCase()}`),
    ),
  );
}

export function buatPita(rel, saatPilih) {
  let daftar = [];
  let terpilih = null;
  let olehTangan = false; // pita sedang digulir dengan jari

  const tombol = (id) => rel.querySelector(`button[data-id="${id}"]`);

  let terpasang = "";
  const pasang = (gempa, pesanKosong, kini = Date.now()) => {
    daftar = gempa;
    // isinya sama saja: jangan dibuat ulang, supaya fokus papan ketik tidak hilang
    const ciri = JSON.stringify(
      gempa.map((g) => [g.id, g.besar, g.dalam, g.wilayah.tempat, lalu(g.waktu, kini)]),
    );
    if (ciri === terpasang && gempa.length) return;
    terpasang = ciri;
    const fokus = rel.contains(document.activeElement) && document.activeElement.dataset.id;
    const semula = letak(terpilih);
    if (!gempa.length) {
      rel.replaceChildren(el("li", { class: "kosong" }, pesanKosong));
      return;
    }
    let hariLalu = "";
    const isi = gempa.map((g) => {
      const h = hari(g.waktu, kini);
      const baru = h === hariLalu ? null : h;
      hariLalu = h;
      return sel(g, baru, kini);
    });
    rel.replaceChildren(...isi, el("li", { class: "sekarang", "aria-hidden": "true" }, "sekarang"));
    tandai(terpilih, false);
    // gempa baru menggeser urutannya; yang terpilih dijaga tetap di tempat yang sama di layar
    if (semula !== null && letak(terpilih) !== null) rel.scrollLeft += letak(terpilih) - semula;
    if (fokus) tombol(fokus)?.focus({ preventScroll: true });
  };
  const letak = (id) => {
    const b = tombol(id);
    return b ? b.parentElement.offsetLeft - rel.scrollLeft : null;
  };

  const tandai = (id, gulir = true) => {
    terpilih = id;
    for (const b of rel.querySelectorAll("button")) {
      const kena = b.dataset.id === id;
      if (kena) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
      b.tabIndex = kena ? 0 : -1;
    }
    const b = tombol(id);
    if (!b) {
      const terakhir = [...rel.querySelectorAll("button")].at(-1);
      if (terakhir) terakhir.tabIndex = 0;
    } else if (gulir) {
      olehTangan = false;
      const kiri = b.parentElement.offsetLeft - (rel.clientWidth - LEBAR) / 2;
      rel.scrollTo({ left: kiri, behavior: kurangiGerak() ? "auto" : "smooth" });
    }
  };

  // geser pilihan ke gempa sebelum (-1) atau sesudahnya (1)
  const pindah = (arah) => {
    const kini = daftar.findIndex((g) => g.id === terpilih);
    const tuju = daftar[batasi(kini < 0 ? daftar.length - 1 : kini + arah, 0, daftar.length - 1)];
    if (tuju && tuju.id !== terpilih) saatPilih(tuju.id);
    return tuju;
  };

  rel.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-id]");
    if (b && !tahan) saatPilih(b.dataset.id);
  });

  rel.addEventListener("keydown", (e) => {
    const arah = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity }[e.key];
    if (!arah || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const tuju = pindah(arah);
    if (tuju) tombol(tuju.id)?.focus({ preventScroll: true });
  });

  // di layar sentuh: gempa yang berhenti di tengah pita langsung dipilih
  let tunda = 0;
  rel.addEventListener("touchstart", () => (olehTangan = true), { passive: true });
  rel.addEventListener(
    "scroll",
    () => {
      clearTimeout(tunda);
      if (!olehTangan) return;
      tunda = setTimeout(() => {
        const awal = rel.querySelector("li")?.offsetLeft ?? 0;
        const ke = Math.round((rel.scrollLeft + (rel.clientWidth - LEBAR) / 2 - awal) / LEBAR);
        const g = daftar[batasi(ke, 0, daftar.length - 1)];
        if (g && g.id !== terpilih) saatPilih(g.id, { dariPita: true });
      }, 160);
    },
    { passive: true },
  );

  // dengan tetikus: pita bisa ditarik
  let tahan = false;
  let mulai = null;
  rel.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button) return;
    tahan = false;
    mulai = { x: e.clientX, kiri: rel.scrollLeft, id: e.pointerId };
  });
  addEventListener("pointermove", (e) => {
    if (!mulai || e.pointerId !== mulai.id) return;
    const geser = e.clientX - mulai.x;
    if (Math.abs(geser) > 5) tahan = true;
    if (!tahan) return;
    rel.classList.add("ditarik");
    rel.scrollLeft = mulai.kiri - geser;
  });
  const lepas = () => {
    if (!mulai) return;
    mulai = null;
    rel.classList.remove("ditarik");
    setTimeout(() => (tahan = false));
  };
  addEventListener("pointerup", lepas);
  addEventListener("pointercancel", lepas);
  rel.addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || e.ctrlKey) return;
      // di ujung pita, rodanya kembali menggulir halaman
      const sisa =
        e.deltaY > 0 ? rel.scrollWidth - rel.clientWidth - rel.scrollLeft : rel.scrollLeft;
      if (sisa < 1) return;
      e.preventDefault();
      rel.scrollLeft += e.deltaY;
    },
    { passive: false },
  );

  return { pasang, tandai, pindah };
}
