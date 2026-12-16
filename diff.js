window.compareUI = (() => {
  let records = [];
  const safe = (value) => esc(String(value));
  const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });
  const fmt = (value) =>
    value !== 0 && Math.abs(value) < 0.000001
      ? value.toExponential(3)
      : number.format(value);
  function cell(value, exact = false) {
    if (value == null || value === "") return "Not recorded";
    if (Number.isFinite(value)) return exact ? String(value) : fmt(value);
    return (
      '<div style="white-space:pre-wrap;overflow-wrap:anywhere;min-width:8em;text-align:left">' +
      safe(value) +
      "</div>"
    );
  }

  function inputs(record) {
    const fields = new Map();
    const add = (prefix, values, captions) => {
      for (const [key, value] of Object.entries(values || {})) {
        fields.set(prefix + key, [
          Object.hasOwn(captions, key) ? captions[key] : key,
          value,
        ]);
      }
    };
    fields.set("scenario", [
      "Scenario",
      names[record.scenario + 1] ?? record.scenario,
    ]);
    add("a.", record.a, labels);
    const captions = { basis: "Valuation sources",...gateLabels,...scLabels,...evKeys };
    methods.forEach((name,i)=>captions["wt"+i]=name+" weight (%)");
    for (const [group, groupLabels] of vGroups)
      for (const [key, label] of Object.entries(groupLabels))
        captions[key] = group + " · " + label;
    for (const [key, label] of Object.entries(series))
      for (const year of yrs)
        captions[key + year] = label + " · Year " + year;
    const valuationShown = { ...record.valuation };
    for (const key of Object.keys(evKeys))
      if (key in valuationShown) valuationShown[key] = evLevels[valuationShown[key]] ?? valuationShown[key];
    add("v.", valuationShown, captions);
    fields.set("memo", ["Notes", record.memo]);
    return fields;
  }

  const results = (record) =>
    new Map(
      Object.entries(record.results || {}).map(([key, value]) => [
        key,
        [key, value],
      ]),
    );
  function changes(title, before, after, isInput) {
    const rows = [];
    for (const key of new Set([...before.keys(), ...after.keys()])) {
      const [label, a] = before.get(key) || [after.get(key)[0], undefined];
      const b = after.get(key)?.[1];
      if (a === b) continue;
      let delta = a == null ? "Added" : b == null ? "Removed" : "Changed";
      const numeric = Number.isFinite(a) && Number.isFinite(b);
      if (numeric) {
        delta = (b > a ? "+" : "") + fmt(b - a);
        if (/[％%]/.test(label)) delta += " pt";
      }
      const exact = isInput || (numeric && fmt(a) === fmt(b));
      rows.push([cell(label), cell(a, exact), cell(b, exact), delta]);
    }
    return rows.length
      ? table(
          title + " (" + rows.length + ")",
          ["Metric", "Baseline", "Comparison", "Change"],
          rows,
        )
      : "<article><h2>" +
          title +
          '</h2><p class="muted">No changes.</p></article>';
  }

  function diff(left, right) {
    if (left === right)
      return "<article>Select two different versions to see changes.</article>";
    const a = records[left],
      b = records[right];
    return (
      changes("Input changes", inputs(a), inputs(b), true) +
      changes("Changes in key outputs", results(a), results(b), false)
    );
  }

  function caption(i) {
    if (i === records.length - 1) return "Working draft";
    const r = records[i],
      date = new Date(r.date);
    const stamp = Number.isFinite(date.getTime())
      ? date.toLocaleString("en-US")
      : r.date;
    return (
      "v" +
      (i + 1) +
      " · " +
      safe(r.title || "Untitled") +
      " · " +
      safe(stamp || "")
    );
  }
  function archive(i) {
    const r = records[i];
    const rows = (fields, exact) =>
      [...fields.values()].map(([key, value]) => [
        cell(key),
        cell(value, exact),
      ]);
    return (
      '<article style="overflow-wrap:anywhere"><h2>' +
      caption(i) +
      "</h2>" +
      [
        ["IC decision", r.decision],
        ["Rationale", r.reason],
        ["Next steps", r.next],
      ]
        .map(([label, value]) => "<h3>" + label + "</h3>" + cell(value))
        .join("") +
      "</article>" +
      table("Saved outputs", ["Metric", "Result"], rows(results(r), false)) +
      table("Saved inputs and notes", ["Metric", "Input"], rows(inputs(r), true))
    );
  }
  function picker(id, label, selected, savedOnly = false) {
    const options = [];
    for (let i = records.length - (savedOnly ? 2 : 1); i >= 0; i--) {
      options.push(
        '<option value="' +
          i +
          '"' +
          (i === selected ? " selected" : "") +
          ">" +
          caption(i) +
          "</option>",
      );
    }
    return (
      '<label style="flex:1 1 240px;min-width:0;display:block">' +
      label +
      '<select id="' +
      id +
      '" style="display:block;width:100%;margin-top:4px" ' +
      'onchange="compareUI.change(this)">' +
      options.join("") +
      "</select></label>"
    );
  }
  function render(history, current) {
    records = [...history, current];
    if (!history.length)
      return '<article><h2>Compare versions</h2><p class="muted">Save an estimate to compare it with your working draft.</p></article>';
    const last = history.length - 1;
    return (
      '<article><h2>Compare versions</h2><p class="muted">Change = comparison minus baseline. Amounts in JPY m. Rate changes in percentage points.</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:14px;margin-top:14px">' +
      picker("diffFrom", "Baseline", last) +
      picker("diffTo", "Comparison", last + 1) +
      '</div></article><section id="diffRows" aria-live="polite">' +
      diff(last, last + 1) +
      '</section><details><summary>View saved version (read-only)</summary><p class="muted">Amounts in JPY m</p>' +
      picker("diffArchive", "Version", last, true) +
      '<section id="diffRecord">' +
      archive(last) +
      "</section></details>"
    );
  }
  render.change = (control) => {
    if (control.id === "diffArchive")
      $("diffRecord").innerHTML = archive(+control.value);
    else
      $("diffRows").innerHTML = diff(+$("diffFrom").value, +$("diffTo").value);
  };
  return render;
})();
