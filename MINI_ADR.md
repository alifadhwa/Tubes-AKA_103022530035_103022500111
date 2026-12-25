# ADR-001: Pemilihan Algoritma Pengurutan Rating Film (Insertion Sort vs Merge Sort)

- **Status:** Accepted
- **Tanggal:** 25 Desember 2026
- **Proyek:** Analisis Perbandingan Algoritma Merge Sort dan Insertion Sort pada *The Movies Dataset* (**CineRank**)
- **Penyusun:**
  1. Muhammad Alif Adhwa (103022530035)
  2. Dhiksa Raja Naraya Hakim (103022500111)

---

## 1. Konteks

Fitur utama aplikasi streaming **CineRank** adalah mengurutkan daftar film berdasarkan kolom `vote_average` (rating rata-rata) dari *The Movies Dataset* (`movies_metadata.csv`, **42.462 film valid** setelah pembersihan 3.004 baris kosong/korup/rating `0.0`).

Secara operasional, pengurutan film dapat terjadi dalam dua pola yang sangat berbeda:

1. **Pembaruan inkremental / data hampir terurut** — misalnya daftar film teratas sudah tersusun rapi (*descending*), lalu beberapa film baru (`k = 5` pada eksperimen) ditambahkan di akhir daftar.
2. **Pengurutan ulang penuh dari nol** — misalnya katalog berukuran besar dengan urutan awal acak atau bahkan terurut terbalik (*descending* dari data *ascending*).

Sesuai ketentuan tugas, kedua algoritma wajib diimplementasikan sendiri (Insertion Sort **iteratif**, Merge Sort **rekursif**) tanpa memakai `.sort()` / `sorted()` bawaan Python, dan keduanya diakses melalui satu kontrak yang sama (**Strategy Pattern**).

---

## 2. Opsi yang Dipertimbangkan

### Opsi A — Insertion Sort (Iteratif)
- **Kompleksitas Waktu:** Best `O(n)`, Average `O(n²)`, Worst `O(n²)`
- **Kompleksitas Ruang:** `O(1)` (*in-place* pada salinan array)
- **Stabilitas:** Stabil
- **Kelebihan:** Overhead sangat rendah (tanpa rekursi dan tanpa alokasi subarray baru), sangat efisien pada data hampir terurut atau berukuran kecil.
- **Kekurangan:** Performa turun drastis (kuadratik) saat data acak atau terurut terbalik dalam jumlah besar.

### Opsi B — Merge Sort (Rekursif)
- **Kompleksitas Waktu:** Best `O(n log n)`, Average `O(n log n)`, Worst `O(n log n)`
- **Kompleksitas Ruang:** `O(n)` (array bantu saat proses *merge*)
- **Stabilitas:** Stabil (dengan kondisi `>=` / `<=` saat menggabungkan)
- **Kelebihan:** Skalabilitas terjamin dan konsisten bahkan pada skenario terburuk.
- **Kekurangan:** Memiliki *overhead* pemanggilan rekursif serta penyalinan/alokasi array bantu yang membuatnya lebih lambat pada data hampir terurut dengan `n` kecil–menengah.

---

## 3. Bukti Hasil Pengujian

Pengujian dijalankan pada **6 ukuran data (`n = 100, 200, 400, 600, 800, 1000`)** dengan **3 skenario input** untuk target urutan *descending*. Data lengkap tersimpan di [`hasil_benchmark.csv`](hasil_benchmark.csv) dan divisualisasikan pada [`hasil_graphic/grafik_perbandingan.png`](hasil_graphic/grafik_perbandingan.png).

### a. Skenario Hampir Terurut (Best Case — `n - 5` terurut *desc* + 5 film baru)

| `n` | Insertion Sort (ms) | Merge Sort (ms) | Banding Ins | Banding Merge | Lebih Cepat |
| ---: | ---: | ---: | ---: | ---: | :--- |
| 100 | **0.0444** | 0.1608 | 323 | 333 | Insertion (3.6×) |
| 200 | **0.0856** | 0.3559 | 635 | 754 | Insertion (4.2×) |
| 400 | **0.1660** | 0.7874 | 1.348 | 1.695 | Insertion (4.7×) |
| 600 | **0.2719** | 1.1281 | 2.079 | 2.688 | Insertion (4.1×) |
| 800 | **0.4140** | 1.5695 | 3.039 | 3.763 | Insertion (3.8×) |
| 1000 | **0.4086** | 2.0190 | 2.949 | 4.962 | **Insertion (4.9×)** |

### b. Skenario Acak (Average Case)

