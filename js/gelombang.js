// Waktu tempuh gelombang gempa. Kecepatan di dalam bumi memakai model iasp91
// (Kennett & Engdahl, 1991), lalu persamaan eikonal diselesaikan pada irisan bumi:
// tiap titik diisi waktu kedatangan paling awal dari tetangga-tetangganya.

export const JARI_BUMI = 6371;

// kedalaman (km), kecepatan P, kecepatan S (km/detik); kedalaman kembar = batas lapisan
const IASP91 = [
  [0, 5.8, 3.36],
  [20, 5.8, 3.36],
  [20, 6.5, 3.75],
  [35, 6.5, 3.75],
  [35, 8.04, 4.47],
  [77.5, 8.045, 4.485],
  [120, 8.05, 4.5],
  [165, 8.175, 4.509],
  [210, 8.3, 4.518],
  [210, 8.3, 4.522],
  [260, 8.4825, 4.609],
  [310, 8.665, 4.696],
  [360, 8.8475, 4.783],
  [410, 9.03, 4.87],
  [410, 9.36, 5.07],
  [460, 9.528, 5.176],
  [510, 9.696, 5.282],
  [560, 9.864, 5.388],
  [610, 10.032, 5.494],
  [660, 10.2, 5.6],
  [660, 10.79, 5.95],
  [710, 10.9229, 6.0797],
  [760, 11.0558, 6.2095],
  [809.5, 11.144, 6.2474],
  [859, 11.23, 6.2841],
  [908.5, 11.314, 6.3199],
  [958, 11.396, 6.3546],
  [1007.5, 11.4761, 6.3883],
  [1057, 11.5543, 6.4211],
  [1106.5, 11.6308, 6.453],
  [1156, 11.7056, 6.4841],
  [1205.5, 11.7787, 6.5143],
  [1255, 11.8504, 6.5438],
  [1304.5, 11.9205, 6.5725],
  [1354, 11.9893, 6.6006],
  [1403.5, 12.0568, 6.628],
  [1453, 12.1231, 6.6547],
  [1502.5, 12.1881, 6.6809],
  [1552, 12.2521, 6.7066],
];

export function kecepatan(km, jenis) {
  const kolom = jenis === "S" ? 2 : 1;
  for (let i = 1; i < IASP91.length; i++) {
    const [a, b] = [IASP91[i - 1], IASP91[i]];
    if (km < b[0] || (km === b[0] && a[0] !== b[0] && IASP91[i + 1]?.[0] !== b[0])) {
      const f = b[0] === a[0] ? 0 : (km - a[0]) / (b[0] - a[0]);
      return a[kolom] + f * (b[kolom] - a[kolom]);
    }
  }
  return IASP91.at(-1)[kolom];
}

// kisi irisan bumi: mendatar 0-50 derajat, ke bawah 0-1400 km
export const KISI = { lebar: 501, dalam: 281, dDerajat: 0.1, dKm: 5 };

export function medanWaktu(dalamGempa, jenis, kisi = KISI) {
  const { lebar: n, dalam: m, dDerajat, dKm } = kisi;
  const dT = (dDerajat * Math.PI) / 180;
  const t = new Float64Array(n * m).fill(Infinity);
  const tetap = new Uint8Array(n * m);

  // kelambatan rata-rata di sekitar tiap baris, supaya batas lapisan tidak meloncat
  const lambat = new Float64Array(m);
  for (let j = 0; j < m; j++) {
    let jumlah = 0;
    for (let k = 0; k < 10; k++)
      jumlah += 1 / kecepatan(Math.max((j - 0.45 + k / 10) * dKm, 0), jenis);
    lambat[j] = jumlah / 10;
  }

  // di dekat sumber, gelombang dianggap lurus
  const rs = JARI_BUMI - dalamGempa;
  for (let j = 0; j < m; j++) {
    const r = JARI_BUMI - j * dKm;
    if (Math.abs(r - rs) > 45) continue;
    for (let i = 0; i < n; i++) {
      const jarak = Math.hypot(r * Math.sin(i * dT), r * Math.cos(i * dT) - rs);
      if (jarak > 45) break;
      let s = 0;
      for (let k = 0; k < 12; k++) {
        const f = (k + 0.5) / 12;
        const rr = Math.hypot(f * r * Math.sin(i * dT), rs + f * (r * Math.cos(i * dT) - rs));
        s += 1 / kecepatan(Math.max(JARI_BUMI - rr, 0), jenis);
      }
      t[j * n + i] = (jarak * s) / 12;
      tetap[j * n + i] = 1;
    }
  }

  const sapu = (teliti) => {
    for (let arah = 0; arah < 4; arah++) {
      const [j0, j1, dj] = arah & 1 ? [m - 1, -1, -1] : [0, m, 1];
      const [i0, i1, di] = arah & 2 ? [n - 1, -1, -1] : [0, n, 1];
      for (let j = j0; j !== j1; j += dj) {
        const h = (JARI_BUMI - j * dKm) * dT;
        const s = lambat[j];
        for (let i = i0; i !== i1; i += di) {
          const p = j * n + i;
          if (tetap[p]) continue;
          const kiri = i > 0 ? t[p - 1] : t[p + 1];
          const kanan = i < n - 1 ? t[p + 1] : Infinity;
          const atas = j > 0 ? t[p - n] : Infinity;
          const bawah = j < m - 1 ? t[p + n] : Infinity;
          let a = Math.min(kiri, kanan);
          let b = Math.min(atas, bawah);
          let ka = 1 / h;
          let kb = 1 / dKm;
          if (teliti) {
            const a2 =
              kiri <= kanan ? (i > 1 ? t[p - 2] : Infinity) : i < n - 2 ? t[p + 2] : Infinity;
            const b2 =
              atas <= bawah
                ? j > 1
                  ? t[p - 2 * n]
                  : Infinity
                : j < m - 2
                  ? t[p + 2 * n]
                  : Infinity;
            if (a2 <= a) [a, ka] = [(4 * a - a2) / 3, 1.5 / h];
            if (b2 <= b) [b, kb] = [(4 * b - b2) / 3, 1.5 / dKm];
          }
          let baru = Math.min(a + s / ka, b + s / kb);
          if (a < Infinity && b < Infinity) {
            const [qa, qb] = [ka * ka, kb * kb];
            const akar = (qa + qb) * s * s - qa * qb * (a - b) ** 2;
            if (akar >= 0) {
              const dua = (qa * a + qb * b + Math.sqrt(akar)) / (qa + qb);
              if (dua >= Math.max(a, b)) baru = dua;
            }
          }
          if (teliti ? baru < Infinity : baru < t[p]) t[p] = baru;
        }
      }
    }
  };
  sapu(false);
  sapu(false);
  sapu(true);
  sapu(true);
  sapu(true);
  return Float32Array.from(t);
}

// waktu tiba di permukaan pada jarak tertentu (derajat busur)
export function waktuTiba(medan, derajat, kisi = KISI) {
  const x = Math.min(Math.max(derajat / kisi.dDerajat, 0), kisi.lebar - 1.001);
  const i = Math.floor(x);
  return medan[i] + (x - i) * (medan[i + 1] - medan[i]);
}
