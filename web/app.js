"use strict";

const state = {
  algo: "merge",
  view: "grid",
  seed: 42,
  selectedGenre: "",
  lastMovies: [],
  activeModalMovie: null,
  benchmarkRecords: [],
  benchmarkLoaded: false,
  toastTimer: null,
};

const GENRE_PALETTES = {
  Action: ["#7f1d1d", "#1e1b4b"],
  Adventure: ["#065f46", "#1e293b"],
  Animation: ["#9a3412", "#4c1d95"],
  Comedy: ["#a16207", "#1e293b"],
  Crime: ["#334155", "#090d16"],
  Documentary: ["#0f766e", "#172554"],
  Drama: ["#3730a3", "#111827"],
  Family: ["#0369a1", "#1e3a8a"],
  Fantasy: ["#6d28d9", "#1e1b4b"],
  Horror: ["#450a0a", "#0f172a"],
  Mystery: ["#312e81", "#0f172a"],
  Romance: ["#9d174d", "#1e1b4b"],
  "Science Fiction": ["#0e7490", "#0f172a"],
  Thriller: ["#1e293b", "#090d16"],
  War: ["#3f6212", "#111827"],
  Western: ["#78350f", "#1c1917"],
};

const QUICK_GENRES = [
  "Action",
  "Comedy",
  "Drama",
  "Romance",
  "Thriller",
  "Animation",
  "Horror",
  "Science Fiction",
  "Documentary",
];

const SCENARIOS = [
  "Hampir Terurut (Best Case)",
  "Acak (Average Case)",
  "Terurut Terbalik (Worst Case)",
];

const SCENARIO_HINTS = {
  random: "Urutan film diacak sehingga menggambarkan penggunaan normal sehari-hari.",
  nearly_sorted: "Daftar sudah rapi, lalu 5 film baru ditambahkan di akhir (skenario terbaik Insertion Sort).",
  reverse_sorted: "Daftar sengaja dibalik total (skenario terburuk bagi Insertion Sort).",
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function fmtNum(num) {
  return Number(num).toLocaleString("id-ID");
}

function fmtMs(ms) {
  if (ms >= 10) return `${Number(ms).toFixed(2)} ms`;
  return `${Number(ms).toFixed(4)} ms`;
}

function paletteForMovie(movie) {
  const first = movie.genres && movie.genres.length > 0 ? movie.genres[0] : "";
  return GENRE_PALETTES[first] || ["#1e293b", "#0f172a"];
}

function initialsForTitle(title) {
  const parts = String(title || "?").trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return String(title || "?").slice(0, 2).toUpperCase();
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.remove("hidden");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.add("hidden"), 2800);
}

function getSortParams() {
  return {
    algorithm: state.algo,
    size: Number(document.getElementById("sizeSelect").value),
    scenario: document.getElementById("scenarioSelect").value,
    ascending: document.getElementById("orderSelect").value === "asc",
    genre: state.selectedGenre,
    query: document.getElementById("searchInput").value.trim(),
    limit: document.getElementById("limitSelect").value === "all"
      ? "all"
      : Number(document.getElementById("limitSelect").value),
    seed: state.seed,
  };
}

function syncGenreUI(genre) {
  state.selectedGenre = genre;
  document.getElementById("genreSelect").value = genre;
  document.querySelectorAll("#genreChips .chip").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.genre === genre);
  });
}

function syncScenarioUI(scenario) {
  document.getElementById("scenarioSelect").value = scenario;
  document.getElementById("scenarioHint").textContent = SCENARIO_HINTS[scenario] || "";
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.preset === scenario);
  });
}