| `n` | Insertion Sort (ms) | Merge Sort (ms) | Banding Ins | Banding Merge | Lebih Cepat |
| ---: | ---: | ---: | ---: | ---: | :--- |
| 100 | 0.3438 | **0.1970** | 2.711 | 528 | Merge (1.7×) |
| 200 | 1.2389 | **0.4422** | 8.977 | 1.279 | Merge (2.8×) |
| 400 | 4.4608 | **0.7401** | 39.537 | 2.947 | Merge (6.0×) |
| 600 | 11.5119 | **1.4211** | 89.439 | 4.787 | Merge (8.1×) |
| 800 | 20.6353 | **1.9492** | 159.479 | 6.691 | Merge (10.6×) |
| 1000 | 30.4089 | **2.5295** | 236.605 | 8.662 | **Merge (12.0×)** |

### c. Skenario Terurut Terbalik (Worst Case)

| `n` | Insertion Sort (ms) | Merge Sort (ms) | Banding Ins | Banding Merge | Lebih Cepat |
| ---: | ---: | ---: | ---: | ---: | :--- |
| 100 | 0.6416 | **0.1699** | 4.888 | 391 | Merge (3.8×) |
| 200 | 2.5934 | **0.3925** | 19.496 | 863 | Merge (6.6×) |
| 400 | 9.0490 | **0.6877** | 77.897 | 2.001 | Merge (13.2×) |
| 600 | 22.8484 | **1.3272** | 175.633 | 3.181 | Merge (17.2×) |
| 800 | 41.5178 | **1.8482** | 311.871 | 4.386 | Merge (22.5×) |
| 1000 | 59.9449 | **2.0724** | 487.100 | 5.814 | **Merge (28.9×)** |

> **Perbandingan operasi penulisan (`writes`) pada `n = 1000`:**
> - Hampir terurut: Insertion Sort **2.949** vs Merge Sort **9.976** (~3.4× lebih sedikit).
> - Acak: Insertion Sort **236.612** vs Merge Sort **9.976**.
> - Terurut terbalik: Insertion Sort **487.170** vs Merge Sort **9.976**.

![Grafik Perbandingan Insertion Sort vs Merge Sort](hasil_graphic/grafik_perbandingan.png)

---

## 4. Keputusan Arsitektur

Kami **menggunakan kedua algoritma secara berdampingan melalui Strategy Pattern** (`SortStrategy` / `MovieSorter`), dengan panduan pemilihan sebagai berikut:

1. **Gunakan `InsertionSortStrategy` (Iteratif)** ketika:
   - Daftar film **sudah hampir terurut** atau hanya terjadi **pembaruan inkremental** (sejumlah kecil film baru ditambahkan ke daftar yang sudah tersusun).
   - Ukuran dataset relatif kecil dan *overhead* rekursi ingin dihindari.
   - Ruang memori tambahan sangat dibatasi (`O(1)` ruang bantu).
   - *Bukti:* pada `n = 1000` hampir terurut, Insertion Sort **~4.9× lebih cepat** (`0.4086 ms` vs `2.0190 ms`) dengan operasi tulis **3.4× lebih sedikit**.

2. **Gunakan `MergeSortStrategy` (Rekursif)** sebagai *default* pengurutan katalog umum ketika:
   - Mengurutkan ulang **data besar dari nol** dengan urutan awal acak atau tidak diketahui.
   - Sistem membutuhkan jaminan performa stabil `O(n log n)` agar kebal terhadap skenario terburuk (*reverse sorted*).
   - *Bukti:* pada `n = 1000`, Merge Sort **~12.0× lebih cepat** di skenario acak dan **~28.9× lebih cepat** di skenario terbalik.

---

## 5. Konsekuensi & Trade-off

- **Positif:**
  - **Fleksibel & mudah dirawat:** pergantian algoritma cukup dilakukan dengan `sorter.set_strategy(...)` tanpa mengubah kode pemanggil (CLI maupun API website).
  - **Keduanya stabil:** urutan relatif film dengan `vote_average` yang sama tetap terjaga.
  - **Berbasis bukti:** pengguna dapat menguji dan membuktikan sendiri trade-off kedua algoritma langsung dari website maupun grafik benchmark.
- **Negatif / Risiko yang perlu dikelola:**
  - Memilih Insertion Sort pada katalog acak/besar akan menyebabkan lonjakan latensi kuadratik (`O(n²)`).
  - Merge Sort selalu memerlukan alokasi memori ekstra `O(n)` dan tetap menjalankan seluruh tahapan *divide & merge* meski data sudah hampir terurut.
- **Arah pengembangan lanjutan (opsional):**
  - Dalam sistem produksi, kedua pendekatan ini dapat digabung menjadi algoritma *hybrid* (seperti pola *Timsort*: gunakan Merge Sort untuk membagi data besar dan beralih ke Insertion Sort pada potongan subarray kecil atau run yang hampir terurut).
