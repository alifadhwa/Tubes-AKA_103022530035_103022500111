"""Implementasi Insertion Sort (iteratif) dan Merge Sort (rekursif) dengan Strategy Pattern.

Catatan: Modul ini tidak menggunakan fungsi pengurutan bawaan Python.
"""

from __future__ import annotations

import time
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import List

from data_loader import Movie


@dataclass(frozen=True)
class SortResult:
    """Hasil eksekusi pengurutan beserta metrik performa."""

    sorted_movies: List[Movie]
    algorithm_name: str
    execution_time_ns: int
    comparisons: int
    writes: int

    @property
    def execution_time_ms(self) -> float:
        return self.execution_time_ns / 1_000_000.0


class SortStrategy(ABC):
    """Interface/kontrak bersama untuk semua algoritma pengurutan film."""

    @property
    @abstractmethod
    def name(self) -> str:
        """Nama algoritma."""

    @abstractmethod
    def sort(self, movies: List[Movie], ascending: bool = False) -> SortResult:
        """Urutkan daftar film berdasarkan vote_average.

        Default ascending=False (descending / rating tertinggi ke terendah)
        sesuai kebutuhan menemukan film dengan rating terbaik.
        """


class InsertionSortStrategy(SortStrategy):
    """Implementasi Insertion Sort secara iteratif (in-place pada salinan data)."""

    @property
    def name(self) -> str:
        return "Insertion Sort (Iteratif)"

    def sort(self, movies: List[Movie], ascending: bool = False) -> SortResult:
        data = list(movies)
        n = len(data)
        comparisons = 0
        writes = 0

        start_ns = time.perf_counter_ns()

        for i in range(1, n):
            key = data[i]
            key_rating = key.vote_average
            j = i - 1

            while j >= 0:
                comparisons += 1
                should_shift = (
                    data[j].vote_average > key_rating
                    if ascending
                    else data[j].vote_average < key_rating
                )
                if should_shift:
                    data[j + 1] = data[j]
                    writes += 1
                    j -= 1
                else:
                    break

            data[j + 1] = key
            writes += 1

        end_ns = time.perf_counter_ns()

        return SortResult(
            sorted_movies=data,
            algorithm_name=self.name,
            execution_time_ns=end_ns - start_ns,
            comparisons=comparisons,
            writes=writes,
        )


class MergeSortStrategy(SortStrategy):
    """Implementasi Merge Sort secara rekursif (stabil)."""

    @property
    def name(self) -> str:
        return "Merge Sort (Rekursif)"

    def sort(self, movies: List[Movie], ascending: bool = False) -> SortResult:
        data = list(movies)
        # Gunakan list satu elemen agar counter termutasi tanpa nonlocal overhead
        stats = [0, 0]  # [comparisons, writes]

        start_ns = time.perf_counter_ns()
        sorted_data = self._merge_sort(data, ascending, stats)
        end_ns = time.perf_counter_ns()

        return SortResult(
            sorted_movies=sorted_data,
            algorithm_name=self.name,
            execution_time_ns=end_ns - start_ns,
            comparisons=stats[0],
            writes=stats[1],
        )

    def _merge_sort(
        self, arr: List[Movie], ascending: bool, stats: List[int]
    ) -> List[Movie]:
        length = len(arr)
        if length <= 1:
            return arr

        mid = length // 2
        left = self._merge_sort(arr[:mid], ascending, stats)
        right = self._merge_sort(arr[mid:], ascending, stats)
        return self._merge(left, right, ascending, stats)

    @staticmethod
    def _merge(
        left: List[Movie],
        right: List[Movie],
        ascending: bool,
        stats: List[int],
    ) -> List[Movie]:
        merged: List[Movie] = []
        i = 0
        j = 0
        len_left = len(left)
        len_right = len(right)

        while i < len_left and j < len_right:
            stats[0] += 1
            # Gunakan <= / >= agar algoritma tetap stabil untuk rating yang sama
            take_left = (
                left[i].vote_average <= right[j].vote_average
                if ascending
                else left[i].vote_average >= right[j].vote_average
            )
            if take_left:
                merged.append(left[i])
                i += 1
            else:
                merged.append(right[j])
                j += 1
            stats[1] += 1

        while i < len_left:
            merged.append(left[i])
            i += 1
            stats[1] += 1

        while j < len_right:
            merged.append(right[j])
            j += 1
            stats[1] += 1

        return merged


class MovieSorter:
    """Context class (Strategy Pattern) yang menukar algoritma tanpa mengubah kode pemanggil."""

    def __init__(self, strategy: SortStrategy) -> None:
        self._strategy = strategy

    @property
    def strategy(self) -> SortStrategy:
        return self._strategy

    def set_strategy(self, strategy: SortStrategy) -> None:
        """Ganti algoritma pengurutan saat runtime."""
        self._strategy = strategy

    def sort_movies(self, movies: List[Movie], ascending: bool = False) -> SortResult:
        """Jalankan pengurutan menggunakan strategi yang sedang aktif."""
        return self._strategy.sort(movies, ascending=ascending)


def is_sorted_by_rating(movies: List[Movie], ascending: bool = False) -> bool:
    """Verifikasi manual apakah daftar film sudah terurut berdasarkan vote_average."""
    for i in range(1, len(movies)):
        prev_val = movies[i - 1].vote_average
        curr_val = movies[i].vote_average
        if ascending and prev_val > curr_val:
            return False
        if not ascending and prev_val < curr_val:
            return False
    return True
