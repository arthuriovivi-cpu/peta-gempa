// Tulisan angka, jarak, dan waktu dalam bahasa Indonesia.

const ZONA = "Asia/Jakarta";
const bulat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const satu = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const jamFormat = new Intl.DateTimeFormat("id-ID", {
  timeZone: ZONA,
  hour: "2-digit",
  minute: "2-digit",
});
const hariFormat = new Intl.DateTimeFormat("id-ID", {
  timeZone: ZONA,
  weekday: "long",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const hariPendek = new Intl.DateTimeFormat("id-ID", {
  timeZone: ZONA,
  weekday: "long",
  day: "numeric",
  month: "short",
});
const kunciFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export const angka = (n) => bulat.format(n);
export const magnitudo = (n) => satu.format(n);
export const jam = (t) => `${jamFormat.format(t).replace(":", ".")} WIB`;
export const tanggal = (t) => hariFormat.format(t); // "Selasa, 29 Des 2026"
export const tanggalJam = (t) => `${hariPendek.format(t)}, ${jam(t)}`; // "Selasa, 29 Des, 23.36 WIB"

const nomorHari = (t) => Math.round(Date.parse(`${kunciFormat.format(t)}T00:00:00Z`) / 864e5);

// "Hari ini", "Kemarin", atau "27 Des"
export function hari(t, kini = Date.now()) {
  const selisih = nomorHari(kini) - nomorHari(t);
  if (selisih === 0) return "Hari ini";
  if (selisih === 1) return "Kemarin";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: ZONA,
    day: "numeric",
    month: "short",
  }).format(t);
}

export function lalu(t, kini = Date.now()) {
  const menit = Math.floor((kini - t) / 6e4);
  if (menit < 1) return "Baru saja";
  if (menit < 60) return `${menit} menit lalu`;
  const jamLewat = Math.floor(menit / 60);
  if (jamLewat < 24) return `${jamLewat} jam lalu`;
  const hariLewat = nomorHari(kini) - nomorHari(t);
  return hariLewat <= 1 ? "Kemarin" : `${hariLewat} hari lalu`;
}

export function lama(detik) {
  const s = Math.round(detik);
  if (s < 60) return `${s} detik`;
  const menit = Math.floor(s / 60);
  return s % 60 ? `${menit} menit ${s % 60} detik` : `${menit} menit`;
}

export const lamaSingkat = (detik) => {
  const s = Math.max(Math.round(detik), 0);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function jarak(km) {
  if (km < 10) return `${satu.format(km)} km`;
  return `${bulat.format(km)} km`;
}
