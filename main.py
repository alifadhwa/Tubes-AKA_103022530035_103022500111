"""Aplikasi utama pengurutan rating film (Strategy Pattern) & benchmark AKA."""

from __future__ import annotations

import argparse
import random
from pathlib import Path
from typing import List

from benchmark import (
    DEFAULT_REPEATS,
    DEFAULT_SIZES,
    generate_comparison_chart,
    print_benchmark_table,
    run_benchmark,
    save_benchmark_csv,
)
from data_loader import Movie, load_movies
from sorting import InsertionSortStrategy, MergeSortStrategy, MovieSorter


def print_top_movies(movies: List[Movie], limit: int = 10) -> None:
    """Tampilkan daftar film teratas dalam format tabel."""
    header = f"{'No':>3} | {'Judul Film':<40} | {'Rating':>6} | {'Popularitas':>11} | {'Genre'}"
    print(header)
    print("-" * len(header))
    for idx, movie in enumerate(movies[:limit], start=1):
        title = movie.title[:37] + "..." if len(movie.title) > 40 else movie.title
        print(
            f"{idx:>3} | {title:<40} | {movie.vote_average:>6.1f} | "
            f"{movie.popularity:>11.2f} | {movie.genres_display()}"
        )


def run_demo_sort(
    movies: List[Movie],
    algorithm: str,
    sample_size: int,
    top_n: int,
    seed: int = 42,
) -> None:
    """Contoh penggunaan Strategy Pattern untuk mengurutkan sampel film."""
    rng = random.Random(seed)
    sample = rng.sample(movies, min(sample_size, len(movies)))

    strategy = (
        InsertionSortStrategy() if algorithm == "insertion" else MergeSortStrategy()
    )
    sorter = MovieSorter(strategy)
    result = sorter.sort_movies(sample, ascending=False)

    print(f"\n[Demo Pengurutan] Algoritma : {result.algorithm_name}")
    print(f"Jumlah Data Diuji          : {len(sample)} film")
    print(f"Waktu Eksekusi             : {result.execution_time_ms:.4f} ms")
    print(f"Jumlah Perbandingan        : {result.comparisons:,}")
    print(f"Jumlah Penulisan/Shift     : {result.writes:,}\n")
    print_top_movies(result.sorted_movies, limit=top_n)


def interactive_menu(movies: List[Movie]) -> None:
    """Menu interaktif sederhana untuk mencoba kedua algoritma dan benchmark."""
    sorter = MovieSorter(MergeSortStrategy())

    while True:
        print("\n============================================================")
        print("  Aplikasi Urutkan Film Berdasarkan Rating (The Movies DB)")
        print("============================================================")
        print("1. Urutkan film dengan Insertion Sort (Iteratif)")
        print("2. Urutkan film dengan Merge Sort (Rekursif)")
        print("3. Jalankan Benchmark (n=100..1000, 3 skenario) + Buat Grafik")
        print("0. Keluar")
        choice = input("Pilih menu: ").strip()

        if choice == "0":
            print("Selesai.")
            break
        if choice in {"1", "2"}:
            try:
                n_raw = input("Ukuran sampel film (default 500): ").strip()
                n = int(n_raw) if n_raw else 500
                n = max(1, min(n, len(movies)))
                top_raw = input("Tampilkan berapa film teratas? (default 10): ").strip()
                top_n = int(top_raw) if top_raw else 10
            except ValueError:
                print("Input angka tidak valid.")
                continue

            if choice == "1":
                sorter.set_strategy(InsertionSortStrategy())
            else:
                sorter.set_strategy(MergeSortStrategy())

            rng = random.Random(42)
            sample = rng.sample(movies, n)
            result = sorter.sort_movies(sample, ascending=False)

            print(f"\nAlgoritma          : {result.algorithm_name}")
            print(f"Waktu Eksekusi     : {result.execution_time_ms:.4f} ms")
            print(f"Jumlah Perbandingan: {result.comparisons:,}")
            print(f"Jumlah Penulisan   : {result.writes:,}\n")
            print_top_movies(result.sorted_movies, limit=top_n)
        elif choice == "3":
            _execute_benchmark_workflow(
                movies,
                DEFAULT_REPEATS,
                Path("hasil_graphic") / "grafik_perbandingan.png",
            )
        else:
            print("Pilihan tidak tersedia.")


def _execute_benchmark_workflow(
    movies: List[Movie], repeats: int, chart_path: Path
) -> None:
    print(
        f"\nMenjalankan benchmark pada n={DEFAULT_SIZES} "
        f"(3 skenario, {repeats}x pengulangan per kasus)..."
    )
    records = run_benchmark(movies, sizes=DEFAULT_SIZES, repeats=repeats)
    print_benchmark_table(records)
    csv_out = save_benchmark_csv(records, "hasil_benchmark.csv")
    img_out = generate_comparison_chart(records, chart_path, repeats=repeats)
    print(f"\n[OK] Data benchmark disimpan ke : {csv_out.resolve()}")
    print(f"[OK] Grafik disimpan ke         : {img_out.resolve()}")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Pengurutan Rating Film: Insertion Sort vs Merge Sort (Strategy Pattern)"
    )
    parser.add_argument(
        "--csv",
        default="movies_metadata.csv",
        help="Path file movies_metadata.csv",
    )
    parser.add_argument(
        "--benchmark",
        action="store_true",
        help="Jalankan benchmark langsung dan simpan grafik_perbandingan.png",
    )
    parser.add_argument(
        "--repeats",
        type=int,
        default=DEFAULT_REPEATS,
        help=f"Jumlah pengulangan per skenario untuk rata-rata waktu (default: {DEFAULT_REPEATS})",
    )
    parser.add_argument(
        "--demo",
        choices=["insertion", "merge"],
        help="Jalankan demo pengurutan satu algoritma lalu keluar",
    )
    parser.add_argument(
        "--sample",
        type=int,
        default=500,
        help="Ukuran sampel untuk mode --demo (default: 500)",
    )
    parser.add_argument(
        "--top",
        type=int,
        default=10,
        help="Jumlah film teratas yang ditampilkan pada mode --demo (default: 10)",
    )
    parser.add_argument(
        "--output",
        default="hasil_graphic/grafik_perbandingan.png",
        help="Path file output grafik PNG (default: hasil_graphic/grafik_perbandingan.png)",
    )
    args = parser.parse_args()

    movies, skipped = load_movies(args.csv, exclude_zero_rating=True)
    print(f"Dataset dimuat: {len(movies):,} film valid ({skipped:,} baris kosong/korup/rating 0 dilewati).")

    if args.demo:
        run_demo_sort(movies, args.demo, args.sample, args.top)
        return

    if args.benchmark:
        _execute_benchmark_workflow(movies, args.repeats, Path(args.output))
        return

    # Jika dijalankan tanpa argumen CLI, buka menu interaktif
    interactive_menu(movies)


if __name__ == "__main__":
    main()
