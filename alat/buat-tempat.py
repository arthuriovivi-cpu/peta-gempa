"""Daftar kota, kabupaten, dan kecamatan dari GeoNames (CC BY 4.0) untuk pencarian dan penanda "dirasakan".

Satu baris per tempat: jenis|nama|nomor provinsi|lintang|bujur
jenis: T = kota, K = kabupaten, C = kecamatan. Baris pertama berisi nama-nama provinsi.

Pakai: python3 alat/buat-tempat.py ID.txt data/tempat.txt
"""

import re
import sys

PROVINSI = {
    "01": "Aceh", "26": "Sumatera Utara", "24": "Sumatera Barat", "37": "Riau", "40": "Kepulauan Riau",
    "05": "Jambi", "03": "Bengkulu", "32": "Sumatera Selatan", "35": "Kepulauan Bangka Belitung", "15": "Lampung",
    "33": "Banten", "04": "DKI Jakarta", "30": "Jawa Barat", "07": "Jawa Tengah", "10": "DI Yogyakarta",
    "08": "Jawa Timur", "02": "Bali", "17": "Nusa Tenggara Barat", "18": "Nusa Tenggara Timur",
    "11": "Kalimantan Barat", "13": "Kalimantan Tengah", "12": "Kalimantan Selatan", "14": "Kalimantan Timur",
    "42": "Kalimantan Utara", "31": "Sulawesi Utara", "34": "Gorontalo", "21": "Sulawesi Tengah",
    "41": "Sulawesi Barat", "38": "Sulawesi Selatan", "22": "Sulawesi Tenggara", "28": "Maluku",
    "29": "Maluku Utara", "39": "Papua Barat", "PD": "Papua Barat Daya", "36": "Papua", "PT": "Papua Tengah",
    "PE": "Papua Pegunungan", "PS": "Papua Selatan",
}
BUANG = re.compile(
    r"^(kabupaten administrasi|kota administrasi|kabupaten|kota adm\.?|kota|kecamatan|distrik)\s+"
    r"|\s+(regency|district|city|kabupaten|kecamatan)$",
    re.I,
)


def rapikan(nama):
    return BUANG.sub("", BUANG.sub("", nama.strip())).strip()


if __name__ == "__main__":
    masuk, keluar = sys.argv[1:3]
    urut = list(PROVINSI)
    kabupaten, pusat, kecamatan = [], {}, {}
    with open(masuk, encoding="utf-8") as f:
        for baris in f:
            k = baris.rstrip("\n").split("\t")
            nama, lat, lon, jenis, prov, kab = k[1], float(k[4]), float(k[5]), k[7], k[10], k[11]
            if prov not in PROVINSI:
                continue
            if jenis == "ADM2":
                kabupaten.append((nama, prov, kab, lat, lon))
            elif jenis in ("PPLA2", "PPLA", "PPLC") and kab:
                pusat.setdefault((prov, kab), (lat, lon))
            elif jenis == "ADM3":
                kecamatan.setdefault((rapikan(nama), prov, round(lat, 1), round(lon, 1)), (lat, lon))
    baris = ["|".join(PROVINSI[p] for p in urut)]
    for nama, prov, kab, lat, lon in sorted(kabupaten, key=lambda x: rapikan(x[0])):
        jenis = "T" if nama.lower().startswith("kota") else "K"
        lat, lon = pusat.get((prov, kab), (lat, lon))
        baris.append(f"{jenis}|{rapikan(nama)}|{urut.index(prov)}|{lat:.2f}|{lon:.2f}")
    for (nama, prov, _, _), (lat, lon) in sorted(kecamatan.items()):
        baris.append(f"C|{nama}|{urut.index(prov)}|{lat:.2f}|{lon:.2f}")
    with open(keluar, "w", encoding="utf-8") as f:
        f.write("\n".join(baris) + "\n")
    print(len(kabupaten), "kabupaten/kota,", len(kecamatan), "kecamatan")
