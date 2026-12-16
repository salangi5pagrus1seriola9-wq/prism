const gateBlank = {
  sgRate: 0, sgPayoff: 0,
  sgYears1: 1, sgCost1: 0, sgProb1: 0, sgRecovery1: 0,
  sgYears2: 1, sgCost2: 0, sgProb2: 0, sgRecovery2: 0,
  sgYears3: 1, sgCost3: 0, sgProb3: 0, sgRecovery3: 0,
};
const gateDemo = {
  sgRate: 12, sgPayoff: 3500,
  sgYears1: 1, sgCost1: 95, sgProb1: 85, sgRecovery1: 10,
  sgYears2: 1.5, sgCost2: 130, sgProb2: 70, sgRecovery2: 30,
  sgYears3: 2, sgCost3: 110, sgProb3: 80, sgRecovery3: 50,
};
const gateLabels = {
  sgRate: "Annual discount rate (%)",
  sgPayoff: "Final success value (JPY m)",
};
for (const i of [1, 2, 3]) {
  gateLabels["sgYears" + i] = "Stage " + i + " duration (years)";
  gateLabels["sgCost" + i] = "Stage " + i + " entry cost (JPY m)";
  gateLabels["sgProb" + i] = "Stage " + i + " conditional success (%)";
  gateLabels["sgRecovery" + i] = "Stage " + i + " failure recovery (JPY m)";
}

function checkGates(v) {
  for (const [key, label] of Object.entries(gateLabels)) {
    const n = v[key];
    if (!Number.isFinite(n) || n < 0 || n > 1e9)
      throw Error(label + ": enter a number between 0 and 1 billion.");
    if (key.startsWith("sgYears") && (n === 0 || n > 100))
      throw Error(label + ": enter more than 0 and at most 100 years.");
    if (key.startsWith("sgProb") && n > 100)
      throw Error(label + ": enter 0 to 100%.");
  }
}

function gateInputs(v) {
  const fields = Object.keys(gateLabels).map(key =>
    '<label>' + gateLabels[key] + '<input type="number" name="' + key +
    '" required step="any" min="0" value="' + Number(v[key]) + '"></label>');
  return '<h3>Stage-gated DCF</h3><p class="muted">Enter the probability of success given entry into each stage. Use positive costs and net recoveries. The final value is the business value at completion, before adding cash or subtracting debt.</p>' +
    [fields.slice(0, 2), fields.slice(2, 6), fields.slice(6, 10), fields.slice(10)]
      .map(group => '<div class="fields">' + group.join("") + '</div>').join("");
}

function gatePlan(v, rate = v.sgRate, shift = 0) {
  const stages = [];
  let success = v.sgPayoff;
  for (let i = 3; i >= 1; i--) {
    const years = v["sgYears" + i], cost = v["sgCost" + i],
      recovery = v["sgRecovery" + i],
      p = Math.min(100, Math.max(0, v["sgProb" + i] + shift)) / 100;
    const proceed = (p * success + (1 - p) * recovery) / (1 + rate / 100) ** years - cost;
    const value = Math.max(0, proceed);
    stages.unshift({i, years, cost, recovery, p, success, proceed, value});
    success = value;
  }
  return stages;
}

function gateValue(v, a, rate = v.sgRate, shift = 0) {
  if (!Number.isFinite(rate) || rate <= -100 || !Number.isFinite(shift)) return null;
  return gatePlan(v, rate, shift)[0].value + a.cash - v.debt;
}

function gateBreakdown(v, a) {
  const stages = gatePlan(v);
  let reach = 1;
  const rows = stages.map(s => {
    const go = s.proceed > 0;
    const row = [s.i, f(reach * 100) + "%", f(s.years), f(s.cost), f(s.p * 100) + "%",
      f(s.recovery), f(s.success), f(s.proceed), go ? "Go" : "No-go", f(s.value)];
    reach *= go ? s.p : 0;
    return row;
  });
  return table("Stage decisions at " + f(v.sgRate) + "% per year (JPY m)",
    ["Stage", "Reach decision", "Years", "Entry cost", "Success if entered", "On failure",
      "On success", "NPV if entered", "If reached", "Stage value"], rows) +
    '<article><h2>From project value to pre-money equity</h2><p>' +
    fmt(stages[0].value) + " project value + " + fmt(a.cash) + " cash − " + fmt(v.debt) +
    " debt = <strong>" + fmt(gateValue(v, a)) + "</strong>. Probability of completing all stages under this policy: " +
    f(reach * 100) + '%.</p><p class="muted">Work backward from the final success value. Each stage discounts its probability-weighted outcomes over its own duration, then subtracts the upfront cost. Success gives the next stage’s value or the final payoff. Failure ends the project and pays recovery at stage end. A no-go avoids the cost and pays nothing. Choose no-go if entry NPV is zero or negative. Later decisions apply only if reached.</p></article>';
}
