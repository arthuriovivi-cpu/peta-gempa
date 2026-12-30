// Mengambil dan merapikan data gempa terbuka BMKG (https://www.bmkg.go.id/data/gempabumi).

const ALAMAT = {
  terbaru: "https://www.bmkg.go.id/publik/gempa",
  dirasakan: "https://www.bmkg.go.id/publik/gempa/dirasakan",
  m5: "https://www.bmkg.go.id/publik/gempa/m5",
};
// halaman BMKG tempat gempa itu tercantum
export const halamanBmkg = (g) =>
  `https://www.bmkg.go.id/gempabumi/${g.dirasakan.length ? "gempabumi-dirasakan" : "gempabumi-m5"}`;
export const HALAMAN_TSUNAMI = "https://www.bmkg.go.id/gempabumi/berpotensi-tsunami";
export const PETA_GUNCANGAN = "https://cdn.bmkg.go.id/";

const ARAH = {
  timurlaut: "timur laut",
  baratlaut: "barat laut",
  baratdaya: "barat daya",
  tenggara: "tenggara",
  utara: "utara",
  selatan: "selatan",
  timur: "timur",
  barat: "barat",
};
const DAERAH = {
  NAD: "Aceh",
  ACEH: "Aceh",
  SUMUT: "Sumatera Utara",
  SUMBAR: "Sumatera Barat",
  RIAU: "Riau",
  KEPRI: "Kepulauan Riau",
  JAMBI: "Jambi",
  BENGKULU: "Bengkulu",
  SUMSEL: "Sumatera Selatan",
  BABEL: "Bangka Belitung",
  LAMPUNG: "Lampung",
  BANTEN: "Banten",
  JABAR: "Jawa Barat",
  JATENG: "Jawa Tengah",
  DIY: "DI Yogyakarta",
  JATIM: "Jawa Timur",
  BALI: "Bali",
  NTB: "Nusa Tenggara Barat",
  NTT: "Nusa Tenggara Timur",
  KALBAR: "Kalimantan Barat",
  KALTENG: "Kalimantan Tengah",
  KALSEL: "Kalimantan Selatan",
  KALTIM: "Kalimantan Timur",
  KALTARA: "Kalimantan Utara",
  SULUT: "Sulawesi Utara",
  GORONTALO: "Gorontalo",
  SULTENG: "Sulawesi Tengah",
  SULBAR: "Sulawesi Barat",
  SULSEL: "Sulawesi Selatan",
  SULTRA: "Sulawesi Tenggara",
  MALUKU: "Maluku",
  MALUT: "Maluku Utara",
  PAPUA: "Papua",
  PABAR: "Papua Barat",
  PAPUABRT: "Papua Barat",
};
// nama yang ditulis BMKG tanpa spasi dan tidak bisa ditebak dari kata arah
const KHUSUS = { SABURAIJUA: "Sabu Raijua", ROTENDAO: "Rote Ndao" };
const AKHIRAN = /(BARATDAYA|BARATLAUT|TIMURLAUT|TENGGARA|BAGIAN|TENGAH|SELATAN|UTARA|TIMUR|BARAT)$/;

const huruf = (kata) => kata.charAt(0).toUpperCase() + kata.slice(1).toLowerCase();

function pisahKata(nama) {
  if (KHUSUS[nama]) return KHUSUS[nama];
  const awal = nama.match(/^(PULAU|KEPULAUAN)(?=[A-Z]{3})/)?.[0] ?? "";
  let sisa = nama.slice(awal.length);
  const ekor = [];
  for (let m = sisa.match(AKHIRAN); m && m[0].length < sisa.length - 2; m = sisa.match(AKHIRAN)) {
    ekor.unshift(m[0]);
    sisa = sisa.slice(0, -m[0].length);
  }
  return [awal, sisa, ...ekor].filter(Boolean).map(huruf).join(" ");
}

// "99 km BaratDaya KEP-MENTAWAI-SUMBAR" -> "99 km barat daya Kep. Mentawai, Sumatera Barat"
export function rapikanWilayah(teks) {
  const bersih = teks.trim().replace(/\s+/g, " ");
  const kalimat = bersih.match(/^Pusat gempa (?:berada )?(di laut|di darat)\s*(.*)$/i);
  const sisa = kalimat ? kalimat[2] : bersih;
  const m = sisa.match(/^(\d+(?:[.,]\d+)?) km (?:arah )?(.+)$/i);
  if (!m)
    return {
      letak: kalimat?.[1].toLowerCase() ?? null,
      teks: sisa || bersih,
      tempat: sisa || bersih,
    };
  let arah = "";
  let tempat = m[2];
  const kata = tempat.match(
    /^(timur ?laut|barat ?laut|barat ?daya|tenggara|utara|selatan|timur|barat)\b\s*(.*)$/i,
  );
  if (kata) {
    arah = ARAH[kata[1].toLowerCase().replace(" ", "")];
    tempat = kata[2];
  }
  if (/^[A-Z0-9.\- ]+$/.test(tempat)) {
    const bagian = tempat.replace(/^KEP-/, "KEP.").split("-");
    const daerah = bagian.length > 1 ? DAERAH[bagian.at(-1)] : null;
    if (daerah) bagian.pop();
    const nama = bagian.map((b) =>
      b
        .split(/(?<=KEP\.)|\s+/)
        .map((k) => (k === "KEP." ? "Kep." : pisahKata(k)))
        .join(" "),
    );
    // "TOLI-TOLI" dan "TAHUNA-KEP.SANGIHE" memakai tanda hubung untuk dua hal yang berbeda
    const kembar = nama.length === 2 && nama[0] === nama[1];
    tempat = [kembar ? nama.join("-") : nama.join(", "), daerah].filter(Boolean).join(", ");
  } else {
    tempat = tempat.replace(/^Kep-/, "Kep. ").replace(/\butara\b/, "Utara");
  }
  return {
    letak: kalimat?.[1].toLowerCase() ?? null,
    teks: `${m[1]} km ${arah ? `${arah} ` : ""}${tempat}`,
    tempat: tempat.split(",")[0].replace(/^(Kab|Kota)\.? /, ""),
  };
}

