"""Mengubah data ketinggian ETOPO 2022 menjadi tumpukan lembar kertas untuk peta.

Hasilnya satu bidang H: bagian bulat = nomor lembar teratas di titik itu,
pecahannya = seberapa jauh titik itu dari tepi lembar. Shader cukup memotong H
di angka bulat, jadi tepinya tetap tajam di semua tingkat zoom.

Pakai: python3 alat/buat-peta.py sumber/etopo22.nc data/peta.bin
"""

import struct
import sys
import zlib

import numpy as np
from netCDF4 import Dataset
from scipy import ndimage as nd

# batas peta dalam derajat
BARAT, TIMUR, SELATAN, UTARA = 84.0, 152.0, -24.0, 20.0
LEBAR = 2040
JAUH = 5.0  # jarak tepi terjauh yang masih dicatat (dalam titik data)
HALUS = 128  # anak tangga di antara dua lembar

# tiap lembar: batas bawah (meter), kelembutan guntingan, dan luas serpihan terkecil
LEMBAR = [
    (-7000, 4.0, 500),
    (-6100, 6.0, 900),
    (-5200, 13.0, 3200),
    (-4300, 11.0, 2600),
    (-3200, 8.5, 1500),
    (-2200, 7.0, 1200),
    (-1200, 6.0, 1000),
    (-200, 4.5, 700),
    (-55, 4.5, 700),
    (0, 0.9, 10),
    (250, 3.0, 160),
    (700, 3.0, 160),
    (1300, 3.0, 140),
    (2000, 3.0, 120),
    (3000, 2.6, 60),
]


def ke_y(lintang):
    return np.degrees(np.log(np.tan(np.pi / 4 + np.radians(lintang) / 2)))


def ke_lintang(y):
    return np.degrees(2 * np.arctan(np.exp(np.radians(y))) - np.pi / 2)


def baca(berkas):
    d = Dataset(berkas)
    return np.asarray(d["latitude"][:]), np.asarray(d["longitude"][:]), np.asarray(d["z"][:], dtype=np.float32)


def buang_kecil(topeng, luas):
    """Hapus serpihan dan lubang yang terlalu kecil untuk digunting."""
    for isi in (True, False):
        label, n = nd.label(topeng == isi)
        ukuran = nd.sum_labels(np.ones_like(label), label, np.arange(n + 1))
        kecil = ukuran < luas
        kecil[0] = False
        topeng = np.where(kecil[label], not isi, topeng)
    return topeng


def buat(berkas):
    lat, lon, z = baca(berkas)
    y0, y1 = ke_y(SELATAN), ke_y(UTARA)
    tinggi = round(LEBAR * (y1 - y0) / (TIMUR - BARAT))
    rapat = 2  # dikerjakan dua kali lebih rapat, lalu diperkecil
    w, h = LEBAR * rapat, tinggi * rapat
    x = BARAT + (np.arange(w) + 0.5) / w * (TIMUR - BARAT)
    y = y1 - (np.arange(h) + 0.5) / h * (y1 - y0)
    baris = (ke_lintang(y) - lat[0]) / (lat[1] - lat[0])
    kolom = (x - lon[0]) / (lon[1] - lon[0])
    medan = nd.map_coordinates(z, np.meshgrid(baris, kolom, indexing="ij"), order=1, mode="nearest")

    jarak = []
    atas = np.ones((h, w), bool)
    for batas, halus, luas in LEMBAR:
        m = nd.gaussian_filter(medan, halus) >= batas
        m = buang_kecil(m, luas)
        # gunting ulang supaya tepinya luwes
        m = nd.gaussian_filter(m.astype(np.float32), 1.3 if batas == 0 else 3.5) >= 0.5
        m &= atas
        atas = m
        s = nd.distance_transform_edt(m) - nd.distance_transform_edt(~m)
        s = nd.gaussian_filter(s.astype(np.float32), 1.1)
        s = s.reshape(tinggi, rapat, LEBAR, rapat).mean((1, 3)) / rapat
        jarak.append(s)

    hasil = np.zeros((tinggi, LEBAR), np.float32)
    n = len(LEMBAR)
    for k in range(n + 1):
        bawah = np.clip(jarak[k - 1], 0, JAUH) if k > 0 else np.full_like(hasil, JAUH)
        naik = np.clip(-jarak[k], 0, JAUH) if k < n else np.full_like(hasil, JAUH)
        di_sini = np.ones_like(hasil, bool)
        if k > 0:
            di_sini &= jarak[k - 1] >= 0
        if k < n:
            di_sini &= jarak[k] < 0
        pecahan = bawah / np.maximum(bawah + naik, 1e-6)
        hasil = np.where(di_sini, k + np.clip(pecahan, 0, 0.9995), hasil)
    return hasil, y0, y1


def simpan(hasil, y0, y1, keluar):
    """Yang disimpan hanya selisih dari tebakan (kiri + atas - kiri atas), jadi mudah dimampatkan."""
    angka = np.clip(np.round(hasil * HALUS), 0, 32767).astype(np.int32)
    tebakan = np.zeros_like(angka)
    tebakan[:, 1:] += angka[:, :-1]
    tebakan[1:, :] += angka[:-1, :]
    tebakan[1:, 1:] -= angka[:-1, :-1]
    selisih = angka - tebakan
    lipat = np.where(selisih >= 0, selisih * 2, -selisih * 2 - 1).astype(np.uint32)
    assert lipat.max() < 65536
    lipat = lipat.astype(np.uint16)
    isi = (lipat >> 8).astype(np.uint8).tobytes() + (lipat & 255).astype(np.uint8).tobytes()
    kepala = struct.pack("<4sHHHHffff", b"LNDU", angka.shape[1], angka.shape[0], len(LEMBAR), HALUS, BARAT, TIMUR, y0, y1)
    padat = zlib.compress(isi, 9)
    with open(keluar, "wb") as f:
        f.write(kepala + padat)
    return len(kepala) + len(padat)


if __name__ == "__main__":
    hasil, y0, y1 = buat(sys.argv[1])
    besar = simpan(hasil, y0, y1, sys.argv[2])
    print(hasil.shape, "y", round(float(y0), 3), round(float(y1), 3), "lembar", hasil.min(), hasil.max(), besar, "byte")
    if len(sys.argv) > 3:
        np.save(sys.argv[3], hasil)
