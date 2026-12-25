"use strict";

const state = {
  algo: "merge",
  view: "grid",
  seed: 42,
  lastMovies: [],
  benchmarkRecords: [],
  benchmarkLoaded: false,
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

const SCENARIOS = [
  "Hampir Terurut (Best Case)",
  "Acak (Average Case)",
  "Terurut Terbalik (Worst Case)",
];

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

function getSortParams() {
  return {
    algorithm: state.algo,
    size: Number(document.getElementById("sizeSelect").value),
    scenario: document.getElementById("scenarioSelect").value,
    ascending: document.getElementById("orderSelect").value === "asc",
    genre: document.getElementById("genreSelect").value,
    query: document.getElementById("searchInput").value.trim(),
    limit: document.getElementById("limitSelect").value === "all"
      ? "all"
      : Number(document.getElementById("limitSelect").value),
    seed: state.seed,
  };
}

async function fetchMeta() {
  const res = await fetch("/api/meta");
  const data = await res.json();

  const badge = document.getElementById("datasetBadge");
  badge.textContent = `${fmtNum(data.total_valid)} film valid`;

  const genreSelect = document.getElementById("genreSelect");
  for (const g of data.genres) {
    const opt = el("option", "", g);
    opt.value = g;
    genreSelect.appendChild(opt);
  }

  if (data.chart_url) {
    document.getElementById("matplotlibImg").src = data.chart_url;
    document.getElementById("downloadChartLink").href = data.chart_url;
  }
}

async function runSort() {
  const btn = document.getElementById("sortBtn");
  btn.disabled = true;
  btn.textContent = "Mengurutkan...";

  try {
    const res = await fetch("/api/sort", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(getSortParams()),
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      alert(data.error || "Gagal mengurutkan film.");
      return;
    }

    updateMetrics(data);
    state.lastMovies = data.movies || [];
    renderMovies(state.lastMovies, data.total_sorted, data.pool_size, data.ascending);
  } catch (err) {
    alert(`Terjadi kesalahan koneksi: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = "Urutkan Film";
  }
}

function updateMetrics(data) {
  document.getElementById("metricAlgo").textContent = data.algorithm_name || "—";
  document.getElementById("metricScenario").textContent = data.scenario_label || "—";
  document.getElementById("metricTime").textContent = fmtMs(data.execution_time_ms || 0);
  document.getElementById("metricCount").textContent = `${fmtNum(data.total_sorted || 0)} film diurutkan`;
  document.getElementById("metricComparisons").textContent = fmtNum(data.comparisons || 0);
  document.getElementById("metricWrites").textContent = fmtNum(data.writes || 0);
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
      alert(data.error || "Tidak ada data untuk dibandingkan.");
      return;
    }

    renderCompareBanner(data);

    // Tampilkan daftar film hasil pengurutan Merge (identik dengan Insertion)
    const activeData = state.algo === "insertion" ? data.insertion : data.merge;
    updateMetrics({
      algorithm_name: activeData.algorithm_name,
      scenario_label: data.scenario_label,
      execution_time_ms: activeData.execution_time_ms,
      total_sorted: activeData.total_sorted,
      comparisons: activeData.comparisons,
      writes: activeData.writes,
    });
    state.lastMovies = data.merge.movies || [];
    renderMovies(state.lastMovies, data.actual_size, data.pool_size, data.ascending);
  } catch (err) {
    alert(`Gagal membandingkan: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = "Bandingkan Keduanya";
  }
}

function renderCompareBanner(data) {
  const banner = document.getElementById("compareBanner");
  const headline = document.getElementById("compareHeadline");
  const bars = document.getElementById("compareBars");
  bars.textContent = "";

  const insMs = data.insertion.execution_time_ms;
  const mergeMs = data.merge.execution_time_ms;
  const maxMs = Math.max(insMs, mergeMs, 0.0001);

  const winnerLabel = data.winner === "insertion"
    ? "Insertion Sort (Iteratif)"
    : "Merge Sort (Rekursif)";
  headline.textContent = `${winnerLabel} ${data.speedup}× lebih cepat pada ${data.scenario_label} (n=${fmtNum(data.actual_size)})`;

  const items = [
    {
      name: "Insertion Sort (Iteratif)",
      cls: "ins",
      ms: insMs,
      comp: data.insertion.comparisons,
    },
    {
      name: "Merge Sort (Rekursif)",
      cls: "merge",
      ms: mergeMs,
      comp: data.merge.comparisons,
    },
  ];

  for (const item of items) {
    const row = el("div", "cbar-row");
    row.appendChild(el("div", "", item.name));

    const track = el("div", "cbar-track");
    const fill = el("div", `cbar-fill ${item.cls}`);
    fill.style.width = `${Math.max(4, (item.ms / maxMs) * 100)}%`;
    track.appendChild(fill);
    row.appendChild(track);

    row.appendChild(el("div", "cbar-num", `${fmtMs(item.ms)} · ${fmtNum(item.comp)} banding`));
    bars.appendChild(row);
  }

  banner.classList.remove("hidden");
}

function renderMovies(movies, totalSorted, poolSize, ascending) {
  const info = document.getElementById("resultsInfo");
  const dirLabel = ascending ? "terendah → tertinggi" : "tertinggi → terendah";
  info.textContent = `Menampilkan ${fmtNum(movies.length)} dari ${fmtNum(totalSorted)} film (${dirLabel}) · Pool filter: ${fmtNum(poolSize)} film`;

  const grid = document.getElementById("movieGrid");
  const tableBody = document.getElementById("movieTableBody");
  grid.textContent = "";
  tableBody.textContent = "";

  if (!movies.length) {
    grid.appendChild(el("div", "empty-state", "Tidak ada film yang cocok dengan filter pencarian."));
    return;
  }

  movies.forEach((movie, index) => {
    const rank = index + 1;
    const [c1, c2] = paletteForMovie(movie);

    // Card view
    const card = el("article", "movie-card");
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

    // Table view
    const tr = el("tr");
    tr.appendChild(el("td", "", String(rank)));
    tr.appendChild(el("td", "", movie.title));
    const ratingTd = el("td", "num accent-gold", `★ ${movie.vote_average.toFixed(1)}`);
    tr.appendChild(ratingTd);
    tr.appendChild(el("td", "num", Number(movie.popularity).toFixed(2)));
    tr.appendChild(el("td", "", movie.genres && movie.genres.length ? movie.genres.join(", ") : "-"));
    tableBody.appendChild(tr);
  });

  applyViewMode();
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
  updateAdrEvidence(state.benchmarkRecords);
}

async function runLiveBenchmark() {
  const btn = document.getElementById("runBenchmarkBtn");
  const status = document.getElementById("benchmarkStatus");
  const repeats = Number(document.getElementById("repeatsSelect").value);

  btn.disabled = true;
  btn.textContent = "Menjalankan...";
  status.classList.remove("hidden");
  status.textContent = `Menjalankan benchmark pada n=100..1000 (3 skenario × ${repeats} pengulangan) dan memperbarui grafik...`;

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
    updateAdrEvidence(state.benchmarkRecords);

    if (data.chart_url) {
      document.getElementById("matplotlibImg").src = data.chart_url;
      document.getElementById("downloadChartLink").href = data.chart_url;
    }
    status.textContent = `Selesai! Benchmark ${repeats}× pengulangan tersimpan ke hasil_benchmark.csv dan grafik_perbandingan.png diperbarui.`;
  } catch (err) {
    status.textContent = `Kesalahan koneksi: ${err.message}`;
  } finally {
    btn.disabled = false;
    btn.textContent = "Jalankan Benchmark Live";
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
    timeGrid.appendChild(el("div", "empty-state", "Belum ada data benchmark. Klik 'Jalankan Benchmark Live'."));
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
  const H = 225;
  const pad = { top: 18, right: 16, bottom: 34, left: 56 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const insPts = scRecords.filter((r) => r.algorithm.includes("Insertion"));
  const mergePts = scRecords.filter((r) => r.algorithm.includes("Merge"));
  const sizes = [100, 200, 400, 600, 800, 1000];

  let maxVal = 0;
  for (const r of scRecords) {
    if (r[metricKey] > maxVal) maxVal = r[metricKey];
  }
  maxVal = maxVal > 0 ? maxVal * 1.12 : 1;

  const xPos = (n) => pad.left + ((n - 100) / 900) * plotW;
  const yPos = (v) => pad.top + plotH - (v / maxVal) * plotH;

  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.classList.add("chart-svg");

  // Horizontal grid lines + Y labels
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
    lbl.setAttribute("fill", "#98a2b3");
    lbl.setAttribute("font-size", "10");
    lbl.textContent = metricKey === "avg_time_ms"
      ? (maxVal >= 10 ? val.toFixed(1) : val.toFixed(2))
      : Math.round(val).toLocaleString("id-ID");
    svg.appendChild(lbl);
  }

  // X axis labels
  for (const n of sizes) {
    const x = xPos(n);
    const lbl = document.createElementNS(ns, "text");
    lbl.setAttribute("x", x);
    lbl.setAttribute("y", H - 10);
    lbl.setAttribute("text-anchor", "middle");
    lbl.setAttribute("fill", "#98a2b3");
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
    path.setAttribute("stroke-width", "2.4");
    if (dashed) path.setAttribute("stroke-dasharray", "6 4");
    svg.appendChild(path);

    for (const p of pts) {
      const dot = document.createElementNS(ns, "circle");
      dot.setAttribute("cx", xPos(p.size));
      dot.setAttribute("cy", yPos(p[metricKey]));
      dot.setAttribute("r", "4");
      dot.setAttribute("fill", color);
      dot.setAttribute("stroke", "#0b0e14");
      dot.setAttribute("stroke-width", "1.5");
      dot.style.cursor = "pointer";

      dot.addEventListener("mouseenter", (evt) => {
        const valText = metricKey === "avg_time_ms"
          ? fmtMs(p[metricKey])
          : `${fmtNum(p[metricKey])} ${unitLabel}`;
        showTooltip(evt, `${label} · n=${p.size}: ${valText}`);
      });
      dot.addEventListener("mousemove", moveTooltip);
      dot.addEventListener("mouseleave", hideTooltip);
      svg.appendChild(dot);
    }
  };

  drawSeries(mergePts, "#3b82f6", true, "Merge Sort");
  drawSeries(insPts, "#e5484d", false, "Insertion Sort");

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
  ["n", "Insertion Sort (ms)", "Merge Sort (ms)", "Perbandingan Ins", "Perbandingan Merge", "Lebih Cepat"].forEach(
    (h) => headRow.appendChild(el("th", h.includes("(") || h.includes("Perbandingan") ? "num" : "", h))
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
    tr.appendChild(
      el("td", "winner-cell", `${insWins ? "Insertion" : "Merge"} (${ratio}×)`)
    );
    tbody.appendChild(tr);
  }

  table.appendChild(tbody);
  tableBox.appendChild(table);
  wrap.appendChild(tableBox);
  return wrap;
}

function updateAdrEvidence(records) {
  const insBest = records.find((r) => r.scenario === SCENARIOS[0] && r.size === 1000 && r.algorithm.includes("Insertion"));
  const merBest = records.find((r) => r.scenario === SCENARIOS[0] && r.size === 1000 && r.algorithm.includes("Merge"));
  const insWorst = records.find((r) => r.scenario === SCENARIOS[2] && r.size === 1000 && r.algorithm.includes("Insertion"));
  const merWorst = records.find((r) => r.scenario === SCENARIOS[2] && r.size === 1000 && r.algorithm.includes("Merge"));

  if (insBest && merBest) {
    const ratio = (merBest.avg_time_ms / Math.max(insBest.avg_time_ms, 0.0001)).toFixed(1);
    document.getElementById("adrInsEvidence").textContent =
      `Bukti benchmark (n=1000, hampir terurut): Insertion Sort ${fmtMs(insBest.avg_time_ms)} (${fmtNum(insBest.comparisons)} banding) vs Merge Sort ${fmtMs(merBest.avg_time_ms)} (${fmtNum(merBest.comparisons)} banding) — Insertion Sort ~${ratio}× lebih cepat.`;
  }
  if (insWorst && merWorst) {
    const ratio = (insWorst.avg_time_ms / Math.max(merWorst.avg_time_ms, 0.0001)).toFixed(1);
    document.getElementById("adrMergeEvidence").textContent =
      `Bukti benchmark (n=1000, terurut terbalik): Merge Sort ${fmtMs(merWorst.avg_time_ms)} (${fmtNum(merWorst.comparisons)} banding) vs Insertion Sort ${fmtMs(insWorst.avg_time_ms)} (${fmtNum(insWorst.comparisons)} banding) — Merge Sort ~${ratio}× lebih cepat.`;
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
  tip.style.top = `${evt.clientY - 28}px`;
}

function hideTooltip() {
  document.getElementById("chartTooltip").classList.add("hidden");
}

function setupEvents() {
  // Tab navigation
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

  // Algorithm segmented buttons
  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.algo = btn.dataset.algo;
      document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
      runSort();
    });
  });

  // View mode toggle
  document.querySelectorAll(".view-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.view = btn.dataset.view;
      document.querySelectorAll(".view-btn").forEach((b) => b.classList.toggle("active", b === btn));
      applyViewMode();
    });
  });

  document.getElementById("sortBtn").addEventListener("click", runSort);
  document.getElementById("compareBtn").addEventListener("click", runCompare);
  document.getElementById("closeCompareBtn").addEventListener("click", () => {
    document.getElementById("compareBanner").classList.add("hidden");
  });
  document.getElementById("shuffleSeedBtn").addEventListener("click", () => {
    state.seed = Math.floor(Math.random() * 100000);
    runSort();
  });

  ["sizeSelect", "scenarioSelect", "orderSelect", "genreSelect", "limitSelect"].forEach((id) => {
    document.getElementById(id).addEventListener("change", runSort);
  });

  document.getElementById("searchInput").addEventListener("keydown", (evt) => {
    if (evt.key === "Enter") runSort();
  });

  document.getElementById("runBenchmarkBtn").addEventListener("click", runLiveBenchmark);
}

(async function init() {
  setupEvents();
  await fetchMeta();
  await runSort();
})();
