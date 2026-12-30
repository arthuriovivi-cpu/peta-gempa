// Dijalankan sebagai Web Worker supaya halaman tetap lancar saat menghitung.
import { medanWaktu } from "./gelombang.js";

self.onmessage = ({ data: { nomor, dalam } }) => {
  const p = medanWaktu(dalam, "P");
  const s = medanWaktu(dalam, "S");
  self.postMessage({ nomor, p, s }, [p.buffer, s.buffer]);
};
