// Reference ranges and checks panel (Valuation tab). Plain JS, global scope.
// Figures are the ones supplied by the user; do not add other sources or numbers.
const refPhases = [
  ["Phase I → Phase II", "52.0%", "4,414"],
  ["Phase II → Phase III", "28.9%", "4,933"],
  ["Phase III → NDA/BLA", "57.8%", "1,928"],
  ["NDA/BLA → approval", "90.6%", "1,453"],
  ["Likelihood of approval (LOA) from Phase I", "7.9%", "12,728"],
  ["Likelihood of approval (LOA) from Phase II", "15.1%", "8,314"],
  ["Likelihood of approval (LOA) from Phase III", "52.4%", "3,381"],
];
const refRanges = [
  { name: "Seed", lo: 35, hi: 45, mid: 40, note: "Midpoint 40%" },
  { name: "Pre-seed", lo: 45, hi: 60, mid: 52.5, note: "Midpoint 52.5% (individual cases 45–55% and 50–60%)" },
];
// Target multiple -> annual return (%). Null when the inputs make no sense.
function refIrr(m, y) {
  m = Number(m); y = Number(y);
  if (!Number.isFinite(m) || !Number.isFinite(y) || m <= 0 || y <= 0) return null;
  const r = (m ** (1 / y) - 1) * 100;
  return Number.isFinite(r) ? r : null;
}
// Annual return (%) -> multiple of invested money.
function refMoic(r, y) {
  r = Number(r); y = Number(y);
  if (!Number.isFinite(r) || !Number.isFinite(y) || r <= -100 || y <= 0) return null;
  const m = (1 + r / 100) ** y;
  return Number.isFinite(m) ? m : null;
}
const ref1 = (n) => n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const refPct = (n) => (n == null ? "n/a" : ref1(n) + "%");
const refX = (n) => (n == null ? "n/a" : ref1(n) + "×");
// Fills the three Stage-gated DCF conditional success inputs and nothing else.
function refApply(p1, p2, p3) {
  valuation.sgProb1 = p1;
  valuation.sgProb2 = p2;
  valuation.sgProb3 = p3;
  active().ready = true;
  changed();
  render();
  const d = document.getElementById("refDetails");
  if (d) d.open = true;
}
// Mini converter: updates result text only; no render, no saved data touched.
function refConv() {
  const g = (id) => document.getElementById(id);
  if (!g("refM")) return;
  const r = refIrr(g("refM").value, g("refY1").value),
    m = refMoic(g("refR").value, g("refY2").value);
  g("refOut1").textContent = r == null ? "Enter a multiple above 0 and years above 0." : "≈ " + refPct(r) + " a year";
  g("refOut2").textContent = m == null ? "Enter a return above −100% and years above 0." : "≈ " + refX(m) + " the invested money";
}
function refStageRange(stage) {
  const s = String(stage == null ? "" : stage).toLowerCase();
  if (/pre[-\s]?seed/.test(s)) return refRanges[1];
  if (s.includes("seed")) return refRanges[0];
  return null;
}
function refReturnCheck() {
  const T = Number(a.target), Y = Number(a.years), irr = refIrr(T, Y),
    rg = refStageRange(a.stage),
    yok = Number.isFinite(Y) && Y > 0;
  let out = '<h3 style="margin:18px 0 6px;font-size:15px">Return check for this deal</h3>';
  if (irr == null) {
    return out + '<p class="alert">Target MOIC and holding period must both be above 0 to compute an annual return. Current values: ' + esc(String(a.target)) + "× over " + esc(String(a.years)) + " years.</p>";
  }
  out += "<p>Target MOIC <b>" + f(T) + "×</b> over <b>" + f(Y) + " years</b> is an implied annual return (IRR) of <b>" + refPct(irr) + "</b>.</p>";
  out += '<div class="scroll"><table><thead><tr><th>Working range</th><th>Low</th><th>Midpoint</th><th>High</th></tr></thead><tbody>' +
    refRanges.map((r) => "<tr><td>" + r.name + "</td>" + [r.lo, r.mid, r.hi].map((x) => '<td class="n">' + refPct(x) + " = " + refX(refMoic(x, Y)) + "</td>").join("") + "</tr>").join("") +
    "</tbody></table></div><small>Each cell shows the annual return and the multiple it equals over " + f(Y) + " years.</small>";
  if (!rg) {
    out += '<p class="alert">Stage “' + esc(String(a.stage)) + "” is not matched to the seed or pre-seed range, so no range check is made. Compare the implied IRR with the table above yourself.</p>";
  } else {
    const eps = 1e-9, inside = irr >= rg.lo - eps && irr <= rg.hi + eps,
      where = inside ? "inside" : irr < rg.lo ? "below" : "above";
    out += '<p class="' + (inside ? "soft" : "alert") + '" style="margin-top:12px">Stage “' + esc(String(a.stage)) + "” matches the <b>" + rg.name.toLowerCase() + "</b> range (" + rg.lo + "–" + rg.hi + "%). The implied IRR of " + refPct(irr) + " is <b>" + where + "</b> this range" +
      (inside ? "." : irr < rg.lo ? ": the target multiple asks for less per year than the working required return." : ": the target multiple asks for more per year than the working required return.") +
      " The range end-points equal " + refX(refMoic(rg.lo, Y)) + " to " + refX(refMoic(rg.hi, Y)) + " over " + f(Y) + " years.</p>";
  }
  return out;
}
function referencePanel() {
  const ex = [[10, 7], [25, 6]].map(([m, y]) => f(m) + "× over " + y + " years ≈ " + refPct(refIrr(m, y)) + " a year").join(", ");
  const c0 = Number.isFinite(Number(a.target)) && Number(a.target) > 0 ? Number(a.target) : 10,
    y0 = Number.isFinite(Number(a.years)) && Number(a.years) > 0 ? Number(a.years) : 7;
  const h = (t) => '<h3 style="margin:22px 0 6px;font-size:15px">' + t + "</h3>",
    inp = (id, v, label, step) => '<input id="' + id + '" type="number" step="' + step + '" aria-label="' + label + '" value="' + v + '" oninput="refConv()" style="width:84px;display:inline;padding:6px">';
  return (
    '<article id="refPanel"><style>#refPanel table{white-space:normal}#refPanel td,#refPanel th{padding:9px 8px;vertical-align:top}#refPanel td.l,#refPanel th.l{text-align:left}#refPanel td.n{white-space:nowrap}</style><details id="refDetails" style="border:0;padding:0;margin:0;box-shadow:none;border-radius:0"><summary>Reference ranges and checks</summary>' +
    h("Clinical development success rates (drugs)") +
    '<p class="muted">Source: <a href="https://go.bio.org/rs/490-EHZ-999/images/ClinicalDevelopmentSuccessRates2011_2020.pdf" target="_blank" rel="noopener">BIO / Informa Pharma Intelligence / QLS Advisors, Clinical Development Success Rates 2011–2020</a>.</p>' +
    '<div class="scroll"><table><thead><tr><th>Transition</th><th>Success rate</th><th>n</th></tr></thead><tbody>' +
    refPhases.map((r) => "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td><td>" + r[2] + "</td></tr>").join("") +
    "</tbody></table></div>" +
    '<div class="row" style="justify-content:flex-start;margin-top:14px"><button onclick="refApply(52,28.9,52.4)">Start at Phase I: 52.0 / 28.9 / 52.4</button><button onclick="refApply(28.9,57.8,90.6)">Start at Phase II: 28.9 / 57.8 / 90.6</button></div>' +
    '<small style="display:block;margin-top:8px">The buttons fill the three Stage-gated DCF conditional success inputs (stages 1 to 3) and change nothing else. When starting at Phase I, stage 3 is Phase III plus filing: 57.8% × 90.6% = 52.4%.</small>' +
    '<p class="alert">These are industry averages across all drug indications. Indication, modality and sponsor type shift them. They are not a substitute for asset-specific evidence, and they do not apply to platform or tools companies.</p>' +
    h("Platform and tools companies") +
    '<div class="scroll"><table><thead><tr><th>Company type</th><th class="l">Working PoS</th><th class="l">Status</th></tr></thead><tbody><tr><td>Platform / tools</td><td class="l n">25–40%</td><td class="l"><b>Own assumption (★), source not verified:</b> the repository cites BIO/Informa 2024 and Vision Life Sciences 2026, but BIO/Informa figures describe drug development, not platforms.</td></tr></tbody></table></div>' +
    '<small style="display:block;margin-top:8px">A PoS of 25–40% is the working assumption from your own PRSD repository.</small>' +
    h("Required return by stage") +
    '<p class="muted">Own working ranges (★), not independently verified. Taken from the PRSD repository.</p>' +
    '<div class="scroll"><table><thead><tr><th>Item</th><th class="l">Range</th><th>Midpoint</th></tr></thead><tbody>' +
    "<tr><td>Seed</td><td class=\"l\">35–45%</td><td>40%</td></tr>" +
    "<tr><td>Pre-seed</td><td class=\"l\">45–60% (individual cases 45–55% and 50–60%)</td><td>52.5%</td></tr>" +
    "<tr><td>FX premium (JPY-based investor holding USD-denominated assets)</td><td class=\"l\">+1.0–2.0 percentage points</td><td>1.5</td></tr></tbody></table></div>" +
    refReturnCheck() +
    h("Converter: multiple versus annual return") +
    '<p>A target MOIC is a multiple of the money invested, received at exit. An IRR is the same return expressed per year. The same multiple means very different annual returns depending on the holding period: ' + ex + ".</p>" +
    '<div class="row" style="justify-content:flex-start;gap:8px;margin-top:12px"><span>MOIC</span>' + inp("refM", c0, "Multiple of invested money (×)", "any") + "<span>× over</span>" + inp("refY1", y0, "Holding period in years", "any") + '<span>years</span><b id="refOut1" aria-live="polite">≈ ' + refPct(refIrr(c0, y0)) + " a year</b></div>" +
    '<div class="row" style="justify-content:flex-start;gap:8px;margin-top:10px"><span>IRR</span>' + inp("refR", 40, "Annual return (%)", "any") + "<span>% over</span>" + inp("refY2", y0, "Holding period in years", "any") + '<span>years</span><b id="refOut2" aria-live="polite">≈ ' + refX(refMoic(40, y0)) + " the invested money</b></div>" +
    '<small style="display:block;margin-top:8px">The converter only calculates. It does not change this deal or any saved data.</small>' +
    "</details></article>"
  );
}
