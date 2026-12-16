const initialVal = {
  ...gateDemo,...scDemo,...evDemo,wt0:17,wt1:17,wt2:17,wt3:17,wt4:16,wt5:16,
  debt: 20,
  wacc: 16,
  g: 2,
  r: 12,
  lt: 18,
  ret: 85,
  life: 7,
  cac: 2,
  net: 1.9,
  sales: 1800,
  netDebt: 0,
  c1: 4,
  c2: 6,
  c3: 8,
  fc1: -145,
  fc2: -60,
  fc3: 40,
  fc4: 140,
  fc5: 220,
  cost1: 95,
  cost2: 130,
  cost3: 90,
  cost4: 20,
  cost5: 0,
  pay1: 0,
  pay2: 50,
  pay3: 180,
  pay4: 600,
  pay5: 3500,
  p1: 90,
  p2: 85,
  p3: 80,
  p4: 75,
  p5: 85,
  new1: 10,
  new2: 35,
  new3: 65,
  new4: 90,
  new5: 110,
  fixed1: 130,
  fixed2: 150,
  fixed3: 170,
  fixed4: 200,
  fixed5: 230,
  basis: "Fictional deal and illustrative peers A, B and C.",
};
let valuation = { ...initialVal },
  focusMethod = 0;
const methods = ["Standard DCF", "rNPV-DCF", "LTV-adjusted DCF", "VC method (comps)", "Stage-gated DCF", "Scenario-weighted VC"],
  yrs = [1, 2, 3, 4, 5],
  palette = ["#3168d9", "#109b8b", "#8363c8", "#cb8938","#b65078","#6b8a1f"];
