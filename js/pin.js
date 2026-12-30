// Pin "kotamu" di peta; bisa diseret.
/* global L */

const GAMBAR = `<svg viewBox="0 0 30 38" aria-hidden="true"><path d="M15 1.5a13 13 0 0 1 13 13c0 8.5-9 15.5-13 21.5-4-6-13-13-13-21.500a13 13 0 0 1 13-13z"/><circle cx="15" cy="14.5" r="5"/></svg><b></b>`;

export function buatPin(peta, { saatGeser, saatLepas }) {
  let pin = null;
  const letak = () => {
    const { lat, lng } = pin.getLatLng();
    return { lintang: lat, bujur: lng };
  };
  const taruh = ({ nama, lintang, bujur }) => {
    if (!pin) {
      pin = L.marker([lintang, bujur], {
        draggable: true,
        autoPan: false,
        keyboard: false,
        zIndexOffset: 25_000,
        icon: L.divIcon({
          className: "pin",
          iconSize: [30, 38],
          iconAnchor: [15, 37],
          html: GAMBAR,
        }),
      }).addTo(peta);
      pin.on("drag", () => saatGeser(letak()));
      pin.on("dragend", () => saatLepas(letak()));
    }
    pin.setLatLng([lintang, bujur]);
    pin.getElement().querySelector("b").textContent = nama;
  };
  // namanya ditaruh di samping garis dari gempa, supaya tidak tertimpa gelombang yang lewat
  const hadap = (gempa) => {
    if (!pin) return;
    const { lat, lng } = pin.getLatLng();
    const [dx, dy] = [lng - gempa.bujur, lat - gempa.lintang];
    pin.getElement().dataset.nama =
      Math.abs(dx) > Math.abs(dy) ? "atas" : dx * dy > 0 ? "kiri" : "kanan";
  };
  // kotak layar yang dipakai pin dan namanya
  const kotak = () => {
    if (!pin) return [];
    const e = pin.getElement();
    return [e, e.querySelector("b")].map((x) => {
      const r = x.getBoundingClientRect();
      return [r.left, r.top, r.right, r.bottom];
    });
  };
  return { taruh, hadap, kotak };
}
