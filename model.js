// All monetary values in millions of yen. Month 0 is immediately after closing.
function calc(a, s = 0) {
  const gate = Math.max(1, Math.round(a.gate - s * a.delay));
  const adds = a.adds * (1 + 0.5 * s);
  const margin = a.margin / 100;
  const monthlyPrice = a.price / 12;
  const balances = [a.cash + a.raise];
  const revenues = [a.clients * monthlyPrice];
  let low = balances[0];
  let runway = low < 0 ? 0 : null;

  // The first new cohort contributes in the month following the gate.
  for (let m = 1; m <= 36; m++) {
    const clients = Math.min(
      a.market,
      a.clients + Math.max(0, m - gate) * adds,
    );
    const revenue = clients * monthlyPrice;
    const net = revenue * margin - a.burn;
    const balance = balances[m - 1] + net - (m === gate ? a.capex : 0);
    revenues.push(revenue);
    balances.push(balance);
    if (m <= gate) low = Math.min(low, balance);
    if (runway === null && balance < 0) runway = m;
  }
  // Before the gate, monthly net cash flow is constant. Include a later
  // gate in the funding gap without extending the 36-month chart.
  if (gate > 36) {
    low = Math.min(
      low,
      balances[0] + gate * (revenues[0] * margin - a.burn) - a.capex,
    );
  }

  const post = a.pre + a.raise;
  const ownership = post > 0 ? (a.check / post) * (1 - a.dilution / 100) : 0;
  const moic = a.check > 0 ? (a.exit * ownership) / a.check : null;
  const irr =
    moic !== null && moic >= 0 && a.years > 0
      ? (Math.pow(moic, 1 / a.years) - 1) * 100
      : null;
  const required = ownership > 0 ? (a.target * a.check) / ownership : null;
  const contribution = monthlyPrice * margin;
  const breakeven =
    a.burn <= 0
      ? 0
      : contribution > 0
        ? Math.ceil(a.burn / contribution)
        : null;
  return {
    balances,
    revenues,
    gate,
    low,
    need: Math.max(0, -low),
    runway,
    share: ownership * 100,
    moic,
    irr,
    required,
    sam: a.market * a.price,
    breakeven,
  };
}

globalThis.calc = calc;
