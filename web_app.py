"""Server web lokal (tanpa dependensi eksternal) untuk aplikasi CineRank.

Menggunakan backend Python yang sama:
- data_loader.py  (load movies_metadata.csv)
- sorting.py      (Strategy Pattern: Insertion Sort iteratif & Merge Sort rekursif)
- benchmark.py    (pengujian 6 ukuran x 3 skenario + grafik Matplotlib)
"""

from __future__ import annotations

import argparse
import csv
import json
import mimetypes
import random
import threading
import time
import webbrowser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List
from urllib.parse import urlparse

from benchmark import (
    DEFAULT_REPEATS,
    DEFAULT_SIZES,
    NEW_ITEMS_COUNT,
    BenchmarkRecord,
    _prepare_scenarios,
    generate_comparison_chart,
    run_benchmark,
    save_benchmark_csv,
)
from data_loader import Movie, load_movies
from sorting import (
    InsertionSortStrategy,
    MergeSortStrategy,
    MovieSorter,
    SortResult,
    SortStrategy,
)

BASE_DIR = Path(__file__).resolve().parent
WEB_DIR = BASE_DIR / "web"
GRAPHIC_PATH = BASE_DIR / "hasil_graphic" / "grafik_perbandingan.png"
BENCHMARK_CSV_PATH = BASE_DIR / "hasil_benchmark.csv"

SCENARIO_KEYS = {
    "nearly_sorted": "Hampir Terurut (Best Case)",
    "random": "Acak (Average Case)",
    "reverse_sorted": "Terurut Terbalik (Worst Case)",
}


def _insertion_sort_strings(items: List[str]) -> List[str]:
    """Urutkan daftar string secara alfabetis (tanpa memakai sort bawaan)."""
    arr = list(items)
    for i in range(1, len(arr)):
        key = arr[i]
        j = i - 1
        while j >= 0 and arr[j].lower() > key.lower():
            arr[j + 1] = arr[j]
            j -= 1
        arr[j + 1] = key
    return arr


def _movie_to_dict(movie: Movie) -> Dict[str, Any]:
    return {
        "title": movie.title,
        "vote_average": movie.vote_average,
        "genres": list(movie.genres),
        "popularity": round(movie.popularity, 3),
    }


def _result_to_dict(result: SortResult, limit: int | None = None) -> Dict[str, Any]:
    movies_slice = result.sorted_movies if limit is None else result.sorted_movies[:limit]
    return {
        "algorithm_name": result.algorithm_name,
        "execution_time_ms": round(result.execution_time_ms, 4),
        "execution_time_ns": result.execution_time_ns,
        "comparisons": result.comparisons,
        "writes": result.writes,
        "total_sorted": len(result.sorted_movies),
        "movies": [_movie_to_dict(m) for m in movies_slice],
    }


def _build_strategy(algo_key: str) -> SortStrategy:
    if algo_key == "insertion":
        return InsertionSortStrategy()
    if algo_key == "merge":
        return MergeSortStrategy()
    raise ValueError(f"Algoritma tidak dikenal: {algo_key}")


def _read_benchmark_csv(path: Path) -> List[Dict[str, Any]]:
    if not path.exists():
        return []
    records: List[Dict[str, Any]] = []
    with path.open(mode="r", encoding="utf-8", newline="") as file:
        reader = csv.DictReader(file)
        for row in reader:
            try:
                records.append(
                    {
                        "scenario": row["scenario"],
                        "size": int(row["size"]),
                        "algorithm": row["algorithm"],
                        "avg_time_ms": float(row["avg_time_ms"]),
                        "min_time_ms": float(row["min_time_ms"]),
                        "max_time_ms": float(row["max_time_ms"]),
                        "comparisons": int(row["comparisons"]),
                        "writes": int(row["writes"]),
                    }
                )
            except (KeyError, ValueError):
                continue
    return records


def _record_to_dict(r: BenchmarkRecord) -> Dict[str, Any]:
    return {
        "scenario": r.scenario,
        "size": r.size,
        "algorithm": r.algorithm,
        "avg_time_ms": round(r.avg_time_ms, 6),
        "min_time_ms": round(r.min_time_ms, 6),
        "max_time_ms": round(r.max_time_ms, 6),
        "comparisons": r.comparisons,
        "writes": r.writes,
    }


