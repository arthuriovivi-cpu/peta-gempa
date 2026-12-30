// Shader peta kertas. Bidang H berisi nomor lembar teratas (bagian bulat) dan jarak ke tepinya
// (pecahan). Tiap piksel menembakkan satu garis pandang, lalu memeriksa lembar dari atas ke bawah.
// Saat bumi dibelah, garis pandang lebih dulu diperiksa terhadap muka irisan.

export const VERTEKS = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

export const FRAGMEN = `#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D uH;
uniform sampler2D uTempuh;   // waktu tiba P (r) dan S (g) menurut jarak dan kedalaman
uniform sampler2D uLempeng;  // kedalaman (km) lempeng yang menyusup, empat lapis
uniform sampler2D uTebalLempeng;
uniform vec4 uBatas;         // barat, timur, y selatan, y utara
uniform vec2 uLayar;         // ukuran kanvas (px css)
uniform float uRapat;        // piksel layar per px css
uniform vec2 uPusat;         // titik peta di titik bidik (bujur, y)
uniform vec2 uBidik;         // letak titik bidik di layar (px css)
uniform float uSkala;        // px css per derajat bujur
uniform vec3 uMata;          // letak mata
uniform mat3 uArah;          // kanan, atas, depan
uniform float uFokus;
uniform vec2 uLensa;         // geseran lensa supaya permukaan laut tetap di tempat
uniform float uTebal;        // px per lembar
uniform float uSusun;        // lembar yang sudah turun (animasi pembuka)
uniform vec3 uWarna[16];
uniform vec3 uBumi[9];       // warna lapisan bumi
uniform vec3 uLatar;

uniform vec3 uGempa;         // bujur, y, kedalaman (km)
uniform float uDetik;        // waktu sejak gempa; negatif = tidak diputar
uniform float uKuat;         // besar riak (px)
uniform float uPxKm;         // px per km
uniform float uBelah;        // 0 = peta datar, 1 = terbelah
uniform vec3 uPotong;        // arah menghadap pembaca (x, y) dan letak pisau
uniform float uJari;         // jari-jari potongan bumi
uniform float uAlas;         // z dasar potongan

out vec4 keluar;

const float DASAR = 10.0;    // lembar daratan rendah, sejajar permukaan laut
const vec2 CAHAYA = normalize(vec2(-0.62, 0.78));
const float RAD = 0.017453292519943295;
const float BATAS_BUMI[8] = float[8](35.0, 120.0, 210.0, 310.0, 410.0, 535.0, 660.0, 860.0);

vec2 riak = vec2(0.0);
float kilau = 0.0; // sisi riak yang menghadap cahaya

vec2 keGeo(vec2 p) { return uPusat + p / uSkala; }

vec2 keUv(vec2 geo) {
  return vec2((geo.x - uBatas.x) / (uBatas.y - uBatas.x), (uBatas.w - geo.y) / (uBatas.w - uBatas.z));
}

float bidang(vec2 p) {
  vec2 uv = keUv(keGeo(p + riak));
  if (uv != clamp(uv, 0.0, 1.0)) return -1.0; // di luar lembar peta
  return min(textureLod(uH, uv, 0.0).r, uSusun);
}

// jarak (px) ke tepi lembar peta: negatif di dalam
float tepiPeta(vec2 p) {
  vec2 a = (uBatas.xz - uPusat) * uSkala, b = (uBatas.yw - uPusat) * uSkala;
  vec2 d = max(a - p, p - b);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

float acak(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

float derau(float x) {
  float i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(fract(sin(i * 12.9898) * 43758.5453), fract(sin((i + 1.0) * 12.9898) * 43758.5453), f) - 0.5;
}

// jarak busur (derajat) dari pusat gempa
float jauhnya(vec2 geo) {
  float a = 2.0 * atan(exp(uGempa.y * RAD)) - 1.5707963;
  float b = 2.0 * atan(exp(geo.y * RAD)) - 1.5707963;
  float s = sin((b - a) * 0.5), c = sin((geo.x - uGempa.x) * RAD * 0.5);
  return 2.0 * asin(min(1.0, sqrt(s * s + cos(a) * cos(b) * c * c))) / RAD;
}

vec2 waktuTiba(float derajat, float km) {
  vec2 ukuran = vec2(textureSize(uTempuh, 0));
  vec2 x = clamp(vec2(derajat / 50.0 * (ukuran.x - 1.0), km / 1400.0 * (ukuran.y - 1.0)), vec2(0.0), ukuran - 1.001);
  ivec2 i = ivec2(x);
  vec2 f = fract(x);
  return mix(mix(texelFetch(uTempuh, i, 0).rg, texelFetch(uTempuh, i + ivec2(1, 0), 0).rg, f.x),
             mix(texelFetch(uTempuh, i + ivec2(0, 1), 0).rg, texelFetch(uTempuh, i + ivec2(1, 1), 0).rg, f.x), f.y);
}

vec3 lembar(float k, vec2 p, float h, vec2 lereng) {
  vec3 warna = uWarna[int(k)];
  float miring = max(length(lereng), 1e-5);

  // bayangan jatuh dari lembar yang lebih tinggi
  float gelap = 0.0;
  float goyang = acak(gl_FragCoord.xy);
  for (int n = 0; n < 9; n++) {
    float s = (float(n) + 0.3 + 0.4 * goyang) * 2.7 + 0.5;
    float naik = floor(bidang(p + CAHAYA * s)) - k;
    gelap = max(gelap, smoothstep(0.0, 0.6, naik - s / (uTebal * 1.2)) * (1.0 - s / 30.0));
  }
  // sudut dalam yang redup di dekat lembar di atasnya
  float dekat = (k + 1.0 - h) / miring;
  gelap = max(gelap * 0.5, 0.2 * exp(-dekat / 5.0));
  warna = mix(warna, warna * vec3(0.26, 0.32, 0.52), gelap);

  // tepi guntingan yang kena cahaya
  float tepi = (h - k) / miring;
  float kena = clamp(dot(-lereng / miring, CAHAYA) * 0.75 + 0.25, 0.0, 1.0);
  return mix(warna, vec3(1.0), 0.34 * kena * (1.0 - smoothstep(0.6, 1.5, tepi)));
}

vec3 muka(vec2 p, float z, float u, float h) {
  float zPeta = -(DASAR + 1.0) * uTebal;
  if (z > zPeta) { // tumpukan kertas peta dilihat dari samping
    float k = clamp(ceil(z / uTebal) + DASAR, 0.0, 15.0);
    float f = fract(z / uTebal) * uTebal;
    vec3 c = uWarna[int(k)] * 0.94;
    return mix(c, vec3(1.0), 0.55 * (1.0 - smoothstep(0.5, 1.4, uTebal - f)));
  }
  float km = (zPeta - z) / uPxKm;
  float dekat = 1e4;
  int lapis = 0;
  for (int n = 0; n < 8; n++) {
    float batas = BATAS_BUMI[n] + derau(u * 0.012 + float(n) * 17.0) * 7.0 / uPxKm;
    if (km > batas) { lapis = n + 1; dekat = (km - batas) * uPxKm; }
  }
  if (lapis == 0) dekat = zPeta - z;
  vec3 c = uBumi[lapis];
  c = mix(c, c * vec3(0.42, 0.30, 0.50), 0.42 * exp(-dekat / 5.0));

  // lempeng yang menyusup: pita biru
  vec2 arah = vec2(-uPotong.y, uPotong.x);
  float e = 12.0 * uPxKm;
  vec4 s = textureLod(uLempeng, keUv(keGeo(p)), 0.0);
  vec4 datar = (textureLod(uLempeng, keUv(keGeo(p + arah * e)), 0.0) - textureLod(uLempeng, keUv(keGeo(p - arah * e)), 0.0)) / 24.0;
  vec4 masuk = (textureLod(uLempeng, keUv(keGeo(p - uPotong.xy * e)), 0.0) - textureLod(uLempeng, keUv(keGeo(p + uPotong.xy * e)), 0.0)) / 24.0;
  vec4 tebal = textureLod(uTebalLempeng, keUv(keGeo(p)), 0.0) * 72.0;
  vec4 curam = datar * datar + masuk * masuk;
  vec4 tegak = (vec4(km) - s) / sqrt(1.0 + curam);
  vec4 isi = min(tegak - (72.0 - tebal) * 0.5, (72.0 + tebal) * 0.5 - tegak);
  // yang terlalu tipis atau nyaris tegak lurus adalah pinggir datanya, bukan lempeng
  isi -= 1e4 * max(step(tebal, vec4(3.0)), step(vec4(40.0), curam));
  float terbaik = max(max(isi.x, isi.y), max(isi.z, isi.w));
  float px = terbaik * uPxKm;
  vec3 pita = mix(uWarna[3], uWarna[2], 0.35 + 0.3 * derau(u * 0.05));
  pita = mix(pita, vec3(1.0), 0.7 * (1.0 - smoothstep(0.8, 2.0, px)));
  c = mix(c, c * vec3(0.45, 0.32, 0.55), 0.45 * exp(-max(-px, 0.0) / 6.0));
  return mix(c, pita, clamp(px * uRapat + 0.5, 0.0, 1.0));
}

// garis muka gelombang; sisa = jarak (px) titik ini di belakang muka P dan S
void gelombang(inout vec3 c, vec2 sisa) {
  vec2 tebal = vec2(0.9, 2.1);
  vec2 jauh = abs(sisa) - tebal;
  vec2 ekor = exp(-max(sisa, 0.0) / vec2(6.0, 14.0)) * step(0.0, sisa);
  vec2 gelap = max(ekor * vec2(0.28, 0.42), 0.35 * exp(-max(jauh, 0.0) / 1.6));
  c = mix(c, c * vec3(0.20, 0.26, 0.48), max(gelap.x, gelap.y));
  vec2 garis = clamp(0.5 - jauh * uRapat, 0.0, 1.0);
  c = mix(c, vec3(1.0), max(garis.x, garis.y));
}

void main() {
  vec2 q = vec2(gl_FragCoord.x / uRapat, uLayar.y - gl_FragCoord.y / uRapat);
  q = vec2(q.x - uBidik.x, uBidik.y - q.y);
  vec3 d = uArah * vec3(q - uLensa, uFokus);
  vec2 pusat = (uGempa.xy - uPusat) * uSkala;
  vec3 warna = vec3(0.0);
  float sisa = 1.0;
  float masuk = 0.0;

  // muka irisan
  if (uBelah > 0.0) {
    float v0 = -dot(uMata.xy - pusat, uPotong.xy), dv = -dot(d.xy, uPotong.xy);
    masuk = max((uPotong.z - v0) / max(dv, 1e-4), 0.0);
    vec3 P = uMata + d * masuk;
    vec2 r = P.xy - pusat;
    float u = dot(r, vec2(-uPotong.y, uPotong.x));
    float pxz = length(d) / uFokus;
    float tepi = min(uJari - length(r), P.z - uAlas);
    if (masuk > 0.0 && tepi > -1.0) {
      float h = bidang(P.xy);
      float puncak = (floor(h) - DASAR) * uTebal;
      float isi = clamp(min(tepi, puncak - P.z) * uRapat + 0.5, 0.0, 1.0);
      if (isi > 0.0) {
        vec3 c = muka(P.xy, P.z, u, h);
        if (uDetik >= 0.0) {
          float km = max((-(DASAR + 1.0) * uTebal - P.z) / uPxKm, 0.0);
          float jauh = jauhnya(keGeo(P.xy)), e = 4.0;
          vec2 t = waktuTiba(jauh, km);
          vec2 tx = (waktuTiba(jauh + e / 111.19, km) - t) / e, tz = (waktuTiba(jauh, km + e) - t) / e;
          if (km <= 0.0) tz = vec2(0.0); // tumpukan peta hanya dilewati mendatar
          vec2 laju = sqrt(tx * tx + tz * tz) / uPxKm;
          gelombang(c, (uDetik - t) / max(laju, 1e-5));
        }
        warna += sisa * isi * c;
        sisa *= 1.0 - isi;
      }
    }
  }

  // riak gelombang menggoyang semua lembar
  vec2 belakang = vec2(-1e4);
  if (uDetik >= 0.0 && d.z < 0.0) {
    vec2 p = uMata.xy + d.xy * (uMata.z / -d.z);
    vec2 r = p - pusat;
    float jauh = jauhnya(keGeo(p));
    if (jauh < 48.0) {
      vec2 t = waktuTiba(jauh, 0.0);
      vec2 laju = (waktuTiba(jauh + 0.12, 0.0) - t) / (0.12 * 111.19 * uPxKm);
      belakang = (uDetik - t) / max(laju, 1e-5);
      vec2 b = max(belakang, 0.0);
      vec2 susut = exp(-b / vec2(30.0, 70.0)) * vec2(0.35, 1.0) * smoothstep(0.0, 40.0, length(r));
      vec2 fase = b / vec2(5.0, 9.0);
      vec2 keluar = r / max(length(r), 1.0);
      riak = keluar * dot(susut, sin(fase)) * uKuat;
      kilau = dot(keluar, CAHAYA) * dot(susut, cos(fase) * step(vec2(0.01), belakang)) * min(uKuat / 14.0, 1.0);
    }
  }

  if (sisa > 0.01 && d.z < -1e-4) {
    for (int n = 15; n >= 0; n--) {
      float k = float(n);
      float t = (uMata.z - (k - DASAR) * uTebal) / -d.z;
      if (t < masuk) continue;
      vec2 p = uMata.xy + d.xy * t;
      float h = bidang(p);
      if (h < k - 0.6) continue;
      float bulat = 1.0;
      if (uBelah > 0.0) {
        bulat = clamp((uJari - length(p - pusat)) * uRapat + 0.5, 0.0, 1.0);
        if (bulat <= 0.0) continue;
      }
      vec2 lereng = vec2(bidang(p + vec2(1.0, 0.0)) - bidang(p - vec2(1.0, 0.0)), bidang(p + vec2(0.0, 1.0)) - bidang(p - vec2(0.0, 1.0))) * 0.5;
      float isi = n == 0 ? clamp(0.5 - tepiPeta(p) * uRapat, 0.0, 1.0) : clamp((h - k) / max(length(lereng), 1e-5) * uRapat + 0.5, 0.0, 1.0);
      isi *= bulat;
      if (isi <= 0.0) continue;
      vec3 c = floor(h) > k ? mix(uWarna[min(n + 1, 15)], vec3(1.0), 0.5) : lembar(k, p, h, lereng);
      if (uDetik >= 0.0) {
        c = kilau > 0.0 ? mix(c, vec3(1.0), 0.42 * kilau) : mix(c, c * vec3(0.3, 0.36, 0.55), -0.42 * kilau);
        gelombang(c, belakang);
      }
      // pinggir lembar peta memudar ke warna meja, supaya tidak terlihat terpotong
      c = mix(uLatar, c, smoothstep(0.0, 2.6 * uSkala, -tepiPeta(p)));
      warna += sisa * isi * c;
      sisa *= 1.0 - isi;
      if (sisa < 0.01) break;
    }
  }
  keluar = vec4(warna + sisa * uLatar, 1.0);
}`;

