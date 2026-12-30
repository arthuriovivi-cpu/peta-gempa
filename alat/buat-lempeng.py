"""Merapikan model Slab2 (USGS) jadi satu berkas kecil: bentuk lempeng yang menyusup di bawah Indonesia.

Beberapa lempeng bertumpuk di tempat yang sama (misalnya di Laut Maluku), jadi disimpan empat lapis.
Tiap lapis punya dua bidang: kedalaman puncak lempeng dan tebalnya. Ke arah laut, lempeng disambung
mendatar dari palung supaya terlihat dari mana ia datang; bagian itu perkiraan, bukan data Slab2.

Pakai: python3 alat/buat-lempeng.py folder-slab2/ data/lempeng.bin
"""

import glob
import struct
import sys
import zlib

import numpy as np
from scipy import ndimage as nd

BARAT, TIMUR, SELATAN, UTARA = 84.0, 152.0, -24.0, 20.0
LEBAR = 510
TEBAL = 72.0  # km
LAPIS = [["sum"], ["hal"], ["phi"], ["cot", "sul", "png", "man", "sol"]]
SAMBUNG = {"sum": 1500, "phi": 900, "png": 500, "sul": 260, "cot": 260, "hal": 130}  # km ke arah laut


def ke_y(lintang):
    return np.degrees(np.log(np.tan(np.pi / 4 + np.radians(lintang) / 2)))


def ke_lintang(y):
    return np.degrees(2 * np.arctan(np.exp(np.radians(y))) - np.pi / 2)


def baca(folder, nama, bujur, lintang):
    """Kedalaman model di setiap titik kisi; di luar model bernilai NaN."""
    a = np.genfromtxt(glob.glob(f"{folder}/{nama}_slab2_dep_*.xyz")[0], delimiter=",")
    x, y = np.unique(a[:, 0]), np.unique(a[:, 1])
    kisi = np.full((len(y), len(x)), np.nan)
    kisi[np.searchsorted(y, a[:, 1]), np.searchsorted(x, a[:, 0])] = -a[:, 2]
    i = np.round((lintang - y[0]) / 0.05).astype(int)
    j = np.round((bujur - x[0]) / 0.05).astype(int)
    ada = (i >= 0) & (i < len(y)) & (j >= 0) & (j < len(x))
    hasil = np.full(bujur.shape, np.nan)
    hasil[ada] = kisi[i[ada], j[ada]]
    return hasil


def halus(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


if __name__ == "__main__":
    folder, keluar = sys.argv[1:3]
    y0, y1 = ke_y(SELATAN), ke_y(UTARA)
    tinggi = round(LEBAR * (y1 - y0) / (TIMUR - BARAT))
    bujur, y = np.meshgrid(
        BARAT + (np.arange(LEBAR) + 0.5) / LEBAR * (TIMUR - BARAT),
        y1 - (np.arange(tinggi) + 0.5) / tinggi * (y1 - y0),
    )
    lintang = ke_lintang(y)
    km = 111.2 * (TIMUR - BARAT) / LEBAR  # lebar satu petak
    dalam_semua, tebal_semua = [], []
    for grup in LAPIS:
        dalam = np.zeros(bujur.shape)
        tebal = np.zeros(bujur.shape)
        terdekat = np.full(bujur.shape, -np.inf)
        for nama in grup:
            d = baca(folder, nama, bujur, lintang)
            model = ~np.isnan(d)
            jauh, (bi, bj) = nd.distance_transform_edt(~model, return_indices=True)
            tepi = nd.median_filter(np.where(model, d, 0), 3)[bi, bj]
            # arah laut = berlawanan dengan arah lempeng menukik
            gy, gx = np.gradient(nd.gaussian_filter(np.where(model, d, d[bi, bj]), 3))
            i, j = np.indices(d.shape)
            ke_laut = -((i - bi) * gy[bi, bj] + (j - bj) * gx[bi, bj])
            ke_laut /= np.maximum(np.hypot(i - bi, j - bj) * np.hypot(gy[bi, bj], gx[bi, bj]), 1e-6)
            laut = ~model & (tepi < (45 if nama == "hal" else 24)) & (jauh * km < SAMBUNG.get(nama, 0)) & (ke_laut > 0.35)
            if nama == "sum":  # di utara Seram sudah bukan Lempeng Indo-Australia lagi
                laut &= ~((bujur > 120) & (lintang > -1))
            laut = nd.binary_opening(laut, iterations=2)
            rapat = np.pad(model | laut, 6, mode="edge")
            laut = nd.binary_closing(rapat, iterations=5)[6:-6, 6:-6] & ~model & (tepi < 45)
            d = np.where(model, d, tepi * (1 - halus(jauh * km, 0, 160)))
            # di luar lempeng, lanjutkan kedalaman tepinya supaya pinggirnya tidak menukik tiba-tiba
            luar, (ui, uj) = nd.distance_transform_edt(~(model | laut), return_indices=True)
            d = nd.gaussian_filter(d[ui, uj], 1.3)
            pinggir = nd.distance_transform_edt(np.pad(model | laut, 1, constant_values=True))[1:-1, 1:-1] * km
            t = TEBAL * halus(pinggir, 0, 60)
            # tiap petak memakai lempeng yang paling jauh melingkupinya, atau yang tepinya paling dekat
            letak = pinggir - luar * km
            dalam = np.where(letak > terdekat, d, dalam)
            tebal = np.where(letak > terdekat, t, tebal)
            terdekat = np.maximum(letak, terdekat)
        dalam_semua.append(np.clip(np.round(dalam * 8), 0, 65535).astype(np.uint16))
        tebal_semua.append(np.round(tebal / TEBAL * 255).astype(np.uint8))
        print(grup, "terdalam", round(float(dalam.max())), "km")
    isi = b""
    for a in dalam_semua:
        s = a.copy()
        s[:, 1:] = a[:, 1:] - a[:, :-1]
        s = s.astype(np.int16).astype(np.int32)
        s = np.where(s >= 0, s * 2, -s * 2 - 1).astype(np.uint16)
        isi += (s >> 8).astype(np.uint8).tobytes() + (s & 255).astype(np.uint8).tobytes()
    for a in tebal_semua:
        s = a.copy()
        s[:, 1:] = a[:, 1:] - a[:, :-1]
        isi += s.tobytes()
    padat = zlib.compress(isi, 9)
    with open(keluar, "wb") as f:
        f.write(struct.pack("<4sHH", b"LMPG", LEBAR, tinggi) + padat)
    print(LEBAR, tinggi, len(padat), "byte")