class AppState:
    """State bersama di memori server."""

    def __init__(self, csv_path: Path) -> None:
        self.movies, self.skipped = load_movies(csv_path, exclude_zero_rating=True)
        genre_set = set()
        for movie in self.movies:
            for g in movie.genres:
                genre_set.add(g)
        self.genres = _insertion_sort_strings(list(genre_set))
        self.benchmark_lock = threading.Lock()
        self.last_chart_version = (
            int(GRAPHIC_PATH.stat().st_mtime) if GRAPHIC_PATH.exists() else int(time.time())
        )

    def filter_pool(self, genre: str = "", query: str = "") -> List[Movie]:
        g_clean = genre.strip().lower()
        q_clean = query.strip().lower()
        if not g_clean and not q_clean:
            return self.movies

        filtered: List[Movie] = []
        for movie in self.movies:
            if g_clean and not any(g.lower() == g_clean for g in movie.genres):
                continue
            if q_clean and q_clean not in movie.title.lower():
                continue
            filtered.append(movie)
        return filtered

    def build_sample(
        self,
        pool: List[Movie],
        size: int,
        scenario_key: str,
        ascending: bool,
        seed: int,
    ) -> List[Movie]:
        if not pool:
            return []

        clamped_size = max(1, min(size, 5000))
        if scenario_key == "random":
            rng = random.Random(seed + clamped_size)
            if len(pool) >= clamped_size:
                sample = rng.sample(pool, clamped_size)
            else:
                sample = [rng.choice(pool) for _ in range(clamped_size)]
            rng.shuffle(sample)
            return sample

        # Manfaatkan helper skenario benchmark agar konsisten dengan grafik
        scenarios = _prepare_scenarios(
            pool,
            size=clamped_size,
            seed=seed,
            new_items_count=min(NEW_ITEMS_COUNT, max(1, clamped_size - 1)),
        )
        if scenario_key == "nearly_sorted":
            base = scenarios["Hampir Terurut (Best Case)"]
            if ascending:
                # Untuk target ascending, balik urutan agar tetap nearly sorted
                helper = MovieSorter(MergeSortStrategy())
                k = min(NEW_ITEMS_COUNT, max(1, clamped_size - 1))
                sorted_part = helper.sort_movies(base[:-k], ascending=True).sorted_movies
                return sorted_part + list(base[-k:])
            return base

        if scenario_key == "reverse_sorted":
            base = scenarios["Terurut Terbalik (Worst Case)"]
            if ascending:
                # Worst case untuk ascending adalah data terurut descending
                helper = MovieSorter(MergeSortStrategy())
                return helper.sort_movies(base, ascending=False).sorted_movies
            return base

        return pool[:clamped_size]


