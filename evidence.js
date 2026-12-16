// Evidence status for the main valuation drivers: 1 = Confirmed, 2 = Estimate (★), 3 = Assumption (★★).
// Unset or legacy data defaults to 3 so nothing is presented as better supported than it is.
const evKeys = {
  evTerms: "Deal terms (round size, valuation ask)",
  evRevenue: "Exit-year revenue",
  evMultiple: "Peer EV/revenue multiples",
  evRate: "Discount rates and target return",
  evPoS: "Development success probabilities",
  evScenario: "Scenario probabilities",
  evDilution: "Future dilution",
  evCost: "Development costs and timeline",
  evUnit: "Customer retention and unit economics",
};
const evLevels = { 1: "Confirmed", 2: "Estimate ★", 3: "Assumption ★★" };
const evHelp = {
  1: "Documented source such as a term sheet, audited accounts or a signed contract.",
  2: "Cross-checked against comparable data or management forecasts, but not documented.",
  3: "Indirect, unverified or a placeholder of your own. Test it in the sensitivity analysis.",
};
const evBlank = Object.fromEntries(Object.keys(evKeys).map((k) => [k, 3]));
const evDemo = { evTerms: 1, evRevenue: 2, evMultiple: 2, evRate: 2, evPoS: 3, evScenario: 3, evDilution: 2, evCost: 2, evUnit: 3 };
// Which drivers each method depends on (a simplification for flagging weak evidence).
const evMethodDrivers = [
  ["evRevenue", "evRate"],
  ["evPoS", "evCost", "evRate"],
  ["evUnit", "evRate"],
  ["evRevenue", "evMultiple", "evDilution", "evTerms"],
  ["evPoS", "evCost", "evRate"],
  ["evRevenue", "evMultiple", "evScenario", "evDilution", "evTerms"],
];
const evUsedBy = (key) =>
  evMethodDrivers
    .map((ds, i) => (ds.includes(key) ? i : -1))
    .filter((i) => i >= 0)
    .map((i) => methods[i]);
function checkEvidence(v) {
  for (const k of Object.keys(evKeys))
    if (![1, 2, 3].includes(v[k])) throw Error("Choose an evidence status for: " + evKeys[k] + ".");
}
function evCounts(v) {
  const c = { 1: 0, 2: 0, 3: 0 };
  for (const k of Object.keys(evKeys)) c[[1, 2, 3].includes(v[k]) ? v[k] : 3]++;
  return c;
}
function evidenceInputs(v) {
  return (
    '<div id="evidenceForm"><h3>Evidence status</h3><p class="muted">Mark how well each driver is supported. Confirmed: ' + evHelp[1] + " Estimate ★: " + evHelp[2] + " Assumption ★★: " + evHelp[3] +
    '</p><div class="fields">' +
    Object.entries(evKeys)
      .map(
        ([k, l]) =>
          "<label>" + l + '<select name="' + k + '" aria-label="' + l + ' evidence status">' +
          [1, 2, 3].map((n) => '<option value="' + n + '"' + (v[k] === n ? " selected" : "") + ">" + evLevels[n] + "</option>").join("") +
          "</select></label>",
      )
      .join("") +
    "</div></div>"
  );
}
const evColor = { 1: "#0b9c87", 2: "#cb8938", 3: "#c0453a" };
function evBadge(n) {
  const c = evColor[n] ?? evColor[3];
  return '<span style="display:inline-block;padding:2px 9px;border-radius:10px;font-size:12px;font-weight:600;color:' + c + ";border:1px solid " + c + '">' + (evLevels[n] ?? evLevels[3]) + "</span>";
}
function evidencePanel(v) {
  const c = evCounts(v),
    total = Object.keys(evKeys).length,
    weakest = methods.map((_, i) => Math.max(...evMethodDrivers[i].map((k) => (v[k] === 1 || v[k] === 2 ? v[k] : 3)))),
    wSum = methods.reduce((s, _, i) => s + (v["wt" + i] || 0), 0),
    wWeak = methods.reduce((s, _, i) => s + (weakest[i] === 3 ? v["wt" + i] || 0 : 0), 0);
  return (
    '<article><div class="row"><div><h2>Evidence quality</h2><small>' + c[1] + " of " + total + " drivers confirmed · " + c[2] + " estimates ★ · " + c[3] +
    ' assumptions ★★</small></div><button onclick="editVal(false,\'evidenceForm\')">Edit evidence status</button></div><div class="scroll"><table class="lt"><tr><th>Driver</th><th>Status</th><th>Used by</th></tr>' +
    Object.entries(evKeys)
      .map(([k, l]) => "<tr><td>" + l + "</td><td>" + evBadge(v[k]) + '</td><td>' + evUsedBy(k).join(", ") + "</td></tr>")
      .join("") +
    '</table></div><div class="scroll" style="margin-top:14px"><table class="lt"><tr><th>Method</th><th>Weakest driver status</th><th>Weight</th></tr>' +
    methods.map((t, i) => "<tr><td>" + t + "</td><td>" + evBadge(weakest[i]) + "</td><td>" + (wSum > 0 ? f(v["wt" + i]) + "%" : "—") + "</td></tr>").join("") +
    "</table></div>" +
    (wSum > 0
      ? '<p style="margin-top:12px">' + f(wWeak) + "% of the weighted valuation rests on methods with at least one ★★ assumption.</p>"
      : "") +
    '<small>The mapping of drivers to methods is a simplification. Replace ★★ assumptions with documented figures where you can, and save a version so the History tab records the progress.</small></article>'
  );
}
