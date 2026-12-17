const $ = (id) => document.getElementById(id),
  f = (n) =>
    n == null
      ? "N/A"
      : (Math.round((n + Math.sign(n) * 1e-9) * 100) / 100).toLocaleString(
          "en-US",
          { maximumFractionDigits: 2 },
        ),
  fmt = (n) => f(n) + " JPY m";
let a = {
  name: "Aster Medical",
  stage: "Seed",
  sector: "Medical devices / Hospital monitoring",
  event: "Production launch",
  source: "Fictional deal. All figures are assumptions.",
  cash: 80,
  raise: 180,
  burn: 14,
  capex: 40,
  gate: 15,
  delay: 6,
  market: 1200,
  price: 3,
  clients: 8,
  adds: 5,
  margin: 70,
  pre: 720,
  check: 45,
  dilution: 35,
  exit: 6000,
  years: 7,
  target: 10,
};
let page = 0,
  chart;
const names = ["Downside", "Base", "Upside"],
  colors = ["#dd8143", "#285bd8", "#0b9c87"],
  tabs = ["Overview", "Business DD", "Financial DD", "Returns", "Valuation", "Sensitivity", "Simulation"];
const labels = {
  name: "Deal name",
  stage: "Stage",
  sector: "Sector and customers",
  event: "Next milestone",
  source: "Sources and as-of date (actuals vs. assumptions)",
  cash: "Pre-round cash",
  raise: "Round size",
  burn: "Monthly fixed costs",
  capex: "One-time milestone cost",
  gate: "Months to milestone",
  delay: "Timing shift (± months)",
  market: "Potential customers",
  price: "Annual price per customer",
  clients: "Paying customers",
  adds: "Net adds/month after milestone",
  margin: "Gross margin (%)",
  pre: "Pre-money valuation",
  check: "Our investment in this round",
  dilution: "Total future dilution (%)",
  exit: "Exit equity value",
  years: "Holding period (years)",
  target: "Target MOIC",
};
const esc = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function edit() {
  $("fields").innerHTML = Object.keys(labels)
    .map((k) => {
      let title = { cash: "Funding plan", market: "Customers and revenue", pre: "Deal terms" }[
        k
      ];
      return (
        (title ? "<h3>" + title + "</h3>" : "") +
        "<label " +
        (k === "source" ? 'class="wide"' : "") +
        ">" +
        labels[k] +
        '<input name="' +
        k +
        '" required ' +
        (typeof a[k] === "string"
          ? 'maxlength="160"'
          : 'type="number" min="0" step="any"') +
        ' value="' +
        esc(String(a[k])) +
        '"></label>'
      );
    })
    .join("");
  const R = retDeal();
  if (R.exit !== a.exit || valuation.exitLink === 1) {
    const box = $("fields").querySelector('input[name="exit"]');
    if (box) box.insertAdjacentHTML("afterend", '<small>' + (R.exit !== a.exit ? "Not used: returns take " + fmt(R.exit) + " from Scenario-weighted VC. Switch to manual under Valuation inputs to use this value." : "Used because scenarios are not set. Once you set them, returns switch to the probability-weighted exit value.") + "</small>");
  }
  $("editor").showModal();
}
function validate(b) {
  for (let k in labels) {
    let v = b[k];
    if (
      typeof v !== typeof a[k] ||
      (typeof v === "string"
        ? !v.trim() || v.length > 160
        : !Number.isFinite(v) || v < 0 || v > 1e9)
    )
      throw Error("Check the value for " + labels[k] + ".");
  }
  if (
    b.clients > b.market ||
    b.check > b.raise ||
    !b.check ||
    !b.market ||
    !b.target
  )
    throw Error(
      "Paying customers cannot exceed potential customers. Our investment cannot exceed the round size. Potential customers, our investment and target MOIC must all be positive.",
    );
  if (
    b.margin > 100 ||
    b.dilution >= 100 ||
    b.years < 1 ||
    b.years > 100 ||
    b.gate < 1 ||
    b.gate + b.delay > 120 ||
    ["clients", "market", "gate", "delay"].some((k) => !Number.isInteger(b[k]))
  )
    throw Error(
      "Gross margin cannot exceed 100%. Dilution must be below 100%. Use a holding period of 1 to 100 years and whole numbers for customer counts and months. The milestone must fall in month 1 or later and no later than month 120 including delays.",
    );
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  try {
    let b = {};
    for (let [k, v] of new FormData(e.target))
      b[k] = typeof a[k] === "string" ? v.trim() : Number(v);
    validate(b);
    if (creating) startCase();
    a = b;
    changed();
    $("editor").close();
    render();
  } catch (err) {
    alert(err.message);
  }
};
function table(title, heads, rows, selected = -1) {
  return (
    "<article><h2>" +
    title +
    '</h2><div class="scroll"><table><thead><tr>' +
    heads.map((h) => "<th>" + h + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r, i) =>
          '<tr class="' +
          (i === selected ? "sel" : "") +
          '">' +
          r.map((v) => "<td>" + v + "</td>").join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div></article>"
  );
}
function metric(label, v, u, sub, c = "") {
  return (
    '<article><div class="muted">' +
    label +
    '</div><div class="num ' +
    c +
    '">' +
    v +
    "<span>" +
    u +
    "</span></div><small>" +
    sub +
    "</small></article>"
  );
}
function render() {
  if (chart) chart.destroy();
  chart=null;
  if (workflow()) return;
  const idx = Number($("scenario").value) + 1,
    R = retDeal(),
    all = [-1, 0, 1].map((s) => calc(R, s)),
    m = all[idx],
    gate = esc(a.event),
    loss = (x) => Math.max(0, -Math.min(...x.balances)),
    run = (x) => (x.runway ? "Month " + x.runway : "None in 36 months"),
    need = loss(m);
  $("company").textContent = a.name;
  $("stage").textContent = a.stage;
  $("meta").textContent = a.sector + " / " + a.source;
  $("tabs").innerHTML = tabs
    .map(
      (t, i) =>
        '<button class="' +
        (page === i ? "on" : "") +
        '" onclick="page=' +
        i +
        ';render()">' +
        t +
        "</button>",
    )
    .join("");
  $("scenario").hidden = page >= 4;
  if (page >= 4) {
    $("view").innerHTML = valuationPage(page);
    if (page === 6 && typeof drawSimulation === "function") drawSimulation();
    return;
  }
  const be =
    m.breakeven == null || m.breakeven > a.market
      ? "Out of reach"
      : f(m.breakeven) + " customers";
  const issues = [
    [
      "Will cash last until the next milestone?",
      m.need
        ? "The funding gap by the milestone is " +
          fmt(m.need) +
          ". Can we stagger payments or raise more capital?"
        : "Minimum cash through month " + m.gate +
          ": " +
          fmt(m.low) +
          ". Downside shortfall: " +
          fmt(all[0].need) +
          ". Which payments can we defer?",
    ],
    [
      "Does the pipeline support growth?",
      "Monthly break-even: " +
        be +
        ". Paying customers today: " +
        f(a.clients) +
        ". How many qualified deals support " +
        f(a.adds * (0.5 + 0.5 * idx)) +
        " net new customers per month?",
    ],
    [
      "Can the exit deliver our target return?",
      f(a.target) +
        "× MOIC requires an exit equity value of " +
        fmt(m.required) +
        ", versus our estimate of " +
        fmt(R.exit) +
        " (" + esc(R.exitSource) + ")" +
        ". Which buyers could pay the required price?",
    ],
  ];
  const panel = (arr) =>
    "<article><h2>Investment committee questions</h2>" +
    arr
      .map(
        ([t, d], i) =>
          '<div class="issue"><b><span class="index">0' +
          (i + 1) +
          "</span>" +
          t +
          "</b><p>" +
          d +
          "</p></div>",
      )
      .join("") +
    "</article>";
  const plot = (title) =>
    '<article><div class="row"><h2>' +
    title +
    '</h2><small>JPY m</small></div><div class="legend">' +
    [1, 2, 0]
      .map(
        (i) =>
          '<span><i style="border-color:' +
          colors[i] +
          '"></i>' +
          names[i] +
          "</span>",
      )
      .join("") +
    "<span>┊ " +
    gate +
    " (month " +
    m.gate +
    ')</span></div><div class="plot"><canvas id="graph"></canvas></div></article>';
  let html =
    '<div class="metrics">' +
    metric(
      "Post-round cash",
      f(m.balances[0]),
      "JPY m",
      "Round size: " + fmt(a.raise),
    ) +
    metric(
      "First cash shortfall",
      m.runway ? "Month " + m.runway : "None",
      "",
      "Peak 36-month gap: " + fmt(need),
      need ? "red" : "green",
    ) +
    metric(
      "Minimum cash to milestone",
      f(m.low),
      "JPY m",
      gate + ": month " + m.gate,
      m.low < 0 ? "red" : "green",
    ) +
    metric("Expected MOIC", f(m.moic), "×", "IRR: " + f(m.irr) + "%") +
    "</div>";
  const comp = table(
    "Scenario comparison",
    [
      "Scenario",
      gate,
      "Gap by milestone (JPY m)",
      "First shortfall",
      "Month 36 cash (JPY m)",
    ],
    all.map((x, i) => [
      names[i],
      "Month " + x.gate,
      f(x.need),
      run(x),
      f(x.balances[36]),
    ]),
    idx,
  );
  if (page === 0)
    html +=
      '<div class="grid">' +
      plot("Cash balance") +
      panel(issues) +
      "</div>" +
      comp;
  if (page === 1)
    html =
      '<div class="metrics">' +
      metric(
        "Annual addressable market",
        f(m.sam),
        "JPY m",
        f(a.market) + " customers × " + fmt(a.price),
      ) +
      metric("Monthly break-even", be, "", "Excludes one-time costs") +
      metric(
        "Month 36 revenue",
        f(m.revenues[36]),
        "JPY m",
        "Gross margin: " + a.margin + "%",
      ) +
      metric(
        "Month 36 penetration",
        m.sam ? f((m.revenues[36] * 1200) / m.sam) : "N/A",
        m.sam ? "%" : "",
        "Annualized revenue ÷ market size",
      ) +
      '</div><div class="grid">' +
      plot("Monthly revenue") +
      panel([
        issues[1],
        [
          "Can the technology scale?",
          "Can production units match prototype performance? How many points of gross margin can we lose to lower yields before the plan fails?",
        ],
        [
          "Who approves the purchase?",
          "Who uses the product, who buys it and who pays? What turns a pilot into a paid contract?",
        ],
      ]) +
      "</div>" +
      table(
        "Operating scenarios",
        [
          "Scenario",
          "Net adds/month",
          "Month 12 revenue",
          "Month 24 revenue",
          "Month 36 revenue",
        ],
        all.map((x, i) => [
          names[i],
          f(a.adds * (0.5 + i * 0.5)),
          ...[12, 24, 36].map((t) => fmt(x.revenues[t])),
        ]),
        idx,
      );
  if (page === 2)
    html +=
      '<div class="grid">' +
      plot("Cash balance") +
      panel([
        issues[0],
        [
          "Will cash last beyond the milestone?",
          "The peak shortfall over 36 months is " +
            fmt(need) +
            ". By what month must the next round close?",
        ],
        [
          "Can we absorb late payments?",
          "The model assumes same-month collection. Have we checked the acceptance criteria and payment terms in the contracts?",
        ],
      ]) +
      "</div>" +
      table(
        "Monthly cash flow (JPY m)",
        ["Month", "Revenue", "Gross profit", "Fixed costs", "One-time costs", "Net change", "Closing cash"],
        m.balances
          .slice(1)
          .map((v, i) => [
            i + 1,
            ...[
              m.revenues[i + 1],
              (m.revenues[i + 1] * a.margin) / 100,
              a.burn,
              i + 1 === m.gate ? a.capex : 0,
              v - m.balances[i],
              v,
            ].map(f),
          ]),
        m.gate - 1,
      );
  if (page === 3) {
    const share = a.check / (a.pre + a.raise);
    html =
      '<div class="metrics">' +
      metric(
        "Initial stake",
        f(share * 100),
        "%",
        "Post-money: " + fmt(a.pre + a.raise),
      ) +
      metric("Exit stake", f(m.share), "%", "Dilution: " + a.dilution + "%") +
      metric(
        "Expected MOIC",
        f(m.moic),
        "×",
        a.years + "-year hold · IRR: " + f(m.irr) + "%",
      ) +
      metric(
        "Required exit equity value",
        f(m.required),
        "JPY m",
        "Target: " + a.target + "×",
      ) +
      "</div>";
    html +=
      table(
        "MOIC sensitivity by exit equity value and dilution",
        [
          "Exit equity value (JPY m)",
          ...[0, a.dilution / 2, a.dilution, (100 + a.dilution) / 2]
            .filter((v, i, ar) => ar.indexOf(v) === i)
            .map((v) => "Dilution: " + f(v) + "%"),
        ],
        [0.5, 0.75, 1, 1.25, 1.5, 2].map((k) => [
          f(R.exit * k),
          ...[0, a.dilution / 2, a.dilution, (100 + a.dilution) / 2]
            .filter((v, i, ar) => ar.indexOf(v) === i)
            .map(
              (v) => f((R.exit * k * share * (1 - v / 100)) / a.check) + "×",
            ),
        ]),
        2,
      ) +
      panel([
        issues[2],
        [
          "Dilution from future rounds",
          "The peak 36-month shortfall in this scenario is " +
            fmt(need) +
            ". Does the exit stake account for financing this gap? The model does not adjust dilution automatically.",
        ],
      ]);
  }
  $("view").innerHTML = html;
  if (page === 3) {
    $("view").firstElementChild.insertAdjacentHTML("afterend", exitTables(R) + scenarioReturns(R));
    return;
  }
  chart = new Chart($("graph"), {
    type: "line",
    data: {
      labels: m.balances.map((_, i) => i),
      datasets: all.map((r, i) => ({
        label: names[i],
        data: page === 1 ? r.revenues : r.balances,
        borderColor: colors[i],
        backgroundColor: colors[i] + "0d",
        fill: i === idx ? "origin" : false,
        borderWidth: i === idx ? 3 : 2,
        pointRadius: 0,
        pointHitRadius: 12,
        order: i === idx ? 0 : 1,
      })),
    },
    options: {
      animation: false,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (r) => "Month " + r[0].label,
            label: (r) => r.dataset.label + ": " + fmt(r.raw),
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            autoSkip: false,
            maxRotation: 0,
            callback: (i) => (i % 6 ? "" : i === 0 ? "Now" : "M" + i),
          },
        },
        y: {
          beginAtZero: true,
          grid: { color: (c) => (c.tick.value === 0 ? "#8493ab" : "#ebeff5") },
          border: { display: false },
          ticks: { maxTicksLimit: 7 },
        },
      },
    },
    plugins: [
      {
        id: "gate",
        afterDatasetsDraw(c) {
          if (m.gate > 36) return;
          let ctx = c.ctx,
            x = c.scales.x.getPixelForValue(m.gate);
          ctx.save();
          ctx.strokeStyle = "#8291ad";
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(x, c.chartArea.top);
          ctx.lineTo(x, c.chartArea.bottom);
          ctx.stroke();
          ctx.restore();
        },
      },
    ],
  });
}