const ROMAWI = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
  IX: 9,
  X: 10,
  XI: 11,
  XII: 12,
};

// "II - III Plered, II Cipanas" -> [{mmi:"II-III", angka:3, tempat:"Plered"}, ...]
export function uraiDirasakan(teks) {
  const hasil = [];
  for (const potong of (typeof teks === "string" ? teks : "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)) {
    const m = potong.match(/^([IVX]+)(?:\s*-\s*([IVX]+))?\s+(.+)$/);
    if (m && ROMAWI[m[1]]) {
      hasil.push({
        mmi: m[2] ? `${m[1]}-${m[2]}` : m[1],
        angka: ROMAWI[m[2] ?? m[1]] ?? ROMAWI[m[1]],
        tempat: m[3].trim(),
      });
    } else if (hasil.length) {
      hasil.at(-1).tempat += `, ${potong}`; // lanjutan nama tempat sebelumnya
    }
  }
  return hasil;
}

// "Tidak berpotensi tsunami" itu aman; kalimat lain yang menyebut tsunami dianggap peringatan
export const awasTsunami = (teks) =>
  /tsunami/i.test(teks.replace(/tidak (ada )?(ber)?potensi tsunami/gi, ""));

export function uraiGempa(g, asal) {
  const waktu = Date.parse(g?.DateTime);
  const [lintang, bujur] = String(g?.Coordinates ?? "")
    .split(",")
    .map(Number);
  const besar = Number.parseFloat(g?.Magnitude);
  const dalam = Number.parseFloat(g?.Kedalaman);
  if (![waktu, lintang, bujur, besar, dalam].every(Number.isFinite)) return null;
  if (Math.abs(lintang) > 90 || Math.abs(bujur) > 180) return null;
  return {
    id: new Date(waktu).toISOString().replace(/\D/g, "").slice(0, 14),
    waktu,
    lintang,
    bujur,
    besar,
    dalam: Math.max(dalam, 0),
    wilayah: rapikanWilayah(String(g.Wilayah ?? "")),
    dirasakan: uraiDirasakan(g.Dirasakan),
    potensi: /tsunami/i.test(g.Potensi) ? String(g.Potensi).trim() : "",
    guncangan: /^[\w.-]+\.jpg$/i.test(g.Shakemap ?? "") ? g.Shakemap : "",
    asal: [asal],
  };
}

// satu gempa bisa muncul di beberapa daftar; keterangannya digabung
export function gabung(daftar) {
  const semua = new Map();
  for (const g of daftar.filter(Boolean)) {
    let lama = semua.get(g.id);
    if (lama && Math.hypot(lama.lintang - g.lintang, lama.bujur - g.bujur) > 3) {
      // dua gempa berbeda di detik yang sama
      g.id += "b";
      lama = semua.get(g.id);
    }
    if (!lama) {
      semua.set(g.id, { ...g });
      continue;
    }
    lama.asal = [...new Set([...lama.asal, ...g.asal])];
    lama.dirasakan = lama.dirasakan.length ? lama.dirasakan : g.dirasakan;
    // kalau keterangannya berbeda, peringatan tsunami yang dipakai
    if (!lama.potensi || (awasTsunami(g.potensi) && !awasTsunami(lama.potensi)))
      lama.potensi = g.potensi;
    lama.guncangan ||= g.guncangan;
    if (!lama.wilayah.letak && g.wilayah.letak) lama.wilayah = g.wilayah;
  }
  return [...semua.values()].sort((a, b) => a.waktu - b.waktu);
}

export function uraiSemua(isi) {
  const daftar = [];
  for (const asal of ["terbaru", "dirasakan", "m5"]) {
    const g = isi[asal]?.Infogempa?.gempa;
    for (const satu of Array.isArray(g) ? g : [g]) {
      try {
        daftar.push(uraiGempa(satu, asal));
      } catch {
        // satu baris yang rusak tidak boleh menggagalkan semuanya
      }
    }
  }
  return gabung(daftar);
}

// Mengambil ketiga daftar sekaligus. Kalau setelah `sabar` milidetik masih ada yang belum menjawab,
// yang sudah datang dikirim lebih dulu lewat sebagian().
export async function ambilBmkg({ ambil = fetch, sebagian, sabar = 2500 } = {}) {
  const isi = {};
  let lewat = false;
  const kirim = () => {
    const gempa = lewat && sebagian ? uraiSemua(isi) : [];
    if (gempa.length) sebagian({ gempa, lengkap: false });
  };
  const tugas = Object.entries(ALAMAT).map(async ([nama, alamat]) => {
    const r = await ambil(alamat, { signal: AbortSignal.timeout?.(15_000) });
    if (!r.ok) throw new Error(`BMKG menjawab ${r.status}`);
    isi[nama] = await r.json();
    kirim();
  });
  const tunda = setTimeout(() => {
    lewat = true;
    kirim();
  }, sabar);
  const jawaban = await Promise.allSettled(tugas);
  clearTimeout(tunda);
  const gempa = uraiSemua(isi);
  if (!gempa.length) throw new Error("Data BMKG tidak terbaca");
  return { gempa, lengkap: jawaban.every((j) => j.status === "fulfilled") };
}

export const cocokSaring = {
  semua: () => true,
  dirasakan: (g) => g.dirasakan.length > 0,
  m5: (g) => g.besar >= 5,
};
