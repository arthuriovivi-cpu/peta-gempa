"""Mengecilkan katalog gempa USGS (M 5 ke atas sejak 1970) untuk titik-titik jejak gempa.

Katalog diambil dari https://earthquake.usgs.gov/fdsnws/event/1/ dalam bentuk CSV.
Pakai: python3 alat/buat-jejak.py katalog.csv data/jejak.bin
"""

import csv
import struct
import sys
import zlib

import numpy as np

if __name__ == "__main__":
    masuk, keluar = sys.argv[1:3]
    baris = []
    with open(masuk, newline="") as f:
        for b in csv.DictReader(f):
            if b["type"] != "earthquake" or not b["depth"]:
                continue
            baris.append((float(b["longitude"]), float(b["latitude"]), max(float(b["depth"]), 0), float(b["mag"])))
    a = np.array(baris)
    a = a[np.lexsort((np.round(a[:, 1], 1), np.round(a[:, 0], 1)))]
    bujur = np.round(a[:, 0] * 100).astype(np.uint16)
    lintang = np.round((a[:, 1] + 90) * 100).astype(np.uint16)
    dalam = np.round(a[:, 2]).astype(np.uint16)
    besar = np.round(a[:, 3] * 10).astype(np.uint16)
    isi = b""
    for kolom in (np.diff(bujur, prepend=0), lintang, dalam, besar):
        k = kolom.astype("<u2")
        isi += (k >> 8).astype(np.uint8).tobytes() + (k & 255).astype(np.uint8).tobytes()
    padat = zlib.compress(isi, 9)
    with open(keluar, "wb") as f:
        f.write(struct.pack("<4sI", b"JEJK", len(a)) + padat)
    print(len(a), "gempa", a[:, 3].max(), len(padat), "byte")
