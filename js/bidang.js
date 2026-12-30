// Membaca data/peta.bin: bidang "nomor lembar" yang dibuat alat/buat-peta.py.

const KEPALA = 28;

// angka pecahan 16 bit (half float) supaya GPU bisa menghaluskannya sendiri
export function keHalf(angka) {
  if (angka <= 0) return 0;
  const pangkat = Math.floor(Math.log2(angka));
  if (pangkat < -14) return Math.round(angka * 2 ** 24);
  return ((pangkat + 15) << 10) + Math.round((angka / 2 ** pangkat - 1) * 1024);
}

export function bukaSelisih(mentah, lebar, tinggi) {
  const banyak = lebar * tinggi;
  const angka = new Uint16Array(banyak);
  for (let i = 0; i < banyak; i++) {
    const lipat = (mentah[i] << 8) | mentah[banyak + i];
    const selisih = lipat & 1 ? -((lipat + 1) >> 1) : lipat >> 1;
    const kolom = i % lebar;
    const kiri = kolom ? angka[i - 1] : 0;
    const atas = i >= lebar ? angka[i - lebar] : 0;
    const kiriAtas = kolom && i >= lebar ? angka[i - lebar - 1] : 0;
    angka[i] = selisih + kiri + atas - kiriAtas;
  }
  return angka;
}

export async function urai(isi) {
  const kepala = new DataView(isi, 0, KEPALA);
  const nama = String.fromCharCode(...new Uint8Array(isi, 0, 4));
  if (nama !== "LNDU") throw new Error("Berkas peta tidak dikenal");
  const lebar = kepala.getUint16(4, true);
  const tinggi = kepala.getUint16(6, true);
  const halus = kepala.getUint16(10, true);
  const aliran = new Blob([isi.slice(KEPALA)])
    .stream()
    .pipeThrough(new DecompressionStream("deflate"));
  const mentah = new Uint8Array(await new Response(aliran).arrayBuffer());
  const angka = bukaSelisih(mentah, lebar, tinggi);
  const tabel = Uint16Array.from({ length: 17 * halus }, (_, i) => keHalf(i / halus));
  const half = new Uint16Array(angka.length);
  for (let i = 0; i < angka.length; i++) half[i] = tabel[angka[i]];
  return {
    lebar,
    tinggi,
    halus,
    angka,
    half,
    barat: kepala.getFloat32(12, true),
    timur: kepala.getFloat32(16, true),
    selatan: kepala.getFloat32(20, true),
    utara: kepala.getFloat32(24, true),
  };
}

// lempeng: empat lapis kedalaman (km) dan empat lapis tebal
export async function uraiLempeng(isi) {
  const kepala = new DataView(isi, 0, 8);
  const lebar = kepala.getUint16(4, true);
  const tinggi = kepala.getUint16(6, true);
  const aliran = new Blob([isi.slice(8)]).stream().pipeThrough(new DecompressionStream("deflate"));
  const mentah = new Uint8Array(await new Response(aliran).arrayBuffer());
  const banyak = lebar * tinggi;
  const angka = new Uint16Array(banyak * 4); // kedalaman x 8, untuk dibaca JavaScript
  const dalam = new Uint16Array(banyak * 4); // sama, dalam half float untuk GPU
  const tebal = new Uint8Array(banyak * 4);
  for (let lapis = 0; lapis < 4; lapis++) {
    const awal = lapis * 2 * banyak;
    for (let i = 0, nilai = 0, tipis = 0; i < banyak; i++) {
      if (i % lebar === 0) nilai = tipis = 0;
      const lipat = (mentah[awal + i] << 8) | mentah[awal + banyak + i];
      nilai = (nilai + (lipat & 1 ? -((lipat + 1) >> 1) : lipat >> 1)) & 65535;
      tipis = (tipis + mentah[(8 + lapis) * banyak + i]) & 255;
      angka[i * 4 + lapis] = nilai;
      dalam[i * 4 + lapis] = keHalf(nilai / 8);
      tebal[i * 4 + lapis] = tipis;
    }
  }
  return { lebar, tinggi, angka, dalam, tebal };
}

// katalog gempa lama: bujur, y peta, kedalaman, magnitudo
export async function uraiJejak(isi, keY) {
  const banyak = new DataView(isi, 0, 8).getUint32(4, true);
  const aliran = new Blob([isi.slice(8)]).stream().pipeThrough(new DecompressionStream("deflate"));
  const mentah = new Uint8Array(await new Response(aliran).arrayBuffer());
  const baca = (kolom, i) =>
    (mentah[kolom * 2 * banyak + i] << 8) | mentah[(kolom * 2 + 1) * banyak + i];
  const hasil = new Float32Array(banyak * 4);
  let bujur = 0;
  for (let i = 0; i < banyak; i++) {
    bujur = (bujur + baca(0, i)) & 65535;
    hasil.set([bujur / 100, keY(baca(1, i) / 100 - 90), baca(2, i), baca(3, i) / 10], i * 4);
  }
  return hasil;
}
