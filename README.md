# Tubes AKA — CineRank (Merge Sort vs Insertion Sort)

**Judul:** Analisis Perbandingan Algoritma Merge Sort dan Insertion Sort dalam Pengurutan Data Film Berdasarkan `vote_average` pada *The Movies Dataset*.

**Anggota Kelompok:**
1. Muhammad Alif Adhwa — `103022530035`
2. Dhiksa Raja Naraya Hakim — `103022500111`

---

## Deskripsi Studi Kasus

*The Movies Dataset* (`movies_metadata.csv`) memuat puluhan ribu data film dengan atribut seperti judul (`title`), rating rata-rata (`vote_average`), genre (`genres`), dan popularitas (`popularity`). Agar pengguna aplikasi streaming dapat menemukan film dengan rating terbaik secara efisien, proyek ini membangun aplikasi web **CineRank** (beserta mode CLI dan benchmark) yang mengurutkan data film menggunakan dua algoritma buatan sendiri:

- **Merge Sort (Rekursif)** — pendekatan *Divide and Conquer*, stabil, dengan jaminan kompleksitas `O(n log n)` pada semua kasus (*Best*, *Average*, *Worst*), dan ruang bantu `O(n)`.
- **Insertion Sort (Iteratif)** — menyisipkan elemen satu per satu ke posisi tepat, stabil, *in-place* (`O(1)` ruang bantu), sangat cepat pada data hampir terurut (`O(n)`), namun kuadratik (`O(n²)`) pada data acak maupun terurut terbalik.

Kedua algoritma diakses melalui **Strategy Pattern** (`SortStrategy` & `MovieSorter`) tanpa menggunakan fungsi pengurutan bawaan Python (`.sort()` / `sorted()`).

---

## Struktur Proyek

```text
Tubes AKA/
├── data_loader.py              # Pembaca & pembersih movies_metadata.csv
├── sorting.py                  # Strategy Pattern: Insertion Sort (iteratif) & Merge Sort (rekursif)
├── benchmark.py                # Pengujian n=100..1000 (3 skenario) + grafik Matplotlib
├── main.py                     # Aplikasi CLI interaktif & runner benchmark
├── web_app.py                  # Server website lokal (Python stdlib http.server)
├── web/                        # Frontend website CineRank (HTML/CSS/JS tanpa CDN)
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── hasil_graphic/
│   └── grafik_perbandingan.png # Output grafik perbandingan waktu & perbandingan
├── hasil_benchmark.csv         # Data mentah hasil pengujian benchmark
├── screenshots/                # Folder dokumentasi screenshot aplikasi
├── movies_metadata.csv         # Dataset utama (The Movies Dataset)
├── MINI_ADR.md                 # Mini Architecture Decision Record (poin 5 tugas)
├── requirements.txt            # Dependensi eksternal (hanya matplotlib)
└── .gitignore                  # Abaikan cache Python & file lokal sementara
```

---

## Persyaratan & Instalasi

- Python **3.10+** (diuji pada Python 3.15.3)
- Untuk **website & pengurutan**, hanya menggunakan library bawaan Python (tanpa instalasi tambahan).
- Untuk **membuat ulang grafik PNG**, install `matplotlib`:

```powershell
py -m pip install -r requirements.txt
```

---

## Cara Menjalankan

> **Catatan Windows:** Jika perintah `python` di terminal mengarah ke alias Microsoft Store, gunakan `py` (atau path lengkap interpreter Python).

### 1. Website CineRank
```powershell
# Jalankan server dan otomatis buka di browser (http://127.0.0.1:8000)
py web_app.py --open

# Atau gunakan port lain jika 8000 sedang dipakai
py web_app.py --port 8080 --open
```

- **Menghentikan server:** tekan `Ctrl + C` di terminal tempat server berjalan.
- **Jika port 8000 masih nyangkut di background:**
  ```powershell
  Get-NetTCPConnection -LocalPort 8000 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
  ```

### 2. CLI Interaktif & Benchmark
```powershell
# Menu interaktif di terminal
py main.py

# Jalankan benchmark ulang (n=100..1000, 3 skenario)
# Memperbarui hasil_benchmark.csv dan hasil_graphic/grafik_perbandingan.png
py main.py --benchmark --repeats 15

# Demo cepat satu algoritma
py main.py --demo merge --sample 500 --top 10
py main.py --demo insertion --sample 500 --top 10
```

---

## Ringkasan Fitur Website

1. **Daftar Film:** pencarian judul, filter genre cepat (*chips*), kartu pilihan algoritma **Merge Sort** vs **Insertion Sort**, tombol **Bandingkan Keduanya**, 3 tombol **Skenario Cepat** (*Data Hampir Rapi*, *Data Acak Normal*, *Data Terbalik*), tampilan kartu/tabel, dan modal detail film.
2. **Perbandingan Grafik:** ringkasan cepat (TL;DR), grafik SVG interaktif dengan *tooltip*, tombol **Uji Ulang Benchmark**, pratinjau/unduh PNG Matplotlib, dan tabel angka lengkap.
3. **Kesimpulan & Info:** ringkasan Mini ADR, diagram alur **Strategy Pattern**, tabel kompleksitas, dan informasi kelompok.

---

## Ringkasan Hasil Benchmark (`n = 1.000`)

Data lengkap seluruh 6 ukuran (`n = 100, 200, 400, 600, 800, 1000`) tersedia di [`hasil_benchmark.csv`](hasil_benchmark.csv) dan analisis keputusannya dibahas lengkap di [`MINI_ADR.md`](MINI_ADR.md).

| Skenario (`n = 1.000`) | Insertion Sort | Merge Sort | Perbandingan (Ins / Merge) | Lebih Cepat |
| :--- | ---: | ---: | ---: | :--- |
| **Hampir Terurut (Best Case)** (`995` terurut + `5` baru) | **0.4086 ms** | 2.0190 ms | 2.949 / 4.962 | Insertion Sort (**4.9×**) |
| **Acak (Average Case)** | 30.4089 ms | **2.5295 ms** | 236.605 / 8.662 | Merge Sort (**12.0×**) |
| **Terurut Terbalik (Worst Case)** | 59.9449 ms | **2.0724 ms** | 487.100 / 5.814 | Merge Sort (**28.9×**) |

![Grafik Perbandingan Insertion Sort vs Merge Sort](hasil_graphic/grafik_perbandingan.png)
