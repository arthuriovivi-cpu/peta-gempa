// Pembantu kecil: animasi, membuat elemen, dan dialog.

const tenang = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
export const kurangiGerak = () => Boolean(tenang?.matches);

export const melambat = (t) => 1 - (1 - t) ** 3;
export const lembut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const campur = (a, b, f) => a + (b - a) * f;
export const batasi = (n, a, b) => Math.min(Math.max(n, a), b);

// memanggil tiap(0..1) pada setiap bingkai; selesai bernilai false kalau dihentikan
export function animasi(ms, tiap, haluskan = melambat) {
  let berhenti = false;
  const selesai = new Promise((beres) => {
    const mulai = performance.now();
    const langkah = (kini) => {
      if (berhenti) return beres(false);
      const f = ms > 0 ? batasi((kini - mulai) / ms, 0, 1) : 1;
      tiap(haluskan(f));
      if (f < 1) requestAnimationFrame(langkah);
      else beres(true);
    };
    requestAnimationFrame(langkah);
  });
  return { selesai, henti: () => (berhenti = true) };
}

// membuat elemen: el("p", {class: "a"}, "teks", anak)
export function el(nama, sifat = {}, ...anak) {
  const svg = /^(svg|circle|path|g|line|text|defs)$/.test(nama);
  const e = svg
    ? document.createElementNS("http://www.w3.org/2000/svg", nama)
    : document.createElement(nama);
  for (const [k, v] of Object.entries(sifat)) {
    if (v === false || v == null) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...anak.flat().filter((a) => a != null && a !== false));
  return e;
}

// klik di luar kotaknya menutup dialog; klik di bantalannya atau menyeret teks ke luar tidak
export function tutupDariLuar(dialog) {
  let mulaiDiLuar = false;
  const diLuar = ({ clientX: x, clientY: y }) => {
    const r = dialog.getBoundingClientRect();
    return x < r.left || x > r.right || y < r.top || y > r.bottom;
  };
  dialog.addEventListener("pointerdown", (e) => (mulaiDiLuar = diLuar(e)));
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog && mulaiDiLuar && diLuar(e)) dialog.close();
  });
}
