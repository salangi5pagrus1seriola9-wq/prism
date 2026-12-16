// Monte Carlo simulation of the Scenario-weighted VC inputs.
// Each trial draws exit-year revenue, EV/revenue and (optionally) dilution from triangular
// distributions and applies the same formula as scenarioValue() in scenarios.js.
// Deterministic: seeded PRNG, never Math.random.
function mcRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Triangular(min, mode, max) by inverse transform; degenerate ranges return the mode.
function mcTri(u, lo, mode, hi) {
  if (!(hi > lo)) return mode;
  const m = Math.min(hi, Math.max(lo, mode)),
    fc = (m - lo) / (hi - lo);
  return u < fc
    ? lo + Math.sqrt(u * (hi - lo) * (m - lo))
    : hi - Math.sqrt((1 - u) * (hi - lo) * (hi - m));
}
// Linear-interpolated percentile of a sorted array (q between 0 and 1).
function mcQuantile(sorted, q) {
  const n = sorted.length;
  if (!n) return NaN;
  const pos = Math.min(n - 1, Math.max(0, q * (n - 1))),
    lo = Math.floor(pos),
    hi = Math.min(n - 1, lo + 1);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}
function runMonteCarlo(v, b, opts = {}) {
  if (!v || !b || scUnset(v) || !(b.target > 0)) return null;
  const trials = Math.max(1, Math.floor(opts.trials || 10000)),
    seed = opts.seed == null ? 20260101 : opts.seed,
    bins = opts.bins || 40,
    rnd = mcRng(seed),
    dilutionFixed = !(v.mcDilLo || v.mcDilHi),
    dLo = Math.min(v.mcDilLo, b.dilution),
    dHi = Math.max(v.mcDilHi, b.dilution),
    vals = new Float64Array(trials);
  let sum = 0;
  for (let i = 0; i < trials; i++) {
    const rev = mcTri(rnd(), v.scRev1, v.scRev2, v.scRev3),
      mult = mcTri(rnd(), v.scMult1, v.scMult2, v.scMult3),
      dil = dilutionFixed ? b.dilution : mcTri(rnd(), dLo, b.dilution, dHi),
      x = (Math.max(0, rev * mult - v.netDebt) * (1 - dil / 100)) / b.target - b.raise;
    vals[i] = x;
    sum += x;
  }
  let above = 0,
    below = 0;
  for (let i = 0; i < trials; i++) {
    if (vals[i] >= b.pre) above++;
    if (vals[i] < 0) below++;
  }
  const sorted = Float64Array.from(vals).sort(),
    q = (p) => mcQuantile(sorted, p),
    lo = q(0.005);
  let hi = q(0.995);
  if (!(hi > lo)) hi = lo + 1;
  const w = (hi - lo) / bins,
    edges = Array.from({ length: bins + 1 }, (_, i) => lo + i * w),
    counts = new Array(bins).fill(0);
  for (let i = 0; i < trials; i++) {
    const k = Math.floor((vals[i] - lo) / w);
    counts[Math.min(bins - 1, Math.max(0, k))]++;
  }
  return {
    trials,
    seed,
    mean: sum / trials,
    p5: q(0.05),
    p25: q(0.25),
    p50: q(0.5),
    p75: q(0.75),
    p95: q(0.95),
    min: sorted[0],
    max: sorted[trials - 1],
    pAbove: above / trials,
    pBelowRaise: below / trials,
    hist: { edges, counts },
    dilutionFixed,
  };
}
const mcPct = (x) => (x > 0 && x < 0.001 ? "<0.1" : f(Math.round(x * 1000) / 10));
const mcCache = { key: "", res: null };
// The page and the chart share one run per set of inputs.
function mcResult() {
  const key = JSON.stringify([valuation, a.pre, a.raise, a.dilution, a.target]);
  if (mcCache.key !== key) {
    mcCache.res = runMonteCarlo(valuation, a);
    mcCache.key = key;
  }
  return mcCache.res;
}
function simulationPage() {
  const v = valuation,
    head =
      '<div class="row"><h2>Monte Carlo simulation (VC method)</h2>' +
      (scUnset(v) ? "" : "<button onclick=\"editVal(false,'scenarioForm')\">Edit scenarios</button>") +
      "</div>";
  if (scUnset(v))
    return (
      "<article>" +
      head +
      '<p class="alert">Scenarios are not configured, so there is nothing to simulate. Enter Bear, Base and Bull cases first.</p>' +
      "<button style=\"margin-top:12px\" onclick=\"editVal(false,'scenarioForm')\">Edit scenarios</button></article>"
    );
  const r = mcResult();
  if (!r)
    return (
      "<article>" +
      head +
      '<p class="alert">The simulation needs a target MOIC above zero. Update the target in the deal inputs.</p></article>'
    );
  const rank = (1 - r.pAbove) * 100,
    s = scenarioValues(v, a),
    row = (label, val) => "<tr><td>" + label + "</td><td>" + f(val) + "</td></tr>",
    intro =
      "<article>" +
      head +
      '<p class="muted" style="margin-top:6px">Draws exit-year revenue, EV/revenue and future dilution at random between your Bear and Bull assumptions, then applies the VC method to each draw to show the range of pre-money values those assumptions imply.</p>' +
      '<p class="muted" style="margin-top:6px">This uses the Scenario-weighted VC inputs: Bear, Base and Bull revenue and multiple' +
      (r.dilutionFixed ? ", with dilution fixed at " + f(a.dilution) + "%." : ", and the dilution range (" + f(Math.min(v.mcDilLo, a.dilution)) + "% to " + f(Math.max(v.mcDilHi, a.dilution)) + "%).") +
      "</p></article>";
  return (
    intro +
    '<div class="metrics">' +
    metric("Median pre-money", f(r.p50), "JPY m", "Half of the " + f(r.trials) + " trials fall below this") +
    metric("Mean pre-money", f(r.mean), "JPY m", "Average of all trials") +
    metric("Probability value ≥ proposed", mcPct(r.pAbove), "%", "Proposed pre-money " + fmt(a.pre), r.pAbove >= 0.5 ? "green" : "red") +
    metric("Probability value below zero", mcPct(r.pBelowRaise), "%", "Does not cover the round size of " + fmt(a.raise), r.pBelowRaise > 0.1 ? "red" : "") +
    "</div>" +
    "<article><div class=\"row\"><h2>Distribution of simulated pre-money</h2></div>" +
    '<div class="legend"><span><i style="border-color:#0b9c87"></i>At or above proposed pre-money</span><span><i style="border-color:#cb8938"></i>Below proposed pre-money</span><span><i style="border-color:#c0392b;border-top-style:dashed"></i>Proposed pre-money</span><span><i style="border-color:#14223d"></i>Median</span></div>' +
    '<div class="mcplot" style="position:relative;height:300px"><canvas id="mcChart" role="img" aria-label="Histogram of simulated pre-money values"></canvas></div>' +
    '<small style="display:block;margin-top:8px">Horizontal axis: pre-money value (JPY m). Each bar shows the share of trials in that range. Values beyond the 0.5th and 99.5th percentiles are grouped into the end bars.</small></article>' +
    '<article><h2>Percentiles</h2><div class="scroll"><table><tr><th>Percentile</th><th>Pre-money (JPY m)</th></tr>' +
    row("P5", r.p5) +
    row("P25", r.p25) +
    row("P50 (median)", r.p50) +
    row("P75", r.p75) +
    row("P95", r.p95) +
    '<tr class="sel"><td>Proposed pre-money</td><td>' + f(a.pre) + "</td></tr></table></div>" +
    "<p style=\"margin-top:12px\">The proposed pre-money sits at <b>percentile " + f(Math.round(rank * 10) / 10) + "</b> of the simulated distribution: " + mcPct(r.pAbove) + "% of trials give a value at or above it.</p>" +
    '<p style="margin-top:8px"><b>Compare with the scenario method:</b> probability-weighted pre-money ' + fmt(s.weighted) + " vs. simulated median " + fmt(r.p50) + " and mean " + fmt(r.mean) + ".</p></article>" +
    "<details><summary>Assumptions and limitations</summary>" +
    "<p>Bear and Bull are treated as the minimum and maximum of each driver, with a triangular distribution that peaks at the Base case.</p>" +
    "<p>The scenario probabilities are not used here.</p>" +
    "<p>Revenue and multiple are drawn independently. In practice they tend to move together, which would widen the range.</p>" +
    "<p>The target MOIC and the round size are fixed" + (r.dilutionFixed ? ", and so is dilution." : ". Dilution varies within the low and high cases you set.") + "</p>" +
    "<p>The simulation runs " + f(r.trials) + " trials with the fixed seed " + r.seed + ", so results are reproducible.</p>" +
    "<p>It shows the spread implied by your own assumptions. It is not a forecast.</p></details>"
  );
}
function drawSimulation() {
  const cv = typeof document !== "undefined" && document.getElementById("mcChart");
  if (!cv || typeof Chart === "undefined") return;
  const r = mcResult();
  if (!r) return;
  const { edges, counts } = r.hist,
    n = counts.length,
    w = edges[1] - edges[0],
    mids = counts.map((_, i) => edges[i] + w / 2),
    green = "#0b9c87",
    orange = "#cb8938",
    colors = mids.map((m) => (m >= a.pre ? green + "cc" : orange + "cc")),
    // Fractional category index for a value (bin i is centred on index i).
    pos = (x) => Math.min(n - 0.5, Math.max(-0.5, (x - edges[0]) / w - 0.5)),
    marks = [
      { x: r.p50, color: "#14223d", dash: [], text: "Median " + f(r.p50), row: 0 },
      { x: a.pre, color: "#c0392b", dash: [6, 4], text: "Proposed " + f(a.pre), row: 1 },
    ];
  const plugin = {
    id: "mcMarks",
    afterDatasetsDraw(c) {
      const { ctx, chartArea: ca, scales } = c,
        sx = scales.x;
      ctx.save();
      ctx.font = "600 11px Arial, sans-serif";
      ctx.textBaseline = "bottom";
      // Draw the label of the rightmost line to the left of it and the other to the right when they collide.
      const px = marks.map((m) => sx.getPixelForValue(pos(m.x)));
      marks.forEach((m, i) => {
        const x = px[i];
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 2;
        ctx.setLineDash(m.dash);
        ctx.beginPath();
        ctx.moveTo(x, ca.top - 4 - m.row * 15);
        ctx.lineTo(x, ca.bottom);
        ctx.stroke();
        ctx.setLineDash([]);
        const tw = ctx.measureText(m.text).width,
          other = px[1 - i],
          right = x <= other ? false : true,
          cx = Math.min(c.width - tw - 2, Math.max(2, right ? x + 4 : x - tw - 4));
        ctx.fillStyle = m.color;
        ctx.fillText(m.text, cx, ca.top - 6 - m.row * 15);
      });
      ctx.restore();
    },
  };
  chart = new Chart(cv, {
    type: "bar",
    data: {
      labels: mids,
      datasets: [
        {
          data: counts.map((c) => c / r.trials),
          backgroundColor: colors,
          borderWidth: 0,
          categoryPercentage: 1,
          barPercentage: 0.96,
        },
      ],
    },
    options: {
      animation: false,
      maintainAspectRatio: false,
      layout: { padding: { top: 38 } },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (it) => {
              const i = it[0].dataIndex;
              return f(edges[i]) + " to " + f(edges[i + 1]) + " JPY m";
            },
            label: (it) => mcPct(it.raw) + "% of trials (" + f(counts[it.dataIndex]) + ")",
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            autoSkip: true,
            maxTicksLimit: 8,
            maxRotation: 0,
            callback(val) {
              return f(Math.round(mids[val]));
            },
          },
        },
        y: {
          beginAtZero: true,
          grid: { color: "#ebeff5" },
          border: { display: false },
          ticks: { callback: (x) => f(Math.round(x * 1000) / 10) + "%" },
        },
      },
    },
    plugins: [plugin],
  });
}