async function fetchMeta() {
  const res = await fetch("/api/meta");
  const data = await res.json();

  document.getElementById("datasetBadge").textContent = `${fmtNum(data.total_valid)} film siap`;

  // Populate dropdown
  const genreSelect = document.getElementById("genreSelect");
  for (const g of data.genres) {
    const opt = el("option", "", g);
    opt.value = g;
    genreSelect.appendChild(opt);
  }

  // Populate quick genre chips
  const chipsBar = document.getElementById("genreChips");
  const available = new Set(data.genres);
  for (const g of QUICK_GENRES) {
    if (!available.has(g)) continue;
    const chip = el("button", "chip", g);
    chip.type = "button";
    chip.dataset.genre = g;
    chip.addEventListener("click", () => {
      syncGenreUI(g);
      runSort();
    });
    chipsBar.appendChild(chip);
  }

  if (data.chart_url) {
    document.getElementById("matplotlibImg").src = data.chart_url;
    document.getElementById("downloadChartLink").href = data.chart_url;
  }
}

async function runSort(showFeedback = false) {
  const btn = document.getElementById("sortBtn");
  const grid = document.getElementById("movieGrid");
  btn.disabled = true;
  btn.textContent = "Mengurutkan...";
  grid.classList.add("loading");

  try {
    const res = await fetch("/api/sort", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(getSortParams()),
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      showToast(data.error || "Gagal mengurutkan film.");
      return;
    }

    updateSummaryAndMetrics(data);
    state.lastMovies = data.movies || [];
    renderMovies(state.lastMovies, data.total_sorted, data.pool_size, data.ascending);
    if (showFeedback) {
      showToast(`Selesai diurutkan dalam ${fmtMs(data.execution_time_ms)}`);
    }
  } catch (err) {
    showToast(`Koneksi gagal: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = "Urutkan Sekarang";
    grid.classList.remove("loading");
  }
}

function updateSummaryAndMetrics(data) {
  const sentence = document.getElementById("summarySentence");
  sentence.textContent = "";

  const shortAlgo = (data.algorithm_name || "").includes("Insertion")
    ? "Insertion Sort"
    : "Merge Sort";
  const orderText = data.ascending ? "terendah ke tertinggi" : "tertinggi ke terendah";

  sentence.append("Selesai! ");
  sentence.appendChild(el("strong", "", `${fmtNum(data.total_sorted || 0)} film`));
  sentence.append(` diurutkan ${orderText} memakai `);
  sentence.appendChild(el("strong", "", shortAlgo));
  sentence.append(` (${data.scenario_label || "Acak"}).`);

  document.getElementById("metricTime").textContent = fmtMs(data.execution_time_ms || 0);
  document.getElementById("metricComparisons").textContent = `${fmtNum(data.comparisons || 0)}×`;
  document.getElementById("metricWrites").textContent = `${fmtNum(data.writes || 0)}×`;
}

async function runCompare() {
  const btn = document.getElementById("compareBtn");
  btn.disabled = true;
  btn.textContent = "Membandingkan...";

  try {
    const res = await fetch("/api/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(getSortParams()),
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      showToast(data.error || "Tidak ada film untuk dibandingkan.");
      return;
    }

    renderCompareBanner(data);

    const activeData = state.algo === "insertion" ? data.insertion : data.merge;
    updateSummaryAndMetrics({
      algorithm_name: activeData.algorithm_name,
      scenario_label: data.scenario_label,
      execution_time_ms: activeData.execution_time_ms,
      total_sorted: activeData.total_sorted,
      comparisons: activeData.comparisons,
      writes: activeData.writes,
      ascending: data.ascending,
    });
    state.lastMovies = data.merge.movies || [];
    renderMovies(state.lastMovies, data.actual_size, data.pool_size, data.ascending);
  } catch (err) {
    showToast(`Gagal membandingkan: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = "Bandingkan Keduanya";
  }
}

function renderCompareBanner(data) {
  const banner = document.getElementById("compareBanner");
  const headline = document.getElementById("compareHeadline");
  const explain = document.getElementById("compareExplain");
  const bars = document.getElementById("compareBars");
  bars.textContent = "";

  const insMs = data.insertion.execution_time_ms;
  const mergeMs = data.merge.execution_time_ms;
  const maxMs = Math.max(insMs, mergeMs, 0.0001);

  const winnerName = data.winner === "insertion" ? "Insertion Sort" : "Merge Sort";
  headline.textContent = `${winnerName} menang — ${data.speedup}× lebih cepat!`;

  if (data.scenario === "nearly_sorted" && data.winner === "insertion") {
    explain.textContent = "Karena datanya sudah hampir rapi, Insertion Sort hanya sedikit menggeser film baru tanpa overhead rekursi.";
  } else if (data.scenario === "reverse_sorted" && data.winner === "merge") {
    explain.textContent = "Data terbalik adalah kondisi terburuk Insertion Sort (O(n²)), sedangkan Merge Sort tetap stabil cepat di O(n log n).";
  } else if (data.winner === "merge") {
    explain.textContent = "Untuk data acak, strategi divide & conquer Merge Sort melakukan perbandingan jauh lebih sedikit.";
  } else {
    explain.textContent = "Pada ukuran dan kondisi sampel ini, Insertion Sort memiliki overhead lebih kecil dibanding rekursi Merge Sort.";
  }

  const items = [
    { name: "Insertion Sort (Iteratif)", cls: "ins", dot: "dot-insertion", ms: insMs, comp: data.insertion.comparisons },
    { name: "Merge Sort (Rekursif)", cls: "merge", dot: "dot-merge", ms: mergeMs, comp: data.merge.comparisons },
  ];

  for (const item of items) {
    const row = el("div", "cbar-row");
    const lbl = el("div", "cbar-label");
    lbl.appendChild(el("span", `dot ${item.dot}`));
    lbl.appendChild(el("span", "", item.name));
    row.appendChild(lbl);

    const track = el("div", "cbar-track");
    const fill = el("div", `cbar-fill ${item.cls}`);
    fill.style.width = `${Math.max(4, (item.ms / maxMs) * 100)}%`;
    track.appendChild(fill);
    row.appendChild(track);

    row.appendChild(el("div", "cbar-num", `${fmtMs(item.ms)} · ${fmtNum(item.comp)}× banding`));
    bars.appendChild(row);
  }

  banner.classList.remove("hidden");
  banner.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function renderMovies(movies, totalSorted, poolSize, ascending) {
  const info = document.getElementById("resultsInfo");
  const dirLabel = ascending ? "terendah → tertinggi" : "tertinggi → terendah";
  info.textContent = `Menampilkan ${fmtNum(movies.length)} dari ${fmtNum(totalSorted)} film (${dirLabel}) · Klik kartu untuk detail`;

  const grid = document.getElementById("movieGrid");
  const tableBody = document.getElementById("movieTableBody");
  grid.textContent = "";
  tableBody.textContent = "";

  if (!movies.length) {
    const empty = el("div", "empty-state");
    empty.appendChild(el("strong", "", "Film tidak ditemukan. "));
    empty.append("Coba hapus kata kunci pencarian atau pilih 'Semua Genre'.");
    grid.appendChild(empty);
    return;
  }

  movies.forEach((movie, index) => {
    const rank = index + 1;
    const [c1, c2] = paletteForMovie(movie);

    // Card
    const card = el("article", "movie-card");
    card.addEventListener("click", () => openMovieModal(movie, rank));

    const poster = el("div", "movie-poster");
    poster.style.setProperty("--c1", c1);
    poster.style.setProperty("--c2", c2);

    const posterTop = el("div", "movie-poster-top");
    posterTop.appendChild(el("span", "rank-badge", `#${rank}`));
    posterTop.appendChild(el("span", "rating-badge", `★ ${movie.vote_average.toFixed(1)}`));
    poster.appendChild(posterTop);
    poster.appendChild(el("div", "poster-monogram", initialsForTitle(movie.title)));
    card.appendChild(poster);

    const body = el("div", "movie-body");
    body.appendChild(el("h3", "movie-title", movie.title));

    const genreList = el("div", "genre-list");
    const genres = movie.genres && movie.genres.length ? movie.genres.slice(0, 3) : ["Umum"];
    for (const g of genres) {
      genreList.appendChild(el("span", "genre-chip", g));
    }
    body.appendChild(genreList);

    const footer = el("div", "movie-footer");
    footer.appendChild(el("span", "", "Popularitas"));
    footer.appendChild(el("strong", "", Number(movie.popularity).toFixed(2)));
    body.appendChild(footer);

    card.appendChild(body);
    grid.appendChild(card);

    // Table row
    const tr = el("tr", "clickable-row");
    tr.addEventListener("click", () => openMovieModal(movie, rank));
    tr.appendChild(el("td", "", String(rank)));
    tr.appendChild(el("td", "", movie.title));
    tr.appendChild(el("td", "num accent-gold", `★ ${movie.vote_average.toFixed(1)}`));
    tr.appendChild(el("td", "num", Number(movie.popularity).toFixed(2)));
    tr.appendChild(el("td", "", movie.genres && movie.genres.length ? movie.genres.join(", ") : "-"));
    tableBody.appendChild(tr);
  });

  applyViewMode();
}

function openMovieModal(movie, rank) {
  state.activeModalMovie = movie;
  const [c1, c2] = paletteForMovie(movie);
  const poster = document.getElementById("modalPoster");
  poster.style.setProperty("--c1", c1);
  poster.style.setProperty("--c2", c2);

  document.getElementById("modalRank").textContent = `Peringkat #${rank}`;
  document.getElementById("modalTitle").textContent = movie.title;
  document.getElementById("modalRating").textContent = `★ ${movie.vote_average.toFixed(1)} / 10`;
  document.getElementById("modalPopularity").textContent = Number(movie.popularity).toFixed(2);
  document.getElementById("modalRatingBar").style.width = `${Math.max(4, movie.vote_average * 10)}%`;

  const genresBox = document.getElementById("modalGenres");
  genresBox.textContent = "";
  const genres = movie.genres && movie.genres.length ? movie.genres : ["Umum"];
  for (const g of genres) {
    genresBox.appendChild(el("span", "genre-chip", g));
  }

  const similarBtn = document.getElementById("modalFilterGenreBtn");
  if (movie.genres && movie.genres.length > 0) {
    similarBtn.classList.remove("hidden");
    similarBtn.textContent = `Filter genre ${movie.genres[0]}`;
  } else {
    similarBtn.classList.add("hidden");
  }

  document.getElementById("movieModal").classList.remove("hidden");
}

function closeMovieModal() {
  document.getElementById("movieModal").classList.add("hidden");
  state.activeModalMovie = null;
}

function applyViewMode() {
  const grid = document.getElementById("movieGrid");
  const tableWrap = document.getElementById("movieTableWrap");
  if (state.view === "grid") {
    grid.classList.remove("hidden");
    tableWrap.classList.add("hidden");
  } else {
    grid.classList.add("hidden");
    tableWrap.classList.remove("hidden");
  }
}

async function loadBenchmark() {
  const res = await fetch("/api/benchmark");
  const data = await res.json();
  state.benchmarkRecords = data.records || [];
  state.benchmarkLoaded = true;
  if (data.chart_url) {
    document.getElementById("matplotlibImg").src = data.chart_url;
    document.getElementById("downloadChartLink").href = data.chart_url;
  }
  renderBenchmarkAll(state.benchmarkRecords);
  updateSummaryInsights(state.benchmarkRecords);
}

async function runLiveBenchmark() {
  const btn = document.getElementById("runBenchmarkBtn");
  const status = document.getElementById("benchmarkStatus");
  const repeats = Number(document.getElementById("repeatsSelect").value);

  btn.disabled = true;
  btn.textContent = "Sedang menguji...";
  status.classList.remove("hidden");
  status.textContent = `Menguji n=100..1000 pada 3 skenario (${repeats}× pengulangan)... mohon tunggu beberapa detik.`;

  try {
    const res = await fetch("/api/benchmark/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ repeats }),
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      status.textContent = data.error || "Gagal menjalankan benchmark.";
      return;
    }

    state.benchmarkRecords = data.records || [];
    renderBenchmarkAll(state.benchmarkRecords);
    updateSummaryInsights(state.benchmarkRecords);

    if (data.chart_url) {
      document.getElementById("matplotlibImg").src = data.chart_url;
      document.getElementById("downloadChartLink").href = data.chart_url;
    }
    status.textContent = `Selesai! Grafik interaktif dan PNG (${repeats}× pengulangan) sudah diperbarui.`;
    showToast("Benchmark live selesai diperbarui");
  } catch (err) {
    status.textContent = `Koneksi gagal: ${err.message}`;
  } finally {
    btn.disabled = false;
    btn.textContent = "Uji Ulang Benchmark";
  }
}

function renderBenchmarkAll(records) {
  const timeGrid = document.getElementById("timeChartsGrid");
  const compGrid = document.getElementById("compChartsGrid");
  const tablesWrap = document.getElementById("benchmarkTables");
  timeGrid.textContent = "";
  compGrid.textContent = "";
  tablesWrap.textContent = "";

  if (!records.length) {
    timeGrid.appendChild(el("div", "empty-state", "Belum ada data benchmark. Klik 'Uji Ulang Benchmark'."));
    return;
  }

  for (const scenario of SCENARIOS) {
    const scRecords = records.filter((r) => r.scenario === scenario);
    timeGrid.appendChild(buildSvgChartCard(scenario, scRecords, "avg_time_ms", "ms"));
    compGrid.appendChild(buildSvgChartCard(scenario, scRecords, "comparisons", "banding"));
    tablesWrap.appendChild(buildScenarioTable(scenario, scRecords));
  }
}

function buildSvgChartCard(title, scRecords, metricKey, unitLabel) {
  const card = el("div", "chart-card");
  card.appendChild(el("h4", "", title));

  const W = 380;
  const H = 230;
  const pad = { top: 18, right: 16, bottom: 36, left: 58 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const insPts = scRecords.filter((r) => r.algorithm.includes("Insertion"));
  const mergePts = scRecords.filter((r) => r.algorithm.includes("Merge"));
  const sizes = [100, 200, 400, 600, 800, 1000];

  let maxVal = 0;
  for (const r of scRecords) {
    if (r[metricKey] > maxVal) maxVal = r[metricKey];
  }
  maxVal = maxVal > 0 ? maxVal * 1.15 : 1;

  const xPos = (n) => pad.left + ((n - 100) / 900) * plotW;
  const yPos = (v) => pad.top + plotH - (v / maxVal) * plotH;

  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.classList.add("chart-svg");

  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const val = (maxVal / ticks) * i;
    const y = yPos(val);
    const line = document.createElementNS(ns, "line");
    line.setAttribute("x1", pad.left);
    line.setAttribute("x2", W - pad.right);
    line.setAttribute("y1", y);
    line.setAttribute("y2", y);
    line.setAttribute("stroke", "rgba(255,255,255,0.08)");
    line.setAttribute("stroke-dasharray", "3 3");
    svg.appendChild(line);

    const lbl = document.createElementNS(ns, "text");
    lbl.setAttribute("x", pad.left - 8);
    lbl.setAttribute("y", y + 4);
    lbl.setAttribute("text-anchor", "end");
    lbl.setAttribute("fill", "#9aa5b8");
    lbl.setAttribute("font-size", "10");
    lbl.textContent = metricKey === "avg_time_ms"
      ? (maxVal >= 10 ? val.toFixed(1) : val.toFixed(2))
      : Math.round(val).toLocaleString("id-ID");
    svg.appendChild(lbl);
  }

  for (const n of sizes) {
    const lbl = document.createElementNS(ns, "text");
    lbl.setAttribute("x", xPos(n));
    lbl.setAttribute("y", H - 10);
    lbl.setAttribute("text-anchor", "middle");
    lbl.setAttribute("fill", "#9aa5b8");
    lbl.setAttribute("font-size", "10");
    lbl.textContent = String(n);
    svg.appendChild(lbl);
  }

  const drawSeries = (pts, color, dashed, label) => {
    if (!pts.length) return;
    const pathD = pts
      .map((p, idx) => `${idx === 0 ? "M" : "L"} ${xPos(p.size).toFixed(1)} ${yPos(p[metricKey]).toFixed(1)}`)
      .join(" ");

    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", pathD);
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", color);
    path.setAttribute("stroke-width", "2.5");
    if (dashed) path.setAttribute("stroke-dasharray", "6 4");
    svg.appendChild(path);

    for (const p of pts) {
      const dot = document.createElementNS(ns, "circle");
      dot.setAttribute("cx", xPos(p.size));
      dot.setAttribute("cy", yPos(p[metricKey]));
      dot.setAttribute("r", "4.5");
      dot.setAttribute("fill", color);
      dot.setAttribute("stroke", "#0b0e14");
      dot.setAttribute("stroke-width", "1.6");
      dot.style.cursor = "pointer";

      dot.addEventListener("mouseenter", (evt) => {
        dot.setAttribute("r", "6.5");
        const valText = metricKey === "avg_time_ms"
          ? fmtMs(p[metricKey])
          : `${fmtNum(p[metricKey])} ${unitLabel}`;
        showTooltip(evt, `${label} · n=${p.size}: ${valText}`);
      });
      dot.addEventListener("mousemove", moveTooltip);
      dot.addEventListener("mouseleave", () => {
        dot.setAttribute("r", "4.5");
        hideTooltip();
      });
      svg.appendChild(dot);
    }
  };

  drawSeries(mergePts, "#3b82f6", true, "Merge Sort");
  drawSeries(insPts, "#f05252", false, "Insertion Sort");

  card.appendChild(svg);
  return card;
}

function buildScenarioTable(scenario, scRecords) {
  const wrap = el("div");
  wrap.appendChild(el("h4", "table-scenario-title", scenario));

  const tableBox = el("div", "table-wrap");
  const table = el("table", "data-table");
  const thead = el("thead");
  const headRow = el("tr");
  ["n", "Insertion Sort (ms)", "Merge Sort (ms)", "Banding Ins", "Banding Merge", "Pemenang"].forEach(
    (h) => headRow.appendChild(el("th", h.includes("(") || h.includes("Banding") ? "num" : "", h))
  );
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = el("tbody");
  const sizes = [100, 200, 400, 600, 800, 1000];
  for (const n of sizes) {
    const ins = scRecords.find((r) => r.size === n && r.algorithm.includes("Insertion"));
    const mer = scRecords.find((r) => r.size === n && r.algorithm.includes("Merge"));
    if (!ins || !mer) continue;

    const insWins = ins.avg_time_ms < mer.avg_time_ms;
    const ratio = insWins
      ? (mer.avg_time_ms / Math.max(ins.avg_time_ms, 0.0001)).toFixed(1)
      : (ins.avg_time_ms / Math.max(mer.avg_time_ms, 0.0001)).toFixed(1);

    const tr = el("tr");
    tr.appendChild(el("td", "", String(n)));
    tr.appendChild(el("td", `num ${insWins ? "winner-cell" : ""}`, fmtMs(ins.avg_time_ms)));
    tr.appendChild(el("td", `num ${!insWins ? "winner-cell" : ""}`, fmtMs(mer.avg_time_ms)));
    tr.appendChild(el("td", "num", fmtNum(ins.comparisons)));
    tr.appendChild(el("td", "num", fmtNum(mer.comparisons)));
    tr.appendChild(el("td", "winner-cell", `${insWins ? "Insertion" : "Merge"} (${ratio}×)`));
    tbody.appendChild(tr);
  }

  table.appendChild(tbody);
  tableBox.appendChild(table);
  wrap.appendChild(tableBox);
  return wrap;
}

function updateSummaryInsights(records) {
  const findPair = (scenario) => ({
    ins: records.find((r) => r.scenario === scenario && r.size === 1000 && r.algorithm.includes("Insertion")),
    mer: records.find((r) => r.scenario === scenario && r.size === 1000 && r.algorithm.includes("Merge")),
  });

  const best = findPair(SCENARIOS[0]);
  const avg = findPair(SCENARIOS[1]);
  const worst = findPair(SCENARIOS[2]);

  if (best.ins && best.mer) {
    const ratio = (best.mer.avg_time_ms / Math.max(best.ins.avg_time_ms, 0.0001)).toFixed(1);
    document.getElementById("tldrBestWinner").textContent = `Insertion Sort ${ratio}× lebih cepat`;
    document.getElementById("tldrBestDetail").textContent =
      `Di n=1.000: ${fmtMs(best.ins.avg_time_ms)} vs ${fmtMs(best.mer.avg_time_ms)} (${fmtNum(best.ins.comparisons)} vs ${fmtNum(best.mer.comparisons)} banding).`;
    document.getElementById("adrInsEvidence").textContent =
      `Bukti uji (n=1.000, hampir rapi): Insertion Sort ${fmtMs(best.ins.avg_time_ms)} vs Merge Sort ${fmtMs(best.mer.avg_time_ms)} — Insertion Sort ${ratio}× lebih cepat.`;
  }

  if (avg.ins && avg.mer) {
    const ratio = (avg.ins.avg_time_ms / Math.max(avg.mer.avg_time_ms, 0.0001)).toFixed(1);
    document.getElementById("tldrAvgWinner").textContent = `Merge Sort ${ratio}× lebih cepat`;
    document.getElementById("tldrAvgDetail").textContent =
      `Di n=1.000: ${fmtMs(avg.mer.avg_time_ms)} vs ${fmtMs(avg.ins.avg_time_ms)} (${fmtNum(avg.mer.comparisons)} vs ${fmtNum(avg.ins.comparisons)} banding).`;
  }

  if (worst.ins && worst.mer) {
    const ratio = (worst.ins.avg_time_ms / Math.max(worst.mer.avg_time_ms, 0.0001)).toFixed(1);
    document.getElementById("tldrWorstWinner").textContent = `Merge Sort ${ratio}× lebih cepat`;
    document.getElementById("tldrWorstDetail").textContent =
      `Di n=1.000: ${fmtMs(worst.mer.avg_time_ms)} vs ${fmtMs(worst.ins.avg_time_ms)} (${fmtNum(worst.mer.comparisons)} vs ${fmtNum(worst.ins.comparisons)} banding).`;
    document.getElementById("adrMergeEvidence").textContent =
      `Bukti uji (n=1.000, data terbalik): Merge Sort ${fmtMs(worst.mer.avg_time_ms)} vs Insertion Sort ${fmtMs(worst.ins.avg_time_ms)} — Merge Sort ${ratio}× lebih cepat.`;
  }
}

function showTooltip(evt, text) {
  const tip = document.getElementById("chartTooltip");
  tip.textContent = text;
  tip.classList.remove("hidden");
  moveTooltip(evt);
}

function moveTooltip(evt) {
  const tip = document.getElementById("chartTooltip");
  tip.style.left = `${evt.clientX + 12}px`;
  tip.style.top = `${evt.clientY - 30}px`;
}

function hideTooltip() {
  document.getElementById("chartTooltip").classList.add("hidden");
}

function setupEvents() {
  // Tabs
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      document.querySelectorAll(".tab-btn").forEach((b) => {
        b.classList.toggle("active", b === btn);
        b.setAttribute("aria-selected", b === btn ? "true" : "false");
      });
      document.querySelectorAll(".tab-panel").forEach((p) => {
        p.classList.toggle("active", p.id === `tab-${target}`);
      });
      if ((target === "benchmark" || target === "adr") && !state.benchmarkLoaded) {
        loadBenchmark();
      }
    });
  });

  // Dismiss quick guide
  document.getElementById("dismissGuideBtn").addEventListener("click", () => {
    document.getElementById("guideBanner").classList.add("hidden");
  });

  // Algorithm cards
  document.querySelectorAll(".algo-card").forEach((card) => {
    card.addEventListener("click", () => {
      state.algo = card.dataset.algo;
      document.querySelectorAll(".algo-card").forEach((c) => c.classList.toggle("active", c === card));
      runSort(true);
    });
  });

  // All-genre chip
  const allChip = document.querySelector('#genreChips .chip[data-genre=""]');
  if (allChip) {
    allChip.addEventListener("click", () => {
      syncGenreUI("");
      runSort();
    });
  }

  // Dropdown genre sync
  document.getElementById("genreSelect").addEventListener("change", (evt) => {
    syncGenreUI(evt.target.value);
    runSort();
  });

  // Quick scenario presets -> langsung jalankan perbandingan agar user langsung "ngeh"!
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      syncScenarioUI(btn.dataset.preset);
      runCompare();
    });
  });

  // Advanced drawer toggle
  document.getElementById("toggleAdvancedBtn").addEventListener("click", (evt) => {
    const drawer = document.getElementById("advancedDrawer");
    const willOpen = drawer.classList.contains("hidden");
    drawer.classList.toggle("hidden", !willOpen);
    evt.currentTarget.setAttribute("aria-expanded", willOpen ? "true" : "false");
    evt.currentTarget.textContent = willOpen ? "Sembunyikan opsi ▴" : "Opsi lanjutan ▾";
  });

  document.getElementById("scenarioSelect").addEventListener("change", (evt) => {
    syncScenarioUI(evt.target.value);
    runSort();
  });

  // View toggle
  document.querySelectorAll(".view-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.view = btn.dataset.view;
      document.querySelectorAll(".view-btn").forEach((b) => b.classList.toggle("active", b === btn));
      applyViewMode();
    });
  });

  document.getElementById("sortBtn").addEventListener("click", () => runSort(true));
  document.getElementById("compareBtn").addEventListener("click", runCompare);
  document.getElementById("closeCompareBtn").addEventListener("click", () => {
    document.getElementById("compareBanner").classList.add("hidden");
  });

  document.getElementById("shuffleSeedBtn").addEventListener("click", () => {
    state.seed = Math.floor(Math.random() * 100000);
    runSort(true);
    showToast("Sampel film berhasil diacak ulang");
  });

  ["sizeSelect", "orderSelect", "limitSelect"].forEach((id) => {
    document.getElementById(id).addEventListener("change", () => runSort());
  });

  document.getElementById("searchInput").addEventListener("keydown", (evt) => {
    if (evt.key === "Enter") runSort(true);
  });

  document.getElementById("runBenchmarkBtn").addEventListener("click", runLiveBenchmark);

  // Modal events
  document.getElementById("closeModalBtn").addEventListener("click", closeMovieModal);
  document.getElementById("modalDoneBtn").addEventListener("click", closeMovieModal);
  document.getElementById("movieModal").addEventListener("click", (evt) => {
    if (evt.target.id === "movieModal") closeMovieModal();
  });
  document.getElementById("modalFilterGenreBtn").addEventListener("click", () => {
    const movie = state.activeModalMovie;
    if (movie && movie.genres && movie.genres.length > 0) {
      syncGenreUI(movie.genres[0]);
      closeMovieModal();
      runSort(true);
    }
  });
  document.addEventListener("keydown", (evt) => {
    if (evt.key === "Escape") closeMovieModal();
  });
}

(async function init() {
  setupEvents();
  await fetchMeta();
  await runSort(false);
})();
