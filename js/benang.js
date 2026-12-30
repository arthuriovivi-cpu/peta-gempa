// Garis dari gempa ke kotamu, keping P dan S di muka gelombang, dan cincin SVG kalau tidak ada WebGL.

import { el } from "./gerak.js";

const RAD = Math.PI / 180;

// titik sejauh `derajat` dari gempa ke arah tertentu (radian, dari utara searah jarum jam)
export function titikPada(gempa, derajat, arah) {
  const l = gempa.lintang * RAD;
  const d = derajat * RAD;
  const lintang = Math.asin(Math.sin(l) * Math.cos(d) + Math.cos(l) * Math.sin(d) * Math.cos(arah));
  const bujur = Math.atan2(
    Math.sin(arah) * Math.sin(d) * Math.cos(l),
    Math.cos(d) - Math.sin(l) * Math.sin(lintang),
  );
  return [lintang / RAD, gempa.bujur + bujur / RAD];
}

export function arahKe(gempa, tempat) {
  const db = (tempat.bujur - gempa.bujur) * RAD;
  const [a, b] = [gempa.lintang * RAD, tempat.lintang * RAD];
  return Math.atan2(
    Math.sin(db) * Math.cos(b),
    Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(db),
  );
}

export function buatBenang(peta, svg) {
  const garis = el("line", { class: "jarak" });
  const cincin = [el("path", { class: "cincin p" }), el("path", { class: "cincin s" })];
  const keping = ["p", "s"].map((n) =>
    el("div", { class: `keping ${n}`, "aria-hidden": "true", hidden: true }, n.toUpperCase()),
  );
  peta.getContainer().after(...keping);

  const tarik = (gempa, kota) => {
    if (!gempa || !kota) {
      garis.remove();
      return;
    }
    const a = peta.latLngToContainerPoint([gempa.lintang, gempa.bujur]);
    const b = peta.latLngToContainerPoint([kota.lintang, kota.bujur]);
    for (const [n, v] of Object.entries({ x1: a.x, y1: a.y, x2: b.x, y2: b.y }))
      garis.setAttribute(n, v);
    if (!garis.isConnected) svg.prepend(garis);
  };

  // kotak-kotak kecil sepanjang garis, supaya nama kota tidak ditaruh di atasnya
  const kotak = () => {
    if (!garis.isConnected) return [];
    const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((n) => Number(garis.getAttribute(n)));
    const banyak = Math.min(Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 16), 150);
    return Array.from({ length: banyak }, (_, i) => {
      const f = (i + 0.5) / banyak;
      const [x, y] = [x1 + (x2 - x1) * f, y1 + (y2 - y1) * f];
      return [x - 7, y - 7, x + 7, y + 7];
    });
  };

  // letak = dua titik layar [x, y] atau null
  const taruhKeping = (letak) => {
    keping.forEach((k, i) => {
      k.hidden = !letak[i];
      if (letak[i])
        k.style.transform = `translate(${letak[i][0].toFixed(1)}px,${letak[i][1].toFixed(1)}px)`;
    });
  };

  const diPeta = (gempa, kota, jauh) => {
    const arah = kota ? arahKe(gempa, kota) : 0.85;
    return jauh.map((d) => {
      if (d < 0.25) return null;
      const p = peta.latLngToContainerPoint(titikPada(gempa, d, arah));
      return [p.x, p.y];
    });
  };

  const gambarCincin = (gempa, jauh) => {
    cincin.forEach((c, i) => {
      let d = "";
      for (let a = 0; jauh[i] > 0.05 && a <= 72; a++) {
        const { x, y } = peta.latLngToContainerPoint(titikPada(gempa, jauh[i], (a * Math.PI) / 36));
        d += `${a ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      c.setAttribute("d", d);
    });
    if (!cincin[0].isConnected) svg.append(...cincin);
  };

  const bersihkan = () => {
    taruhKeping([null, null]);
    for (const c of cincin) c.remove();
  };

  return { tarik, kotak, taruhKeping, diPeta, gambarCincin, bersihkan };
}
