const emptyVal = () => ({
  ...Object.fromEntries(Object.keys(initialVal).map((k) => [k, 0])),
  wacc: 10,
  ...gateBlank,
  ...scBlank,
  ...evBlank,
  life: 1,
  basis: "",
});
let step = 0,
  creating = false,
  dirty = false,
  at = 0,
  book = [
    {
      a,
      valuation,
      memo: "",
      scenario: 0,
      history: [],
      ready: true,
      draft: {},
      sample: true,
    },
  ];
const active = () => book[at],
  stages = ["Deals", "Inputs", "Analysis", "History", "IC decision"];
function changed() {
  dirty = true;
  statusLine();
}
function statusLine() {
  $("status").textContent =
    (step
      ? a.name + " / Versions: " + active().history.length + " · "
      : "") +
    (dirty
      ? "Unsaved changes. Save the ledger before closing."
      : "Local file · No autosave") +
    " · JPY m";
}
function stash() {
  Object.assign(active(), {
    a,
    valuation,
    memo: $("memo").value,
    scenario: +$("scenario").value,
  });
}
function loadOne(i) {
  at = i;
  const x = active();
  a = x.a;
  valuation = x.valuation;
  $("scenario").value = x.scenario;
  $("memo").value = x.memo;
  focusMethod = 0;
  page = 0;
}
function go(s, p = 0) {
  stash();
  step = s;
  page = p;
  render();
  window.scrollTo(0, 0);
}
function openOne(i, s) {
  stash();
  loadOne(i);
  go(s);
}
function newCase() {
  creating = true;
  edit();
  $("editor").querySelector("h2").textContent =
    "New deal: business, financials and terms";
  $("fields")
    .querySelectorAll("input")
    .forEach((el) => {
      el.value = "";
      el.placeholder = el.type === "number" ? "Enter a number" : "Required";
    });
  $("editor").scrollTop = 0;
}
$("editor").onclose = () => {
  creating = false;
  $("editor").querySelector("h2").textContent = "Edit deal and assumptions";
};
function startCase() {
  stash();
  book.unshift({
    a,
    valuation: emptyVal(),
    ready: false,
    scenario: 0,
    memo: "",
    draft: {},
    history: [],
  });
  loadOne(0);
  creating = false;
  step = 1;
}
function snapshot() {
  stash();
  const x = active(),
    R = retDeal(a, x.ready ? valuation : null),
    m = calc(R, x.scenario);
  const results = {
    "Post-round cash": a.cash + a.raise,
    "Months to milestone": m.gate,
    "Minimum cash to milestone": m.low,
    "First shortfall (month)": m.runway ?? "None within 36 months",
    "Peak shortfall (36 months)": Math.max(0, -Math.min(...m.balances)),
    "Cash at month 36": m.balances[36],
    "Revenue in month 36": m.revenues[36],
    "Annual SAM": m.sam,
    "Ownership at exit (%)": m.share,
    "Exit proceeds": a.check * m.moic,
    "Investment gain/loss": a.check * (m.moic - 1),
    "MOIC": m.moic,
    "IRR (%)": m.irr,
    "Required exit equity value": m.required,
    "Exit equity value used": R.exit,
    "Exit value source": R.exitSource,
  };
  if (x.ready)
    methods.forEach((t, i) => {
      if ((i === 4 && gatesUnset(valuation)) || (i === 5 && scUnset(valuation))) return;
      let g = gridFor(i);
      results[t] = g.base;
      results[t + " (low)"] = g.min;
      results[t + " (high)"] = g.max;
    });
  if(x.ready){
    const ec=evCounts(valuation);
    results["Evidence: confirmed drivers"]=ec[1];results["Evidence: estimated drivers (★)"]=ec[2];results["Evidence: assumed drivers (★★)"]=ec[3];
    if(typeof runMonteCarlo==="function"){
      const mc=runMonteCarlo(valuation,a);
      if(mc){results["Monte Carlo median pre-money"]=mc.p50;results["Monte Carlo P(value ≥ proposed) (%)"]=mc.pAbove*100}
    }
    const sv=scUnset(valuation)?null:scenarioValues(valuation,a);
    if(sv&&sv.breakEvenBull!=null)results["Bull probability needed to justify ask (%)"]=sv.breakEvenBull*100;
  }
  if(x.ready){
    const blend=weighted(methods.map(t=>results[t]??0),valuation);
    if(blend!==null){results["Weighted pre-money"]=blend;results["Weighted minus proposed"]=blend-a.pre}
  }
  return structuredClone({
    a,
    valuation: x.ready ? valuation : {},
    memo: x.memo,
    scenario: x.scenario,
    date: new Date().toISOString(),
    results,
    monthly: m,
    ready: x.ready,
    model: "PRSD-2",
    title: "",
    decision: "",
    reason: "",
    next: "",
    ...x.draft,
  });
}
function requestChoice(message, withTitle = false) {
  return new Promise((resolve) => {
    const d = document.createElement("dialog");
    d.innerHTML =
      '<form method="dialog"><h2>Confirm ledger action</h2><p style="margin:14px 0"></p>' +
      (withTitle
        ? '<input required maxlength="140" value="Initial estimate" aria-label="Version name">'
        : "") +
      '<div class="row" style="margin-top:20px"><button value="cancel" formnovalidate>Cancel</button><button value="ok" class="primary">Continue</button></div></form>';
    d.querySelector("p").textContent = message;
    d.onclose = () => {
      resolve(
        d.returnValue === "ok"
          ? withTitle
            ? d.querySelector("input").value
            : true
          : null,
      );
      d.remove();
    };
    document.body.appendChild(d);
    d.showModal();
  });
}
async function freeze(ic) {
  let rec = snapshot();
  if (ic) {
    if (
      !rec.title.trim() ||
      !rec.decision ||
      !rec.reason.trim() ||
      !rec.next.trim()
    )
      return alert(
        "Enter a version name, decision, rationale and next steps. If no action is needed, enter “None”.",
      );
    if (rec.ready && !rec.valuation.basis.trim())
      return alert("Go to Inputs and document the basis for your valuation.");
    if (
      !(await requestChoice(
        "Save the current inputs, key results and decision as a read-only version and download the ledger for all deals? Nothing will be sent externally.",
      ))
    )
      return;
  } else {
    let t = await requestChoice(
      "Name this version or describe what changed. Saving it also downloads the ledger for all deals.",
      true,
    );
    if (!t?.trim()) return;
    Object.assign(rec, {
      title: t.trim(),
      decision: "Estimate",
      reason: "Saved for comparison",
      next: "",
    });
  }
  active().history.push(rec);
  if (ic) active().draft = {};
  changed();
  saveBook();
  go(3);
  $("work").insertAdjacentHTML(
    "afterbegin",
    '<div class="soft">v' +
      active().history.length +
      " saved. Check your downloads for the ledger JSON file.</div>",
  );
}
function saveBook() {
  stash();
  const link = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob([JSON.stringify({ schema: "PRSD2", book, at })], {
        type: "application/json",
      }),
    );
  link.href = url;
  link.download =
    "PRSD-Ledger-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  dirty = false;
  statusLine();
}
function inspect(x) {
  validate(x.a);
  checkVal(x.valuation);
  if (
    typeof x.memo !== "string" ||
    !Array.isArray(x.history) ||
    typeof x.ready !== "boolean" ||
    ![-1, 0, 1].includes(x.scenario) ||
    !x.draft ||
    typeof x.draft !== "object" ||
    Object.keys(x.draft).some(
      (k) =>
        !["title", "reason", "decision", "next"].includes(k) ||
        typeof x.draft[k] !== "string",
    )
  )
    throw Error();
  for (const h of x.history) {
    validate(h.a);
    if (h.ready) checkVal({...valBlank(),...h.valuation});
    if (
      !h.results ||
      !h.valuation ||
      ![-1, 0, 1].includes(h.scenario) ||
      !Number.isFinite(Date.parse(h.date)) ||
      ["title", "reason", "decision", "next", "memo"].some(
        (k) => typeof h[k] !== "string",
      )
    )
      throw Error();
  }
}
$("fileInput").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const d = upgradeWorkbook(JSON.parse(await file.text()));
    if (d.schema === "PRSD2") {
      if (
        !Array.isArray(d.book) ||
        !d.book.length ||
        !Number.isInteger(d.at) ||
        !d.book[d.at]
      )
        throw Error();
      d.book.forEach(inspect);
      if (
        !(await requestChoice(
          "Replace the entire ledger with the deals in this file (" +
            d.book.length +
            " total)? You will lose any unsaved changes.",
        ))
      )
        return;
      book = d.book;
      loadOne(d.at);
      dirty = false;
    } else {
      const item = {
        a: d.a,
        valuation: d.valuation ?? emptyVal(),
        ready: !!d.valuation,
        scenario: 0,
        memo: d.memo,
        history: [],
        draft: {},
      };
      inspect(item);
      stash();
      book.unshift(item);
      loadOne(0);
      changed();
    }
    go(0);
  } catch {
    alert("Import failed. Choose a PRSD ledger or a legacy deal JSON file.");
  } finally {
    e.target.value = "";
  }
};
$("memo").oninput = changed;
$("scenario").onchange = () => {
  changed();
  render();
};
function listUI() {
  return (
    '<div class="row"><h1>Deals <span class="pill">' +
    book.length +
    '</span></h1><button class="primary" onclick="newCase()">+ New deal</button></div><article><div class="row"><h2>Deals under review</h2><small>Select a deal to enter assumptions.</small></div>' +
    book
      .map((x, i) => {
        let last = x.history.at(-1);
        return (
          '<div class="row caseRow"><div><strong><button class="plain" onclick="openOne(' +
          i +
          ',1)">' +
          esc(x.a.name) +
          '</button></strong> <span class="pill">' +
          esc(x.a.stage) +
          "</span>" +
          (x.sample ? " Demo" : "") +
          "<br><small>" +
          esc(x.a.sector) +
          "</small></div><div><b>" +
          (last
            ? "v" + x.history.length + " · " + esc(last.decision)
            : "In progress") +
          "</b><br><small>" +
          (last
            ? esc(last.title) +
              " · " +
              new Date(last.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
            : "No saved versions") +
          '</small></div><div><button onclick="openOne(' +
          i +
          ',3)">History ' +
          x.history.length +
          '</button> <button onclick="openOne(' +
          i +
          ',2)">Open analysis →</button></div></div>'
        );
      })
      .join("") +
    '</article>' +
    (typeof compareTable === "function" ? compareTable() : "") +
    '<div class="soft"><b>Getting started</b><br>Open a deal and select “Save estimate” under Inputs. After editing your assumptions, open History to compare versions. Finalizing an IC decision downloads the ledger for all deals.</div>'
  );
}
function decisionUI(x) {
  const r = snapshot(),
    v = r.results,
    med = [valuation.c1, valuation.c2, valuation.c3].sort((a, b) => a - b)[1];
  const hurdle = (v["Required exit equity value"] + valuation.netDebt) / med;
  return (
    '<div class="row"><h1>Investment committee decision</h1><button onclick="go(3)">Review history</button></div><article><h2>' +
    esc(a.name) +
    " / " +
    names[x.scenario + 1] +
    "</h2><p>Pre-money valuation: " +
    fmt(a.pre) +
    " · Investment: " +
    fmt(a.check) +
    " · Expected proceeds: " +
    fmt(v["Exit proceeds"]) +
    " (" +
    f(v["MOIC"]) +
    "×).</p><p>Peak cash shortfall over 36 months: " +
    fmt(v["Peak shortfall (36 months)"]) +
    ". Have you accounted for dilution from future rounds?</p><p>" +
    (x.ready && med > 0
      ? "At the median peer multiple of " +
        f(med) +
        "×, a target return of " +
        f(a.target) +
        "× requires exit-year revenue of " +
        fmt(Math.max(0, hurdle)) +
        ". Do signed contracts support the forecast of " +
        fmt(valuation.sales) +
        "?"
      : "Required revenue under the VC method has not been calculated.") +
    "</p><small>Business assumptions: " +
    esc(a.source) +
    "<br>Valuation basis: " +
    (x.ready ? esc(valuation.basis) : "Not provided. All six valuation methods will be excluded.") +
    (x.ready?'<br>Evidence quality: '+v["Evidence: confirmed drivers"]+' confirmed · '+v["Evidence: estimated drivers (★)"]+' estimated ★ · '+v["Evidence: assumed drivers (★★)"]+' assumed ★★. Which ★★ drivers can be documented before the next review?':'')+
    (v["Bull probability needed to justify ask (%)"]!=null?'<br>Break-even: the proposed pre-money needs a Bull probability of '+f(v["Bull probability needed to justify ask (%)"])+'% (you assume '+f(valuation.scP3)+'%).':'')+
    (v["Monte Carlo P(value ≥ proposed) (%)"]!=null?'<br>Monte Carlo: '+f(v["Monte Carlo P(value ≥ proposed) (%)"])+'% of simulated outcomes reach the proposed pre-money (median '+fmt(v["Monte Carlo median pre-money"])+').':'')+
    (v["Weighted pre-money"]!=null?'<br>Weighted pre-money: '+fmt(v["Weighted pre-money"])+' · Difference vs. proposed: '+fmt(v["Weighted minus proposed"])+'<br>'+methods.map((t,i)=>t+' '+f(valuation['wt'+i])+'%').join(' · '):'')+
    "</small></article>" +
    "<article><h2>Record as v" +
    (x.history.length + 1) +
    '</h2><label>Version or meeting name<input id="ititle" placeholder="e.g. IC 2: after pipeline review"></label><label>Decision <select id="idecision"><option value="">Select a decision</option><option>Approve</option><option>Approve with conditions</option><option>Further diligence</option><option>Hold</option><option>Pass</option></select></label><label>Rationale and new evidence since the last review<textarea id="ireason"></textarea></label><label>Next steps, owner, deadline and what would change the decision<textarea id="inext"></textarea></label><div class="row"><small>Final versions are read-only. Nothing is sent externally.</small><button class="primary" onclick="freeze(true)">Finalize decision and save ledger</button></div></article>'
  );
}
function workflow() {
  stash();
  const x = active(),
    w = $("work");
  $("steps").innerHTML = stages
    .map(
      (t, i) =>
        '<button class="' +
        (step === i ? "active" : "") +
        '" onclick="go(' +
        i +
        ')"><b>0' +
        (i + 1) +
        "</b>" +
        t +
        "</button>",
    )
    .join("");
  statusLine();
  $("notes").hidden = ![1, 2].includes(step);
  $("analysis").hidden = step !== 2;
  const trial = '<button onclick="freeze(false)">Save estimate</button>';
  if (step === 0) w.innerHTML = listUI();
  if (step === 1)
    w.innerHTML =
      '<div class="row"><h1>' +
      esc(a.name) +
      " / Inputs</h1>" +
      trial +
      '</div><div class="tiles"><article><h2>01 Business, funding and deal terms</h2><p>Enter cash, fixed costs, customer data and funding terms to project 36 months of cash flow and estimate investment returns.</p><p>Cash: ' +
      fmt(a.cash) +
      " · Investment: " +
      fmt(a.check) +
      "</p><p>" +
      esc(a.source) +
      '</p><button onclick="edit()">Edit deal inputs</button></article><article><h2>02 Valuation inputs</h2><p>Enter five-year financial projections, success probabilities, customer retention and peer multiples separately from the monthly plan.</p><p>' +
      (x.ready
        ? "Exit-year revenue: " + fmt(valuation.sales) + "<br>" + esc(valuation.basis)
        : "No valuation yet. Review defaults before use. Set method weights under Analysis → Valuation and leave unused models at 0%.") +
      '</p><button onclick="editVal()">Edit valuation inputs</button></article></div><div class="row"><small>Save an estimate before editing inputs to compare results later.</small><button class="primary" onclick="go(2)">Open analysis →</button></div>';
  if (step === 2) {
    w.innerHTML =
      '<div class="row"><small>Working estimate · Saved versions stay unchanged.</small><div>' +
      trial +
      ' <button onclick="go(3)">Compare versions →</button></div></div>';
    if (!x.ready && page >= 4) {
      $("analysis").hidden = true;
      w.innerHTML +=
        '<article><h2>Valuation inputs needed</h2><p>Enter financial projections and comparable company data.</p><button onclick="editVal()">Edit valuation inputs</button> <button onclick="go(2)">Back to overview</button></article>';
      return true;
    }
    return false;
  }
  if (step === 3)
    w.innerHTML =
      '<div class="row"><h1>Version history and changes</h1><div>' +
      trial +
      ' <button class="primary" onclick="go(4)">IC decision →</button></div></div>' +
      compareUI(x.history, snapshot());
  if (step === 4) {
    w.innerHTML = decisionUI(x);
    for (const key of ["title", "decision", "reason", "next"]) {
      const el = $("i" + key);
      el.value = x.draft[key] || "";
      el.oninput = () => {
        x.draft[key] = el.value;
        changed();
      };
    }
  }
  return true;
}
render();
