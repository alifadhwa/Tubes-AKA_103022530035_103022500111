"""Modul benchmarking dan visualisasi grafik perbandingan algoritma."""

from __future__ import annotations

import csv
import random
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

from data_loader import Movie
from sorting import (
    InsertionSortStrategy,
    MergeSortStrategy,
    MovieSorter,
    SortStrategy,
    is_sorted_by_rating,
)

DEFAULT_SIZES = [100, 200, 400, 600, 800, 1000]
DEFAULT_REPEATS = 15
NEW_ITEMS_COUNT = 5  # Mensimulasikan 5 film baru ditambahkan ke daftar yang sudah terurut


@dataclass(frozen=True)
class BenchmarkRecord:
    """Satu baris hasil pengukuran benchmark."""

    scenario: str
    size: int
    algorithm: str
    avg_time_ms: float
    min_time_ms: float
    max_time_ms: float
    comparisons: int
    writes: int


def _prepare_scenarios(
    pool: List[Movie],
    size: int,
    seed: int,
    new_items_count: int = NEW_ITEMS_COUNT,
) -> Dict[str, List[Movie]]:
    """Bangun 3 skenario uji untuk ukuran data tertentu (target urutan descending)."""
    rng = random.Random(seed + size)

    if len(pool) >= size:
        base_sample = rng.sample(pool, size)
    else:
        # Fallback duplikasi jika dataset lebih kecil dari ukuran uji
        base_sample = [rng.choice(pool) for _ in range(size)]

    helper_sorter = MovieSorter(MergeSortStrategy())

    # 1. Hampir Terurut (Best Case):
    #    (size - k) film sudah terurut descending, lalu k film baru ditambahkan di akhir
    k = min(new_items_count, max(1, size - 1))
    existing_sorted = helper_sorter.sort_movies(
        base_sample[:-k], ascending=False
    ).sorted_movies
    new_movies = list(base_sample[-k:])
    nearly_sorted = existing_sorted + new_movies

    # 2. Acak (Average Case): urutan acak dari sample yang sama
    random_case = list(base_sample)
    rng.shuffle(random_case)

    # 3. Terurut Terbalik (Worst Case untuk descending): terurut ascending
    reverse_sorted = helper_sorter.sort_movies(
        base_sample, ascending=True
    ).sorted_movies

    return {
        "Hampir Terurut (Best Case)": nearly_sorted,
        "Acak (Average Case)": random_case,
        "Terurut Terbalik (Worst Case)": reverse_sorted,
    }


def run_benchmark(
    movies: List[Movie],
    sizes: List[int] | None = None,
    repeats: int = DEFAULT_REPEATS,
    seed: int = 42,
) -> List[BenchmarkRecord]:
    """Jalankan benchmark Insertion Sort vs Merge Sort pada 6 ukuran x 3 skenario."""
    test_sizes = list(sizes or DEFAULT_SIZES)
    strategies: List[SortStrategy] = [
        InsertionSortStrategy(),
        MergeSortStrategy(),
    ]
    sorter = MovieSorter(strategies[0])
    results: List[BenchmarkRecord] = []

    # Warm-up singkat agar timer lebih stabil
    warmup_data = movies[: min(100, len(movies))]
    for strat in strategies:
        sorter.set_strategy(strat)
        sorter.sort_movies(warmup_data, ascending=False)

    for size in test_sizes:
        scenarios = _prepare_scenarios(movies, size=size, seed=seed)

        for scenario_name, scenario_data in scenarios.items():
            reference_ratings: List[float] | None = None

            for strat in strategies:
                sorter.set_strategy(strat)
                times_ms: List[float] = []
                comparisons = 0
                writes = 0

                for _ in range(repeats):
                    # Kirim salinan baru di setiap iterasi agar input selalu identik
                    res = sorter.sort_movies(list(scenario_data), ascending=False)
                    times_ms.append(res.execution_time_ms)
                    comparisons = res.comparisons
                    writes = res.writes

                    if not is_sorted_by_rating(res.sorted_movies, ascending=False):
                        raise AssertionError(
                            f"{strat.name} gagal mengurutkan pada {scenario_name} n={size}"
                        )

                    current_ratings = [m.vote_average for m in res.sorted_movies]
                    if reference_ratings is None:
                        reference_ratings = current_ratings
                    elif current_ratings != reference_ratings:
                        raise AssertionError(
                            f"Hasil {strat.name} tidak konsisten pada {scenario_name} n={size}"
                        )

                avg_ms = sum(times_ms) / len(times_ms)
                results.append(
                    BenchmarkRecord(
                        scenario=scenario_name,
                        size=size,
                        algorithm=strat.name,
                        avg_time_ms=avg_ms,
                        min_time_ms=min(times_ms),
                        max_time_ms=max(times_ms),
                        comparisons=comparisons,
                        writes=writes,
                    )
                )

    return results


