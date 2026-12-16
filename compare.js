// Cross-deal comparison for the Deals screen. Pure: reads each deal without touching globals.
function compareBase(x) {
  const v = x.valuation, b = x.a,
    med = [v.c1, v.c2, v.c3].sort((p, q) => p - q)[1];
  return [
    valueAt(0, v.wacc, v.g, v, b),
    valueAt(1, v.r, 0, v, b),
    valueAt(2, v.ret, v.cac, v, b),
    valueAt(3, med, b.target, v, b),
    valueAt(4, v.sgRate, 0, v, b),
    valueAt(5, b.target, 0, v, b),
  ];
}
function compareTable() {
  const rows = book.map((x, i) => ({ x, i })).filter(({ x }) => x.ready && !scUnset(x.valuation));
  if (rows.length < 2) return "";
  const pct = (n) => (n == null ? "n/a" : f(n) + "%"),
    be = (n) => (n == null || !Number.isFinite(n) ? "n/a" : n > 1 ? "&gt;100%" : n < 0 ? "≤0%" : f(n * 100) + "%"),
    nEv = Object.keys(evKeys).length,
    open = (x, i) => '<button class="plain" style="text-align:left;white-space:nowrap" onclick="openOne(' + i + ',2)">' + esc(String(x.a.name)) + " →</button>";
  const main = rows.map(({ x, i }) => {
    const s = scenarioValues(x.valuation, x.a), last = x.history.at(-1), d = s.weighted - x.a.pre;
    return [
      open(x, i),
      esc(String(x.a.stage)),
      f(x.a.raise),
      f(x.a.pre),
      f(s.pre[0]),
      f(s.pre[1]),
      f(s.pre[2]),
      f(s.weighted),
      x.a.pre > 0 ? (d >= 0 ? "+" : "") + f((d / x.a.pre) * 100) + "%" : "n/a",
      be(s.breakEvenBull),
      evCounts(x.valuation)[3] + " of " + nEv,
      last ? esc(String(last.decision)) : "In progress",
    ];
  });
  const mix = rows
    .map(({ x, i }) => {
      const vals = compareBase(x), w = weighted(vals, x.valuation);
      return w == null ? null : [open(x, i), ...vals.map(f), f(w), (w - x.a.pre >= 0 ? "+" : "") + f(w - x.a.pre)];
    })
    .filter(Boolean);
  const tbl = (heads, body, left = []) =>
    '<div class="scroll"><table><thead><tr>' + heads.map((h, k) => '<th' + (left.includes(k) ? ' class="l"' : "") + ">" + h + "</th>").join("") + "</tr></thead><tbody>" + body.map((r) => "<tr>" + r.map((c, k) => "<td" + (left.includes(k) ? ' class="l"' : "") + ">" + c + "</td>").join("") + "</tr>").join("") + "</tbody></table></div>";
  return (
    '<article id="cmpPanel"><style>#cmpPanel table{font-size:13px}#cmpPanel td,#cmpPanel th{padding:9px 7px}#cmpPanel th{white-space:normal;vertical-align:bottom;min-width:62px}#cmpPanel td.l,#cmpPanel th.l{text-align:left}</style><h2>Cross-deal comparison</h2>' +
    "<small>Pre-money values in JPY m, from each deal’s own scenario inputs. Select a deal to open its analysis.</small>" +
    tbl(
      ["Deal", "Stage", "Round size", "Proposed pre-money", "Bear pre-money", "Base pre-money", "Bull pre-money", "Scenario-weighted pre-money", "Weighted − proposed (%)", "Bull probability needed to justify the ask", "<span style=\"white-space:nowrap\">★★ assumptions</span>", "Last decision"],
      main,
      [1, 11],
    ) +
    '<h3 style="margin:20px 0 0;font-size:15px">All methods, weighted pre-money (JPY m)</h3>' +
    (mix.length
      ? tbl(["Deal", ...methods, "Weighted pre-money", "Weighted − proposed"], mix)
      : '<p class="muted" style="margin-top:8px">No ready deal has method weights set. Assign weights on the Valuation tab.</p>') +
    '<p class="muted" style="margin-top:12px">Figures are not like-for-like unless evidence quality and stage are comparable, which is why the ★★ count is shown.</p></article>'
  );
}