const vGroups = [
  [
    "Shared inputs and standard DCF",
    {
      debt: "Current interest-bearing debt",
      wacc: "WACC (%)",
      g: "Perpetual growth (%)",
      r: "rNPV discount rate (%)",
    },
  ],
  [
    "LTV-adjusted DCF",
    {
      lt: "Discount rate (%)",
      ret: "Annual retention (%)",
      life: "Max. customer life (years)",
      cac: "Acquisition cost per customer",
      net: "Annual net contribution per customer",
    },
  ],
  [
    "VC method: peer EV/revenue multiples",
    {
      sales: "Exit-year revenue",
      netDebt: "Net debt at exit",
      c1: "Peer A (×)",
      c2: "Peer B (×)",
      c3: "Peer C (×)",
    },
  ],
];
const series = {
  fc: "DCF: FCFF",
  cost: "rNPV: development costs",
  pay: "rNPV: proceeds on success",
  p: "Conditional success rate (%)",
  new: "LTV: new customers",
  fixed: "LTV: fixed costs",
};
function checkVal(v) {
  checkGates(v);
  checkScenarios(v);
  checkEvidence(v);
  if(gatesUnset(v)&&v.wt4>0)throw Error("Set the Stage-gated DCF weight to 0% before clearing all stage inputs.");
  if(scUnset(v)&&v.wt5>0)throw Error("Set the Scenario-weighted VC weight to 0% before clearing the scenario probabilities.");
  const ws=methods.map((_,i)=>v['wt'+i]),sum=ws.reduce((a,b)=>a+b,0);
  if(ws.some(w=>!Number.isFinite(w)||w<0||w>100)||(sum!==0&&Math.abs(sum-100)>1e-7))throw Error("Weights must total 100% or be unset.");
  for (const k of Object.keys(initialVal)) {
    if (k === "basis") {
      if (typeof v[k] !== "string" || v[k].length > 1000)
        throw Error("Enter up to 1,000 characters in the valuation notes.");
      continue;
    }
    if (scTextKeys.includes(k)) continue;
    let n = v[k];
    if (
      !Number.isFinite(n) ||
      Math.abs(n) > 1e9 ||
      (n < 0 && !k.startsWith("fc") && !["g", "netDebt", "net"].includes(k))
    )
      throw Error(
        "Only FCFF, net debt, net contribution and growth may be negative. Enter numbers between −1 billion and 1 billion.",
      );
  }
  if (
    v.g <= -100 ||
    v.wacc <= v.g ||
    v.ret > 100 ||
    yrs.some((i) => v["p" + i] > 100) ||
    !Number.isInteger(v.life) ||
    v.life < 1 ||
    v.life > 50
  )
    throw Error(
      "Perpetual growth must exceed −100% and be below WACC. Success and retention rates must be 0% to 100%. Enter a customer life of 1 to 50 whole years.",
    );
}
function editVal(showGates=false, anchor="") {
  const el = $("valuationDialog"),
    input = (k) =>
      '<input type="number" aria-label="' +
      k +
      '" step="any" required name="' +
      k +
      '" value="' +
      valuation[k] +
      '">';
  el.innerHTML =
    '<form><div class="row"><h2>Valuation inputs (JPY m)</h2><button type="button" onclick="this.closest(\'dialog\').close()">Close</button></div><p class="muted">Use “Edit assumptions” to change cash, existing customers, round size, target multiple or dilution. Annual models use year-end cash flows.</p>' +
    '<div id="gateForm">'+gateInputs(valuation)+'</div>'+scenarioInputs(valuation)+evidenceInputs(valuation)+
    vGroups
      .map(
        ([t, fields]) =>
          "<h3>" +
          t +
          '</h3><div class="fields">' +
          Object.entries(fields)
            .map(([k, l]) => "<label>" + l + input(k) + "</label>")
            .join("") +
          "</div>",
      )
      .join("") +
    '<h3>Annual assumptions</h3><div class="scroll"><table><tr><th>Input</th>' +
    yrs.map((i) => "<th>Year " + i + "</th>").join("") +
    "</tr>" +
    Object.entries(series)
      .map(
        ([k, l]) =>
          "<tr><td>" +
          l +
          "</td>" +
          yrs.map((i) => "<td>" + input(k + i) + "</td>").join("") +
          "</tr>",
      )
      .join("") +
    '</table></div><p class="muted">FCFF is net of taxes, capital expenditure and changes in working capital. Enter development costs as positive amounts. Include the residual value of any rights in year 5 proceeds on success. Net contribution is annual cash flow before acquisition and fixed costs.</p><label>Peer names, valuation notes and reference date<textarea maxlength="1000" name="basis">' +
    esc(valuation.basis) +
    '</textarea></label><div class="row buttons"><span id="warn" class="red"></span><button class="primary">Recalculate</button></div></form>';
  el.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    let v = {...valuation};
    for (let [k, n] of new FormData(e.target))
      v[k] = k === "basis" || scTextKeys.includes(k) ? n : Number(n);
    try {
      checkVal(v);
      valuation = v;
      active().ready=true;changed();
      el.close();
      render();
    } catch (err) {
      $("warn").textContent = err.message;
    }
  };
  el.showModal();
  el.scrollTop = 0;
  if(showGates===true)$("gateForm").scrollIntoView({block:"nearest"});
  else if(anchor&&$(anchor))$(anchor).scrollIntoView({block:"nearest"});
}
function valueAt(j, x, y, v = valuation, b = a) {
  if(j===4)return gateValue(v,b,x,y);
  if(j===5)return scenarioValue(v,b,x,y);
  const bridge = b.cash - v.debt;
  if (j === 0) {
    if (x <= y || y <= -100) return null;
    return (
      bridge +
      yrs.reduce((s, i) => s + v["fc" + i] / (1 + x / 100) ** i, 0) +
      (v.fc5 * (1 + y / 100)) / ((x - y) / 100) / (1 + x / 100) ** 5
    );
  }
  if (j === 1) {
    let prob = 1,
      total = bridge;
    for (let i of yrs) {
      let cost = prob * v["cost" + i];
      prob *= Math.max(0, Math.min(100, v["p" + i] + y)) / 100;
      total += (prob * v["pay" + i] - cost) / (1 + x / 100) ** i;
    }
    return total;
  }
  if (j === 2) {
    let total = bridge;
    for (let i of yrs)
      total -= (v["fixed" + i] + v["new" + i] * y) / (1 + v.lt / 100) ** i;
    for (let i = 0; i <= 5; i++)
      for (let t = 0; t < v.life; t++)
        total +=
          ((i ? v["new" + i] : b.clients) * v.net * (x / 100) ** t) /
          (1 + v.lt / 100) ** (Math.max(i, 1) + t);
    return total;
  }
  return (
    (Math.max(0, v.sales * x - v.netDebt) * (1 - b.dilution / 100)) / y -
    b.raise
  );
}
function gridFor(j) {
  let v = valuation,
    spread = (c, d, max = Infinity) =>
      [-2, -1, 0, 1, 2].map((i) => Math.min(max, Math.max(0, c + i * d))),
    rate = (c) => spread(c, 1),
    factor = (c) => [0.6, 0.8, 1, 1.2, 1.4].map((i) => c * i);
  let [lo, mid, hi] = [v.c1, v.c2, v.c3].sort((a, b) => a - b);
  let [xl, yl, xs, ys] = [
    [
      "WACC (%)",
      "Perpetual growth (%)",
      rate(v.wacc),
      [-1, -0.5, 0, 0.5, 1].map((i) => v.g + i),
    ],
    ["Discount rate (%)", "Change in annual success rates (pp)", rate(v.r), [-10, -5, 0, 5, 10]],
    [
      "Annual retention (%)",
      "Acquisition cost per customer (JPY m)",
      spread(v.ret, 5, 100),
      factor(v.cac),
    ],
    [
      "EV/revenue (×)",
      "Target MOIC (×)",
      [lo, (lo + mid) / 2, mid, (mid + hi) / 2, hi],
      factor(a.target),
    ],
    ["Discount rate (%)","Change in conditional pass rates (pp)",rate(v.sgRate),[-10,-5,0,5,10]],
    ["Target MOIC (×)","Change in Bull probability (pp), offset pro rata against Bear and Base",factor(a.target),[-10,-5,0,5,10]],
  ][j];
  const data = ys.map((y) => xs.map((x) => valueAt(j, x, y))),
    vals = data.flat().filter((n) => n !== null);
  return {
    xl,
    yl,
    xs,
    ys,
    data,
    min: Math.min(...vals),
    max: Math.max(...vals),
    base: data[2][2],
  };
}
function valuationPage(pageNum) {
  const gs = methods.map((_, i) => gridFor(i)),
    v = valuation;
  const top =
    '<div class="row"><div><h2>Pre-money equity value (JPY m)</h2><small>Proposed pre-money valuation: ' +
    fmt(a.pre) +
    ' · Annual model independent of operating scenarios</small></div><button class="primary" onclick="editVal()">Edit valuation inputs</button></div>';
  const notes =
    '<p class="muted" style="white-space:pre-wrap;margin-top:12px">' +
    esc(v.basis) +
    "</p>";
  const desc = [
    "Discount five years of FCFF and the terminal value to the present. Terminal value = year 5 FCFF × (1 + perpetual growth) ÷ (WACC − perpetual growth). The grid excludes growth rates at or above WACC. Check the terminal value if year 5 cash flow has not stabilized.",
    "Development costs are weighted by the probability of reaching each year, and receipts by the cumulative probability of success through that year. Cash flows stop after failure. Year 5 receipts include residual value, with no separate terminal value. The same percentage-point change applies each year, with success rates limited to 0% to 100%.",
    "The model weights net contributions from existing customers and five years of new customers by retention, then deducts acquisition costs and five years of fixed costs. Cash flows start at acquisition. For existing customers, the maximum lifetime starts in year 1. After year 5, net contribution includes servicing costs and no new customers are added.",
    "Exit equity value equals the median EV/revenue multiple of three peers times exit-year revenue, less exit net debt, with a floor of zero. Multiply by the fraction of ownership retained after dilution, divide by target MOIC and subtract the round size. This calculation is independent of the exit value in Investment returns.",
  ];
  desc.push("At each stage, compare the cost of continuing with discounted outcomes conditional on passing or failing. Stop if continuation destroys value. The sensitivity grid shifts all conditional pass rates by the same number of percentage points, capped at 0% and 100%.");
  desc.push("Three exit cases (Bear, Base, Bull), each with its own exit-year revenue and EV/revenue multiple, are weighted by the probabilities you set. Post-money = Σ probability × max(0, revenue × multiple − exit net debt) × (1 − dilution) ÷ target MOIC; pre-money subtracts the round size once. The grid varies target MOIC and shifts Bull probability, rescaling Bear and Base pro rata. The Simulation tab runs the same inputs as ranges.");
  const bottom =
    "<details><summary>Formulas, adjustments and scope</summary><p>The DCF models add pre-round cash of " +
    fmt(a.cash) +
    " to enterprise value and subtract interest-bearing debt of " +
    fmt(v.debt) +
    ". Negative values indicate potential funding needs. The weighted estimate sums each base valuation times its assigned weight. Weights express judgment about model relevance, not independent probabilities of success. Do not count the same risk twice.</p>" +
    desc.map((d, i) => "<p><b>" + methods[i] + "</b>: " + d + "</p>").join("") +
    "</details>";
  if (pageNum === 6) return typeof simulationPage === "function" ? simulationPage() : "";
  if (pageNum === 5) {
    let g = gs[focusMethod];
    return (
      "<article>" +
      top +
      '</article><article class="heat"><div class="row"><h2>Two-way sensitivity analysis</h2><select aria-label="Valuation method" onchange="focusMethod=Number(this.value);render()">' +
      methods
        .map(
          (t, i) =>
            '<option value="' +
            i +
            '" ' +
            (focusMethod === i ? "selected" : "") +
            ">" +
            t +
            "</option>",
        )
        .join("") +
      '</select></div><p style="margin:14px 0">Rows: ' +
      g.yl +
      " · Columns: " +
      g.xl +
      '</p><div class="scroll"><table><tr><th>Inputs</th>' +
      g.xs.map((n) => "<th>" + f(n) + "</th>").join("") +
      "</tr>" +
      g.data
        .map(
          (r, i) =>
            "<tr><th>" +
            f(g.ys[i]) +
            "</th>" +
            r
              .map(
                (n, k) =>
                  '<td class="' +
                  (i === 2 && k === 2 ? "active" : "") +
                  '" style="background:' +
                  (n == null ? "#eee" : n < a.pre ? "#fff0df" : "#dcf6ee") +
                  '">' +
                  (n == null ? "N/A" : f(n)) +
                  "</td>",
              )
              .join("") +
            "</tr>",
        )
        .join("") +
      '</table></div><p class="muted">Blue outline: base case · Green: at or above proposed valuation · Orange: below proposed valuation</p><p style="margin-top:20px">' +
      desc[focusMethod] +
      "</p>" +
      notes +
      "</article>" +
      (focusMethod===4?gateBreakdown(v,a):"")+(focusMethod===5?scenarioBreakdown(v,a):"")+bottom
    );
  }
  const off = (i) => (i === 4 && gatesUnset(v)) || (i === 5 && scUnset(v)),
    liveGs = gs.filter((_, i) => !off(i)),
    low = Math.min(a.pre, ...liveGs.map((g) => g.min)),
    high = Math.max(a.pre, ...liveGs.map((g) => g.max)),
    pad = (high - low || 1) * 0.06,
    start = low - pad,
    width = high - low + 2 * pad,
    pos = (n) => (100 * (n - start)) / width;
  return (
    "<article>" +
    top +
    notes +
    '</article>'+weightPanel(gs)+'<article><div class="row"><h2>Valuation ranges (football field)</h2><small>Solid: base case · <span class="red">Dashed: proposed valuation</span></small></div><div class="scroll"><div class="fb"><span></span><div class="axis">' +
    [0, 1, 2, 3, 4]
      .map((i) => "<span>" + f(Math.round(start + (i * width) / 4)) + "</span>")
      .join("") +
    '</div><small style="text-align:right">Base</small></div>' +
    gs
      .map(
        (g, i) =>
          off(i)
            ? '<div class="fb"><button class="plain" style="text-align:left;color:' + palette[i] + '" onclick="focusMethod=' + i + ';page=5;render()">' + methods[i] + ' ↗</button><div class="track"><small>Not set. Enter inputs to include this method.</small></div><strong>—</strong></div>'
            : '<div class="fb"><button class="plain" style="text-align:left;color:' +
          palette[i] +
          '" onclick="focusMethod=' +
          i +
          ';page=5;render()">' +
          methods[i] +
          ' ↗</button><div class="track" title="' +
          f(g.min) +
          " to " +
          f(g.max) +
          '"><div class="band" style="background:' +
          palette[i] +
          ";left:" +
          pos(g.min) +
          "%;width:" +
          Math.max(0.2, pos(g.max) - pos(g.min)) +
          '%"></div><i class="mid" style="left:' +
          pos(g.base) +
          '%"></i><i class="ask" style="left:' +
          pos(a.pre) +
          '%"></i></div><strong>' +
          f(g.base) +
          "</strong></div>",
      )
      .join("") +
    "</div><small>Each bar spans the lowest and highest valid values in the sensitivity grid, not a confidence interval. Select a method to view its grid.</small></article>" +
    table(
      "Valuation comparison (JPY m)",
      ["Method", "Low", "Base", "High", "Base − proposed"],
      gs.map((g, i) => off(i) ? [methods[i], "Not set", "Not set", "Not set", "—"] : [
        methods[i],
        f(g.min),
        f(g.base),
        f(g.max),
        f(g.base - a.pre),
      ]),
    ) +
    gateBreakdown(v,a)+scenarioBreakdown(v,a)+evidencePanel(v)+(typeof referencePanel==="function"?referencePanel():"")+
    "<article><h2>Investment considerations</h2><p>Methods with a base case above the proposed valuation: " +
    (methods.filter((_, i) => !off(i) && gs[i].base > a.pre).join(", ") || "none") +
    ". Which assumptions does the evidence support: recurring revenue, one-time payments on success or peer revenue multiples?</p></article>" +
    bottom
  );
}