def save_benchmark_csv(
    records: List[BenchmarkRecord], output_path: str | Path = "hasil_benchmark.csv"
) -> Path:
    """Simpan ringkasan hasil benchmark ke file CSV."""
    path = Path(output_path)
    with path.open(mode="w", encoding="utf-8", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(
            [
                "scenario",
                "size",
                "algorithm",
                "avg_time_ms",
                "min_time_ms",
                "max_time_ms",
                "comparisons",
                "writes",
            ]
        )
        for r in records:
            writer.writerow(
                [
                    r.scenario,
                    r.size,
                    r.algorithm,
                    f"{r.avg_time_ms:.6f}",
                    f"{r.min_time_ms:.6f}",
                    f"{r.max_time_ms:.6f}",
                    r.comparisons,
                    r.writes,
                ]
            )
    return path


def generate_comparison_chart(
    records: List[BenchmarkRecord],
    output_path: str | Path = Path("hasil_graphic") / "grafik_perbandingan.png",
    repeats: int = DEFAULT_REPEATS,
) -> Path:
    """Buat grafik waktu eksekusi dan jumlah perbandingan vs ukuran data."""
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    scenarios = [
        "Hampir Terurut (Best Case)",
        "Acak (Average Case)",
        "Terurut Terbalik (Worst Case)",
    ]
    styles = {
        "Insertion Sort (Iteratif)": {
            "color": "#e63946",
            "marker": "o",
            "linestyle": "-",
            "label": "Insertion Sort (Iteratif)",
        },
        "Merge Sort (Rekursif)": {
            "color": "#1d3557",
            "marker": "s",
            "linestyle": "--",
            "label": "Merge Sort (Rekursif)",
        },
    }

    fig, axes = plt.subplots(2, 3, figsize=(15, 8.5), sharex=True)
    fig.suptitle(
        "Perbandingan Performa Insertion Sort vs Merge Sort\n"
        "(Pengurutan Descending Berdasarkan vote_average — The Movies Dataset)",
        fontsize=14,
        fontweight="bold",
        y=0.98,
    )

    for col, scenario in enumerate(scenarios):
        ax_time = axes[0, col]
        ax_comp = axes[1, col]

        for algo_name, style in styles.items():
            filtered = [
                r for r in records if r.scenario == scenario and r.algorithm == algo_name
            ]
            # Pastikan urut menurut ukuran n (sudah berurutan dari run_benchmark)
            xs = [r.size for r in filtered]
            ys_time = [r.avg_time_ms for r in filtered]
            ys_comp = [r.comparisons for r in filtered]

            ax_time.plot(
                xs,
                ys_time,
                color=style["color"],
                marker=style["marker"],
                linestyle=style["linestyle"],
                linewidth=2,
                markersize=6,
                label=style["label"],
            )
            ax_comp.plot(
                xs,
                ys_comp,
                color=style["color"],
                marker=style["marker"],
                linestyle=style["linestyle"],
                linewidth=2,
                markersize=6,
                label=style["label"],
            )

        ax_time.set_title(scenario, fontsize=11, fontweight="bold", pad=10)
        ax_time.grid(True, linestyle=":", alpha=0.6)
        ax_time.set_ylim(bottom=0)
        if col == 0:
            ax_time.set_ylabel("Waktu Eksekusi Rata-rata (ms)", fontsize=10)

        ax_comp.grid(True, linestyle=":", alpha=0.6)
        ax_comp.set_xlabel("Ukuran Data (n)", fontsize=10)
        ax_comp.set_ylim(bottom=0)
        if col == 0:
            ax_comp.set_ylabel("Jumlah Perbandingan", fontsize=10)
        ax_comp.set_xticks(DEFAULT_SIZES)

    handles, labels = axes[0, 0].get_legend_handles_labels()
    fig.legend(
        handles,
        labels,
        loc="upper center",
        bbox_to_anchor=(0.5, 0.91),
        ncol=2,
        frameon=True,
        fontsize=10,
    )

    fig.text(
        0.5,
        0.01,
        f"Catatan: Skenario Hampir Terurut = (n - {NEW_ITEMS_COUNT}) film terurut descending + "
        f"{NEW_ITEMS_COUNT} film baru di akhir. Waktu dirata-rata dari {repeats} kali pengulangan.",
        ha="center",
        fontsize=9,
        color="#444444",
    )

    fig.tight_layout(rect=[0.0, 0.03, 1.0, 0.88])
    fig.savefig(path, dpi=150)
    plt.close(fig)
    return path


def print_benchmark_table(records: List[BenchmarkRecord]) -> None:
    """Cetak tabel hasil benchmark secara rapi ke terminal."""
    scenarios = [
        "Hampir Terurut (Best Case)",
        "Acak (Average Case)",
        "Terurut Terbalik (Worst Case)",
    ]

    for scenario in scenarios:
        print(f"\n=== {scenario} ===")
        header = (
            f"{'n':>6} | {'Algoritma':<26} | {'Waktu (ms)':>12} | "
            f"{'Perbandingan':>14} | {'Penulisan':>10}"
        )
        print(header)
        print("-" * len(header))
        for r in records:
            if r.scenario != scenario:
                continue
            print(
                f"{r.size:>6} | {r.algorithm:<26} | {r.avg_time_ms:>12.4f} | "
                f"{r.comparisons:>14,} | {r.writes:>10,}"
            )