// titik-titik gempa lama (M 5 ke atas sejak 1970)
export const VERTEKS_JEJAK = `#version 300 es
precision highp float;
in vec4 g; // bujur, y, kedalaman, magnitudo
uniform vec2 uLayar, uPusat, uBidik, uLensa;
uniform vec3 uMata, uGempa, uPotong;
uniform mat3 uArah;
uniform float uRapat, uSkala, uFokus, uTebal, uPxKm, uBelah, uJari, uAlas;
out float vTampak;
out vec3 vWarna;

vec3 warnaDalam(float km) {
  vec3 a = mix(vec3(1.0, 0.55, 0.16), vec3(0.96, 0.30, 0.28), smoothstep(15.0, 60.0, km));
  a = mix(a, vec3(0.80, 0.16, 0.48), smoothstep(60.0, 200.0, km));
  return mix(a, vec3(0.36, 0.08, 0.42), smoothstep(200.0, 560.0, km));
}

void main() {
  vec2 p = (g.xy - uPusat) * uSkala;
  float z = 0.0;
  vTampak = 1.0;
  vWarna = uBelah > 0.0 ? vec3(1.0) : warnaDalam(g.z);
  if (uBelah > 0.0) {
    vec2 r = p - (uGempa.xy - uPusat) * uSkala;
    vec2 arah = vec2(-uPotong.y, uPotong.x);
    float jauh = abs(dot(r, uPotong.xy)) / uPxKm;
    float u = dot(r, arah);
    p = (uGempa.xy - uPusat) * uSkala + arah * u - uPotong.xy * uPotong.z;
    z = -11.0 * uTebal - g.z * uPxKm;
    if (jauh > 45.0 || abs(u) > uJari - 3.0 || z < uAlas + 3.0) vTampak = 0.0;
    vTampak *= 0.85 - 0.4 * jauh / 45.0;
  }
  vec3 k = transpose(uArah) * (vec3(p, z) - uMata);
  vec2 q = uBidik + vec2(k.x, -k.y) / k.z * uFokus + vec2(uLensa.x, -uLensa.y);
  gl_Position = vTampak > 0.0 ? vec4(q.x / uLayar.x * 2.0 - 1.0, 1.0 - q.y / uLayar.y * 2.0, 0.0, 1.0) : vec4(2.0, 2.0, 0.0, 1.0);
  float besar = 2.0 + (g.w - 5.0) * 1.6;
  if (uBelah == 0.0) besar = (2.6 + (g.w - 5.0) * 2.2) * clamp(uSkala / 34.0, 0.8, 1.8);
  gl_PointSize = besar * uRapat;
}`;

export const FRAGMEN_JEJAK = `#version 300 es
precision mediump float;
in float vTampak;
in vec3 vWarna;
out vec4 keluar;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.6, d) * vTampak;
  keluar = vec4(vWarna * a, a);
}`;
