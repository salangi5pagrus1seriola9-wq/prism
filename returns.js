function exitTables(a) {
  const post = a.pre + a.raise;
  const proceeds = (ticket, dilution) =>
    a.exit * ((ticket / post) * (1 - dilution / 100));
  const recovery = proceeds(a.check, a.dilution);
  const gain = recovery - a.check;
  const signed = (n) => (n > 0 && f(n) !== "0" ? "+" : "") + f(n);

  // Keep the selected case in the middle unless it is at a feasible boundary.
  function axis(value, min, max, step) {
    const lower = Math.min(step, (value - min) / 2);
    const upper = Math.min(step, (max - value) / 2);
    const values = [
      value - 2 * lower,
      value - lower,
      value,
      value + upper,
      value + 2 * upper,
    ];
    const unique = new Map();
    for (const n of values) {
      const bounded = Math.max(min, Math.min(max, n));
      unique.set(f(bounded), bounded);
    }
    unique.set(f(value), value);
    return [...unique.values()];
  }
  const tickets = axis(a.check, a.check / 2, a.raise, a.check / 4);
  const rates = axis(a.dilution, 0, Math.max(99, a.dilution), 10);
  const rows = tickets.map((ticket) => [
    fmt(ticket),
    f((100 * ticket) / post) + "%",
    ...rates.map((rate) => {
      const amount = signed(proceeds(ticket, rate) - ticket);
      return ticket === a.check && rate === a.dilution
        ? '<strong title="Current assumptions" style="background:#174dbd;color:white;border-radius:5px;padding:5px 8px">' +
            amount +
            "</strong>"
        : amount;
    }),
  ]);
  return (
    '<div class="metrics">' +
    metric(
      "Our investment",
      f(a.check),
      "JPY m",
      "Included in the round of " + fmt(a.raise),
    ) +
    metric(
      "Exit equity value",
      f(a.exit),
      "JPY m",
      "Ownership at exit: " + f(100 * (a.check / post) * (1 - a.dilution / 100)) + "% · " + esc(a.exitSource || "Manual input"),
    ) +
    metric("Exit proceeds", f(recovery), "JPY m", "Includes invested capital") +
    metric(
      "Gain / loss",
      signed(gain),
      "JPY m",
      "After capital recovery, before taxes and fees",
      gain < 0 ? "red" : gain > 0 ? "green" : "",
    ) +
    "</div>" +
    table(
      "Gain / loss by investment size and cumulative dilution (JPY m)",
      ["Our investment", "Initial stake", ...rates.map((d) => "Dilution " + f(d) + "%")],
      rows,
      tickets.indexOf(a.check),
    ) +
    "<article><h2>How to read the returns table</h2>" +
    "<p>Dark blue marks the current case. The table holds the pre-money valuation (" +
    fmt(a.pre) +
    "), round size (" +
    fmt(a.raise) +
    ") and exit equity value (" +
    fmt(a.exit) +
    ") constant. Other investors offset any change in our investment. At a given dilution rate, investment size does not affect MOIC.</p>" +
    "<small>Initial stake = our investment ÷ (pre-money valuation + round size)<br>" +
    "Exit stake = initial stake × (1 − cumulative dilution)<br>" +
    "Exit proceeds = exit equity value × exit stake<br>" +
    "Gain / loss = exit proceeds − our investment. Proceeds are distributed pro rata. The model excludes liquidation preferences, follow-on investments, dividends, taxes and fees.</small></article>"
  );
}