def create_handler(state: AppState):
    class CineRankHandler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:
            # Ringkas log request agar terminal bersih
            return

        def _send_json(self, payload: Dict[str, Any], status: int = HTTPStatus.OK) -> None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def _send_file(self, file_path: Path, content_type: str | None = None) -> None:
            if not file_path.exists() or not file_path.is_file():
                self._send_json({"error": "File tidak ditemukan"}, HTTPStatus.NOT_FOUND)
                return
            guessed_type = content_type or mimetypes.guess_type(str(file_path))[0] or "application/octet-stream"
            data = file_path.read_bytes()
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", guessed_type)
            self.send_header("Content-Length", str(len(data)))
            if guessed_type.startswith("image/"):
                self.send_header("Cache-Control", "no-cache")
            else:
                self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)

        def _read_json_body(self) -> Dict[str, Any]:
            content_len = int(self.headers.get("Content-Length", "0"))
            if content_len <= 0:
                return {}
            raw = self.rfile.read(content_len)
            parsed = json.loads(raw.decode("utf-8"))
            if not isinstance(parsed, dict):
                raise ValueError("Body JSON harus berupa objek")
            return parsed

        def do_GET(self) -> None:
            parsed = urlparse(self.path)
            route = parsed.path

            if route == "/api/meta":
                self._send_json(
                    {
                        "total_valid": len(state.movies),
                        "skipped_rows": state.skipped,
                        "genres": state.genres,
                        "sizes": DEFAULT_SIZES,
                        "default_repeats": DEFAULT_REPEATS,
                        "new_items_count": NEW_ITEMS_COUNT,
                        "chart_url": f"/hasil_graphic/grafik_perbandingan.png?v={state.last_chart_version}",
                        "has_chart": GRAPHIC_PATH.exists(),
                    }
                )
                return

            if route == "/api/benchmark":
                records = _read_benchmark_csv(BENCHMARK_CSV_PATH)
                self._send_json(
                    {
                        "records": records,
                        "sizes": DEFAULT_SIZES,
                        "new_items_count": NEW_ITEMS_COUNT,
                        "chart_url": f"/hasil_graphic/grafik_perbandingan.png?v={state.last_chart_version}",
                        "has_chart": GRAPHIC_PATH.exists(),
                    }
                )
                return

            if route == "/hasil_graphic/grafik_perbandingan.png":
                self._send_file(GRAPHIC_PATH, "image/png")
                return

            # File statis dari folder web/
            if route == "/" or route == "":
                target = WEB_DIR / "index.html"
            else:
                rel = route.lstrip("/")
                target = (WEB_DIR / rel).resolve()
                try:
                    target.relative_to(WEB_DIR.resolve())
                except ValueError:
                    self._send_json({"error": "Akses ditolak"}, HTTPStatus.FORBIDDEN)
                    return

            self._send_file(target)

        def do_POST(self) -> None:
            parsed = urlparse(self.path)
            route = parsed.path

            try:
                body = self._read_json_body()
            except (ValueError, json.JSONDecodeError) as exc:
                self._send_json({"error": f"Request JSON tidak valid: {exc}"}, HTTPStatus.BAD_REQUEST)
                return

            if route == "/api/sort":
                self._handle_sort(body)
                return

            if route == "/api/compare":
                self._handle_compare(body)
                return

            if route == "/api/benchmark/run":
                self._handle_benchmark_run(body)
                return

            self._send_json({"error": "Endpoint tidak ditemukan"}, HTTPStatus.NOT_FOUND)

        def _parse_sort_params(self, body: Dict[str, Any]):
            size = int(body.get("size", 400))
            size = max(10, min(size, 2500))
            scenario = str(body.get("scenario", "random"))
            if scenario not in SCENARIO_KEYS:
                scenario = "random"
            ascending = bool(body.get("ascending", False))
            genre = str(body.get("genre", ""))
            query = str(body.get("query", ""))
            seed = int(body.get("seed", 42))
            limit_raw = body.get("limit", 120)
            limit = None if limit_raw == "all" else max(1, min(int(limit_raw), 2500))
            return size, scenario, ascending, genre, query, seed, limit

        def _handle_sort(self, body: Dict[str, Any]) -> None:
            try:
                algo_key = str(body.get("algorithm", "merge")).lower()
                strategy = _build_strategy(algo_key)
                size, scenario, ascending, genre, query, seed, limit = self._parse_sort_params(body)
            except ValueError as exc:
                self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
                return

            pool = state.filter_pool(genre=genre, query=query)
            if not pool:
                self._send_json(
                    {
                        "algorithm_name": strategy.name,
                        "execution_time_ms": 0.0,
                        "comparisons": 0,
                        "writes": 0,
                        "total_sorted": 0,
                        "pool_size": 0,
                        "scenario": scenario,
                        "scenario_label": SCENARIO_KEYS[scenario],
                        "ascending": ascending,
                        "movies": [],
                    }
                )
                return

            actual_size = min(size, len(pool)) if (genre or query) else size
            sample = state.build_sample(pool, actual_size, scenario, ascending, seed)

            sorter = MovieSorter(strategy)
            result = sorter.sort_movies(sample, ascending=ascending)
            payload = _result_to_dict(result, limit=limit)
            payload.update(
                {
                    "algorithm_key": algo_key,
                    "pool_size": len(pool),
                    "requested_size": size,
                    "actual_size": len(sample),
                    "scenario": scenario,
                    "scenario_label": SCENARIO_KEYS[scenario],
                    "ascending": ascending,
                }
            )
            self._send_json(payload)

        def _handle_compare(self, body: Dict[str, Any]) -> None:
            try:
                size, scenario, ascending, genre, query, seed, limit = self._parse_sort_params(body)
            except ValueError as exc:
                self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
                return

            pool = state.filter_pool(genre=genre, query=query)
            if not pool:
                self._send_json({"error": "Tidak ada film yang cocok dengan filter."}, HTTPStatus.OK)
                return

            actual_size = min(size, len(pool)) if (genre or query) else size
            sample = state.build_sample(pool, actual_size, scenario, ascending, seed)

            # Strategy Pattern: tukar strategi tanpa mengubah pemanggil
            sorter = MovieSorter(InsertionSortStrategy())
            ins_result = sorter.sort_movies(list(sample), ascending=ascending)

            sorter.set_strategy(MergeSortStrategy())
            merge_result = sorter.sort_movies(list(sample), ascending=ascending)

            ins_ms = ins_result.execution_time_ms
            merge_ms = merge_result.execution_time_ms
            if ins_ms < merge_ms:
                winner = "insertion"
                speedup = (merge_ms / ins_ms) if ins_ms > 0 else 1.0
            else:
                winner = "merge"
                speedup = (ins_ms / merge_ms) if merge_ms > 0 else 1.0

            self._send_json(
                {
                    "scenario": scenario,
                    "scenario_label": SCENARIO_KEYS[scenario],
                    "ascending": ascending,
                    "actual_size": len(sample),
                    "pool_size": len(pool),
                    "winner": winner,
                    "speedup": round(speedup, 2),
                    "insertion": _result_to_dict(ins_result, limit=0),
                    "merge": _result_to_dict(merge_result, limit=limit),
                }
            )

        def _handle_benchmark_run(self, body: Dict[str, Any]) -> None:
            try:
                repeats = int(body.get("repeats", DEFAULT_REPEATS))
                repeats = max(1, min(repeats, 30))
            except ValueError:
                self._send_json({"error": "Nilai repeats tidak valid"}, HTTPStatus.BAD_REQUEST)
                return

            if not state.benchmark_lock.acquire(blocking=False):
                self._send_json(
                    {"error": "Benchmark sedang berjalan, tunggu sebentar."},
                    HTTPStatus.CONFLICT,
                )
                return

            try:
                records = run_benchmark(state.movies, sizes=DEFAULT_SIZES, repeats=repeats)
                save_benchmark_csv(records, BENCHMARK_CSV_PATH)
                generate_comparison_chart(records, GRAPHIC_PATH, repeats=repeats)
                state.last_chart_version = int(time.time())
                self._send_json(
                    {
                        "records": [_record_to_dict(r) for r in records],
                        "sizes": DEFAULT_SIZES,
                        "repeats": repeats,
                        "new_items_count": NEW_ITEMS_COUNT,
                        "chart_url": f"/hasil_graphic/grafik_perbandingan.png?v={state.last_chart_version}",
                        "has_chart": True,
                    }
                )
            finally:
                state.benchmark_lock.release()

    return CineRankHandler


def main() -> None:
    parser = argparse.ArgumentParser(description="Jalankan server website CineRank (Tubes AKA)")
    parser.add_argument("--csv", default="movies_metadata.csv", help="Path dataset CSV")
    parser.add_argument("--host", default="127.0.0.1", help="Host server (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8000, help="Port server (default: 8000)")
    parser.add_argument("--open", action="store_true", help="Buka browser otomatis")
    args = parser.parse_args()

    state = AppState(Path(args.csv))
    server = ThreadingHTTPServer((args.host, args.port), create_handler(state))
    url = f"http://{args.host}:{args.port}"
    print(f"Dataset dimuat: {len(state.movies):,} film valid ({state.skipped:,} baris dilewati).")
    print(f"Server CineRank berjalan di: {url}")
    print("Tekan Ctrl+C untuk menghentikan server.")

    if args.open:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer dihentikan.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
