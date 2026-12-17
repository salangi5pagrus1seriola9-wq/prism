// Scenario-weighted VC method: Bear / Base / Bull exit cases with adjustable probabilities.
// Pre-money = sum(p_i x max(0, revenue_i x multiple_i - net debt)) x (1 - dilution) / target MOIC - round size.
const scBlank = {
  scP1: 0, scP2: 0, scP3: 0,
  scRev1: 0, scRev2: 0, scRev3: 0,
  scMult1: 0, scMult2: 0, scMult3: 0,
  scTrig1: "", scTrig2: "", scTrig3: "",
  mcDilLo: 0, mcDilHi: 0,
  exitLink: 1,
};
const scDemo = {
  scP1: 40, scP2: 40, scP3: 20,
  scRev1: 600, scRev2: 1800, scRev3: 3600,
  scMult1: 4, scMult2: 6, scMult3: 8,
  scTrig1: "Pilot hospitals stall and reimbursement is not secured.",
  scTrig2: "Reimbursement secured; steady adoption in the first regions.",
  scTrig3: "Standard-of-care adoption plus an overseas distribution partner.",
  mcDilLo: 25, mcDilHi: 50,
  exitLink: 1,
};
const scNames = ["Bear", "Base", "Bull"];
const scTextKeys = ["scTrig1", "scTrig2", "scTrig3"];
const scLabels = {
  mcDilLo: "Future dilution, low case (%)",
  mcDilHi: "Future dilution, high case (%)",
  exitLink: "Exit equity value for returns (1 = from scenarios, 0 = manual)",
};
for (const i of [1, 2, 3]) {
  const n = scNames[i - 1];
  scLabels["scP" + i] = n + " probability (%)";
  scLabels["scRev" + i] = n + " exit-year revenue (JPY m)";
  scLabels["scMult" + i] = n + " EV/revenue (×)";
  scLabels["scTrig" + i] = n + " case: what has to be true";
}
function scUnset(v) {
  return [1, 2, 3].every((i) => !v["scP" + i]);
}
function checkScenarios(v) {
  for (const key of Object.keys(scLabels)) {
    if (scTextKeys.includes(key)) {
      if (typeof v[key] !== "string" || v[key].length > 300)
        throw Error(scLabels[key] + ": enter up to 300 characters.");
      continue;
    }
    const n = v[key];
    if (key === "exitLink") {
      if (n !== 0 && n !== 1) throw Error("Choose where the exit equity value for returns comes from.");
      continue;
    }
    if (!Number.isFinite(n) || n < 0 || n > 1e9)
      throw Error(scLabels[key] + ": enter a number between 0 and 1 billion.");
    if ((key.startsWith("scP") || key.startsWith("mcDil")) && n > 100)
      throw Error(scLabels[key] + ": enter 0 to 100%.");
  }
  const sum = v.scP1 + v.scP2 + v.scP3;
  if (sum !== 0 && Math.abs(sum - 100) > 1e-7)
    throw Error("Scenario probabilities must total 100% (or all be 0% to leave the scenarios unset).");
  if (sum !== 0) {
    if (v.scRev1 > v.scRev2 || v.scRev2 > v.scRev3 || v.scMult1 > v.scMult2 || v.scMult2 > v.scMult3)
      throw Error("Revenue and EV/revenue must rise from Bear to Base to Bull.");
  }
  if (v.mcDilLo > v.mcDilHi)
    throw Error("Low-case dilution must not exceed high-case dilution.");
}
// Probabilities as fractions. `shift` moves Bull probability by that many points,
// rescaling Bear and Base pro rata so the three still total 100%.
function scProbs(v, shift = 0) {
  const p = [v.scP1, v.scP2, v.scP3].map((n) => n / 100);
  if (p.every((n) => !n)) return [0, 0, 0];
  const bull = Math.min(1, Math.max(0, p[2] + shift / 100)),
    rest = p[0] + p[1];
  if (rest <= 0) return [(1 - bull) / 2, (1 - bull) / 2, bull];
  const k = (1 - bull) / rest;
  return [p[0] * k, p[1] * k, bull];
}
// Exit equity value in scenario i (0 Bear, 1 Base, 2 Bull), floored at zero.
function scExit(v, i) {
  return Math.max(0, v["scRev" + (i + 1)] * v["scMult" + (i + 1)] - v.netDebt);
}
function scenarioValue(v, b, moic = b.target, shift = 0) {
  if (!(moic > 0)) return null;
  const p = scProbs(v, shift),
    post = p.reduce((s, pi, i) => s + pi * scExit(v, i), 0);
  return (post * (1 - b.dilution / 100)) / moic - b.raise;
}
// Pure helper used by the method, the breakdown table and the cross-deal comparison.
function scenarioValues(v, b) {
  const k = (1 - b.dilution / 100) / b.target,
    probs = scProbs(v);
  const pre = [0, 1, 2].map((i) => scExit(v, i) * k - b.raise);
  const weighted = scenarioValue(v, b);
  return { probs, exits: [0, 1, 2].map((i) => scExit(v, i)), pre, weighted, breakEvenBull: scBreakEvenBull(v, b) };
}
// Bull probability that makes the weighted pre-money equal the proposed pre-money,
// holding the Bear:Base ratio fixed. Returns null when unset or not solvable.
function scBreakEvenBull(v, b) {
  if (scUnset(v) || !(b.target > 0)) return null;
  const k = (1 - b.dilution / 100) / b.target;
  if (!(k > 0)) return null;
  const [e0, e1, e2] = [0, 1, 2].map((i) => scExit(v, i)),
    rest = v.scP1 + v.scP2,
    w0 = rest > 0 ? v.scP1 / rest : 0.5,
    ebar = w0 * e0 + (1 - w0) * e1;
  if (Math.abs(e2 - ebar) < 1e-9) return null;
  return ((b.pre + b.raise) / k - ebar) / (e2 - ebar);
}
// Probability-weighted exit equity value (whole company, before our dilution), or null.
function scExpectedExit(v) {
  if (scUnset(v)) return null;
  const p = scProbs(v);
  return p.reduce((s, pi, i) => s + pi * scExit(v, i), 0);
}
// Deal inputs used by the cash model and returns: the exit equity value comes from the
// scenarios when linked and configured, otherwise from the manual deal input.
function retDeal(b = a, v = valuation) {
  const linked = v && v.exitLink === 1 ? scExpectedExit(v) : null;
  return linked === null
    ? { ...b, exitSource: v && v.exitLink === 1 ? "Manual input (scenarios not set)" : "Manual input" }
    : { ...b, exit: linked, exitSource: "Scenario-weighted VC, probability-weighted" };
}
function scenarioReturns(b) {
  const v = valuation;
  if (scUnset(v)) return "";
  const post = b.pre + b.raise,
    share = post > 0 ? (b.check / post) * (1 - b.dilution / 100) : 0,
    p = scProbs(v),
    row = (label, prob, exit) => {
      const proceeds = exit * share,
        moic = b.check > 0 ? proceeds / b.check : null,
        irr = moic !== null && moic >= 0 && b.years > 0 ? (Math.pow(moic, 1 / b.years) - 1) * 100 : null;
      return [label, prob, f(exit), f(proceeds), f(moic) + "×", irr === null ? "N/A" : f(irr) + "%"];
    };
  const rows = [0, 1, 2].map((i) => row(scNames[i], f(p[i] * 100) + "%", scExit(v, i)));
  rows.push(row("<b>Probability-weighted</b>", "100%", scExpectedExit(v)));
  return (
    table("Returns by exit scenario (JPY m)", ["Case", "Probability", "Exit equity value", "Our proceeds", "MOIC", "IRR"], rows, 3) +
    '<article><small>Ownership at exit: ' + f(share * 100) + "%, the same in every case. The probability-weighted MOIC is the average of the case MOICs. Its IRR is the annual return on that average, which differs from averaging the case IRRs. Check the Bear row for the loss case. Exit value source for the rest of the dashboard: " + esc(b.exitSource) + ".</small></article>"
  );
}
function scenarioInputs(v) {
  const num = (k, extra = "") =>
    '<input type="number" step="any" min="0" required name="' + k + '" aria-label="' + scLabels[k] + '" value="' + Number(v[k]) + '"' + extra + ">";
  return (
    '<div id="scenarioForm"><h3>Scenario-weighted VC</h3><p class="muted">Three exit cases with probabilities you set. Leave all three probabilities at 0% to leave the method unset. Bear, Base and Bull must total 100%.</p><div class="scroll"><table class="lt"><tr><th>Case</th><th>Probability (%)</th><th>Exit-year revenue</th><th>EV/revenue (×)</th><th>What has to be true</th></tr>' +
    [1, 2, 3]
      .map(
        (i) =>
          "<tr><td>" + scNames[i - 1] + "</td><td>" + num("scP" + i) + "</td><td>" + num("scRev" + i) + "</td><td>" + num("scMult" + i) +
          '</td><td><input name="scTrig' + i + '" style="min-width:240px" maxlength="300" aria-label="' + scLabels["scTrig" + i] + '" value="' + esc(v["scTrig" + i]) + '"></td></tr>',
      )
      .join("") +
    '</table></div><div class="fields"><label>' + scLabels.mcDilLo + num("mcDilLo", ' max="100"') +
    "</label><label>" + scLabels.mcDilHi + num("mcDilHi", ' max="100"') +
    '</label><label>Exit equity value for returns<select name="exitLink" aria-label="Exit equity value for returns"><option value="1"' + (v.exitLink === 1 ? " selected" : "") + '>From scenarios (probability-weighted)</option><option value="0"' + (v.exitLink === 0 ? " selected" : "") + '>Manual (deal inputs)</option></select></label></div><p class="muted">When linked, Returns, MOIC and IRR use the probability-weighted exit equity value above instead of the manual value in the deal inputs. Dilution range is used only by the Monte Carlo simulation. Leave both at 0% to keep dilution fixed at the value in the deal inputs.</p></div>'
  );
}
// Breakdown table shown under the Sensitivity grid and on the Valuation tab.
function scenarioBreakdown(v, b) {
  if (scUnset(v))
    return '<article><h2>Scenario-weighted VC</h2><p class="alert">Scenarios not configured. Edit scenarios before assigning this method a weight.</p><button onclick="editVal(false,\'scenarioForm\')">Edit scenarios</button></article>';
  const s = scenarioValues(v, b),
    be = s.breakEvenBull,
    beText =
      be == null
        ? "Not solvable with these inputs."
        : be > 1
          ? "Not reachable: even a 100% Bull probability gives a lower pre-money than proposed."
          : be < 0
            ? "The proposed pre-money is covered even with 0% Bull probability."
            : "A Bull probability of " + f(be * 100) + "% (you assume " + f(v.scP3) + "%) with Bear and Base kept in their current ratio.";
  return (
    "<article><div class=\"row\"><h2>Scenario-weighted VC: breakdown</h2><button onclick=\"editVal(false,'scenarioForm')\">Edit scenarios</button></div><div class=\"scroll\"><table class=\"lt\"><tr><th>Case</th><th>Probability</th><th>Exit equity value</th><th>Pre-money if it happens</th><th>Contribution</th><th>What has to be true</th></tr>" +
    [0, 1, 2]
      .map(
        (i) =>
          "<tr><td>" + scNames[i] + "</td><td>" + f(s.probs[i] * 100) + "%</td><td>" + f(s.exits[i]) + "</td><td>" + f(s.pre[i]) +
          "</td><td>" + f(s.probs[i] * (s.pre[i] + b.raise)) + "</td><td style=\"white-space:pre-wrap;min-width:12em\">" + esc(v["scTrig" + (i + 1)] || "—") + "</td></tr>",
      )
      .join("") +
    "</table></div><p>Probability-weighted pre-money: <b>" + fmt(s.weighted) + "</b> vs. proposed " + fmt(b.pre) +
    ".</p><p><b>What do we need to believe?</b> " + beText +
    '</p><small>Contribution is each case’s post-money value times its probability. Pre-money subtracts the round size once, after weighting. “Pre-money if it happens” is the value if that case were certain.</small></article>'
  );
}
