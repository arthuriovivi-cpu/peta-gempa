# Lindu

Peta gempa terkini di Indonesia, datanya langsung dari BMKG. Petanya berupa tumpukan kertas biru dan kuning, dan tiap gempa melubanginya: makin besar magnitudonya makin lebar lubangnya, makin dalam pusatnya makin banyak lapisan yang tembus.

"Lindu" adalah kata Jawa untuk gempa.

**[Buka petanya](https://arthuriovivi-cpu.github.io/peta-gempa/)**

<img src="docs/lindu.webp" width="912" alt="Memilih gempa M 6,8 di dekat Sabu Raijua, memutar gelombangnya, membelah bumi, lalu pindah ke gempa sedalam 534 km" />

HTML, CSS, dan JavaScript tanpa framework. Leaflet mengurus geser dan perbesarnya, sedangkan gambar petanya dilukis sendiri dengan WebGL 2.

## Yang bisa dicoba

- **Pilih gempa** di peta atau di pita seismograf bawahnya. Pitanya bisa ditarik, digulir, atau dijelajahi dengan tombol panah.
- **Putar gelombang.** Gelombang P dan S menyebar dari pusat gempa, dan tiap kota mencatat kapan gelombangnya lewat.
- **Belah bumi.** Separuh bumi di depan pusat gempa disingkirkan, jadi terlihat seberapa dalam gempanya dan di mana lempeng yang menyusup di bawahnya. Seret untuk memutar.
- **Isi kotamu** untuk tahu jaraknya dan berapa detik sampai gelombangnya tiba. Pinnya bisa digeser.
- **Sejak 1970** menampilkan 17.216 gempa M 5 ke atas. Garis lempengnya langsung kelihatan.

<img src="docs/hp.webp" width="812" alt="Tampilan di HP: peta gempa, gelombang yang sedang menyebar, dan bumi yang terbelah" />

Gempa yang sedang dibuka tertulis di alamatnya, misalnya `?gempa=20261226210833&belah=1`, jadi bisa dibagikan selama gempanya masih ada di daftar BMKG.

## Sumber data

| Isi                          | Sumber                                                               | Syarat                                        |
| ---------------------------- | -------------------------------------------------------------------- | --------------------------------------------- |
| Gempa terkini                | [Data Gempabumi Terbuka BMKG](https://www.bmkg.go.id/data/gempabumi) | Cantumkan BMKG sebagai sumber                 |
| Bentuk laut dan daratan      | [ETOPO 2022, NOAA](https://doi.org/10.25921/fd45-gt74)               | Domain publik                                 |
| Lempeng yang menyusup        | [Slab2, USGS](https://doi.org/10.5066/F7PV6JNV)                      | Domain publik                                 |
| Gempa M 5 ke atas sejak 1970 | [Katalog USGS](https://earthquake.usgs.gov/earthquakes/search/)      | Domain publik                                 |
| Nama kota dan kecamatan      | [GeoNames](https://www.geonames.org)                                 | CC BY 4.0                                     |
| Huruf Geologica              | [Google Fonts](https://fonts.google.com/specimen/Geologica)          | [OFL 1.1](assets/fonts/LICENSE-geologica.txt) |
| Leaflet 1.9.4                | [leafletjs.com](https://leafletjs.com)                               | [BSD 2 klausa](vendor/leaflet/LICENSE)        |

Data BMKG diambil ulang tiap 2 menit selama halamannya terbuka. Kalau BMKG tidak bisa dihubungi, yang tampil adalah data tersimpan di `data/cadangan.json`, lengkap dengan tanggalnya.

Selain BMKG, tidak ada situs lain yang dihubungi. Kota yang dipilih hanya disimpan di browser.

## Cara kerjanya

**Peta kertas.** Ketinggian dari ETOPO dibagi jadi 16 lembar. Tiap titik menyimpan nomor lembar teratasnya dan jaraknya ke tepi guntingan, jadi tepinya tetap tajam saat diperbesar. Shadernya menembakkan satu garis pandang per piksel dan memeriksa lembar dari atas ke bawah ([`shader.js`](js/shader.js)).

**Waktu tiba gelombang.** Kecepatan gelombang di dalam bumi memakai model iasp91. Persamaan eikonalnya diselesaikan di Web Worker untuk kedalaman gempa yang dipilih ([`gelombang.js`](js/gelombang.js)). Dibandingkan dengan ObsPy TauP di 108 titik, selisih terbesarnya 0,44 detik untuk gelombang P dan 0,66 detik untuk S.

**Irisan bumi.** Tinggi dan lebarnya memakai skala yang sama. Yang dilebih-lebihkan hanya tebal peta kertas di atasnya. Arah irisannya mengikuti kemiringan lempeng, supaya terlihat menyusup ke mana ([`belah.js`](js/belah.js)).

## Batasnya

- Ini bukan peringatan dini. Saat ada gempa, ikuti arahan [BMKG](https://www.bmkg.go.id) atau telepon 196.
- BMKG membagikan 15 gempa M 5 ke atas dan 15 gempa dirasakan yang terakhir. Gempa kecil yang tidak terasa tidak ada di sini.
- Waktu tiba gelombang adalah perkiraan dari model bumi rata-rata, dan gelombang yang sampai belum tentu terasa.
- Model Slab2 berhenti di palung. Bagian lempeng yang mendatar ke arah laut kusambung sendiri supaya kelihatan dari mana lempengnya datang.
- Letak tempat yang merasakan gempa dicari dari namanya. Kalau tidak ketemu, namanya tetap ada di kartu tapi tidak punya bendera di peta.
- Coretan di pita seismograf hanya hiasan, bukan rekaman alat.
- Tanpa WebGL 2, petanya diganti gambar biasa dan buminya tidak bisa dibelah.
- Halaman ini bukan milik BMKG, jadi logonya sengaja tidak dipakai.

## Menjalankan di komputer sendiri

Buka foldernya di VS Code, klik kanan `index.html`, lalu pilih **Open with Live Server**. Atau lewat terminal:

```
npx serve .
```

Ujiannya jalan dengan Node 22 ke atas, tanpa memasang apa pun:

```
npm test
```

## Isi folder

| Folder   | Isinya                                                                        |
| -------- | ----------------------------------------------------------------------------- |
| `js`     | `main.js` merangkai semuanya, sisanya satu berkas untuk satu urusan           |
| `css`    | Warna dan huruf, peta, lalu lembar di atasnya                                 |
| `data`   | Bentuk bumi, lempeng, gempa lama, nama tempat, dan data BMKG tersimpan        |
| `alat`   | Skrip Python dan Node yang membuat isi folder `data`                          |
| `test`   | Ujian untuk data BMKG, waktu tempuh gelombang, tulisan angka, dan berkas data |
| `vendor` | Leaflet                                                                       |
