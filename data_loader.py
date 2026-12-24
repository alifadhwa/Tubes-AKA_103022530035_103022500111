"""Loader dan pembersih data untuk movies_metadata.csv."""

from __future__ import annotations

import ast
import csv
from dataclasses import dataclass
from pathlib import Path
from typing import Tuple


@dataclass(frozen=True)
class Movie:
    """Representasi ringkas satu baris film dari The Movies Dataset."""

    title: str
    vote_average: float
    genres: Tuple[str, ...]
    popularity: float

    def genres_display(self) -> str:
        """Format daftar genre menjadi string yang mudah dibaca."""
        return ", ".join(self.genres) if self.genres else "-"


def _parse_genres(raw_genres: str) -> Tuple[str, ...]:
    """Parse kolom genres berformat list-of-dict Python string menjadi tuple nama genre."""
    if not raw_genres:
        return ()
    try:
        parsed = ast.literal_eval(raw_genres)
        if not isinstance(parsed, list):
            return ()
        names = []
        for item in parsed:
            if isinstance(item, dict) and item.get("name"):
                names.append(str(item["name"]).strip())
        return tuple(names)
    except (ValueError, SyntaxError):
        return ()


def load_movies(
    csv_path: str | Path = "movies_metadata.csv",
    exclude_zero_rating: bool = True,
) -> Tuple[list[Movie], int]:
    """Muat kolom title, vote_average, genres, dan popularity dari CSV.

    Mengembalikan tuple (daftar_film_valid, jumlah_baris_dilewati).
    """
    path = Path(csv_path)
    if not path.exists():
        raise FileNotFoundError(
            f"File dataset tidak ditemukan: {path.resolve()}"
        )

    movies: list[Movie] = []
    skipped = 0

    with path.open(mode="r", encoding="utf-8", errors="replace", newline="") as file:
        reader = csv.DictReader(file)
        required_cols = {"title", "vote_average", "genres", "popularity"}
        if not reader.fieldnames or not required_cols.issubset(set(reader.fieldnames)):
            missing = required_cols - set(reader.fieldnames or ())
            raise ValueError(f"Kolom wajib tidak ditemukan di CSV: {missing}")

        for row in reader:
            title = (row.get("title") or "").strip()
            raw_vote = (row.get("vote_average") or "").strip()
            raw_pop = (row.get("popularity") or "").strip()
            raw_genres = (row.get("genres") or "").strip()

            if not title or not raw_vote or not raw_pop:
                skipped += 1
                continue

            try:
                vote_average = float(raw_vote)
                popularity = float(raw_pop)
            except ValueError:
                # Baris korup pada movies_metadata.csv (nilai kolom bergeser)
                skipped += 1
                continue

            if not (0.0 <= vote_average <= 10.0) or popularity < 0.0:
                skipped += 1
                continue

            if exclude_zero_rating and vote_average == 0.0:
                skipped += 1
                continue

            genres = _parse_genres(raw_genres)
            movies.append(
                Movie(
                    title=title,
                    vote_average=vote_average,
                    genres=genres,
                    popularity=popularity,
                )
            )

    return movies, skipped
