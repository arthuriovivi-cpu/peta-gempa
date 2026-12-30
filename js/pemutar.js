// Pemutar gelombang: waktu sejak gempa bisa diputar, dijeda, dan digeser.

import { angka, lama } from "./format.js";
import { batasi, el } from "./gerak.js";

const LAMA_PUTAR = 13; // detik di layar dari awal sampai akhir

const IKON = {
  putar: "M8 5l11 7-11 7z",
  jeda: "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z",
  ulang: "M12 5a7 7 0 1 0 7 7h-2.6A4.4 4.4 0 1 1 12 7.6V11l5.5-4.5L12 2z",
};

export function buatPemutar(wadah, { saatDetik, saatTutup }) {
  let detik = 0;
  let akhir = 100;
  let main = false;
  let bingkai = 0;
  let kini = 0;

  const ikon = el("path", {});
  const tombol = el(
    "button",
    { type: "button", class: "main", onclick: () => (main ? jeda() : putar()) },
    el("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, ikon),
  );
  const waktu = el("b", {});
  const laju = el("span", {});
  const geser = el("input", {
    type: "range",
    min: 0,
    max: 100,
    step: 0.5,
    value: 0,
    "aria-label": "Waktu sejak gempa",
  });
  const tanda = el("div", { class: "tanda", "aria-hidden": "true" });
  const jauh = { p: el("b", {}), s: el("b", {}) };
  wadah.append(
    el(
      "div",
      { class: "pemutar-atas" },
      tombol,
      el("p", { class: "waktunya" }, waktu, laju),
      el("button", { type: "button", class: "tautan", onclick: () => tutup() }, "Tutup"),
    ),
    el("div", { class: "lintasan" }, geser, tanda),
    el(
      "ul",
      { class: "tiba" },
      el("li", {}, el("i", { class: "p" }, "P"), el("span", {}, "Gelombang P ", jauh.p)),
      el(
        "li",
        {},
        el("i", { class: "s" }, "S"),
        el("span", {}, "Gelombang S ", jauh.s, el("span", { class: "tambahan" }, ", lebih kuat")),
      ),
    ),
  );

  const pasangIkon = () => {
    const habis = !main && detik >= akhir;
    ikon.setAttribute("d", main ? IKON.jeda : habis ? IKON.ulang : IKON.putar);
    tombol.setAttribute("aria-label", main ? "Jeda" : habis ? "Putar ulang" : "Putar");
  };

  const sampai = (km) => (km > 0 ? `sudah ${angka(km)} km` : "belum sampai permukaan");

  const atur = (nilai) => {
    detik = batasi(nilai, 0, akhir);
    waktu.textContent = lama(detik);
    geser.value = detik;
    geser.style.setProperty("--isi", `${(detik / akhir) * 100}%`);
    geser.setAttribute("aria-valuetext", `${lama(detik)} setelah gempa`);
    const km = saatDetik(detik);
    if (km) {
      jauh.p.textContent = sampai(km.p);
      jauh.s.textContent = sampai(km.s);
    }
  };

  const langkah = (t) => {
    if (!main) return;
    const selang = batasi((t - kini) / 1000, 0, 0.1);
    kini = t;
    atur(detik + (selang * akhir) / LAMA_PUTAR);
    if (detik >= akhir) jeda();
    else bingkai = requestAnimationFrame(langkah);
  };

  const putar = () => {
    if (detik >= akhir) detik = 0;
    main = true;
    kini = performance.now();
    cancelAnimationFrame(bingkai);
    bingkai = requestAnimationFrame(langkah);
    pasangIkon();
  };
  const jeda = () => {
    main = false;
    cancelAnimationFrame(bingkai);
    pasangIkon();
  };
  const tutup = () => {
    if (wadah.hidden) return;
    const fokus = wadah.contains(document.activeElement);
    jeda();
    wadah.hidden = true;
    saatTutup(fokus);
  };

  geser.addEventListener("input", () => {
    jeda();
    atur(Number(geser.value));
    pasangIkon();
  });

  // tanda kapan P dan S sampai di kotamu; yang datang setelah detik terakhir tidak ditandai
  const tandaiKota = (tiba) =>
    tanda.replaceChildren(
      ...["p", "s"]
        .filter((n) => tiba && tiba[n] < akhir)
        .map((n) =>
          el("i", { style: `left:${(tiba[n] / akhir) * 100}%`, class: n }, n.toUpperCase()),
        ),
    );

  const buka = (batas) => {
    akhir = batas;
    geser.max = batas;
    laju.textContent = `setelah gempa, dipercepat ${angka(akhir / LAMA_PUTAR)} kali`;
    tandaiKota(null);
    wadah.hidden = false;
    atur(0);
    pasangIkon();
  };

  return {
    buka,
    tandaiKota,
    putar,
    jeda,
    tutup,
    terbuka: () => !wadah.hidden,
    berjalan: () => main,
    detik: () => detik,
    tombol,
  };
}
