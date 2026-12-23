/* SludgeHammer Design Calculator (design.html): ABG and treatment zone sizing. */
{
  // ------------------------------------------------------------------
  // Defaults
  // DEF holds the starting inputs (project name starts blank, date fills in with today),
  // the ABG model table and all design constants (c).
  // ------------------------------------------------------------------
  const DEF = {
    p_name: "",
    p_date: "",
    app: "food",
    fmode: "known",
    est_use: "office",
    est_n: 0,
    est_gpd: 40,
    src: "lab",
    combine: true,
    gi_pump: 90,
    depthIn: 60,
    zv: {},
    typ: {
      res: { bod: 250, tss: 250, fog: 75, tkn: 70, alk: 250 },
      food: { bod: 1000, tss: 600, fog: 200, tkn: 100, alk: 250 },
      com: { bod: 300, tss: 300, fog: 50, tkn: 80, alk: 250 },
    },
    flow: 1500,
    alk: 400,
    bod_in: 500,
    bod_out: 60,
    tss_in: 300,
    tss_out: 60,
    fog_in: 150,
    fog_out: 25,
    tkn_in: 60,
    tkn_out: 10,
    tn_out: "", // no target unless the permit has one
    nit: true,
    den: false,
    fogon: true,
    gi_hours: 12,
    model: 0,
    sub: 60,
    alpha: 0.4,
    res: 10,
    // Each model's air source is a HiBlow blower (b, airflow from js/blower-data.js) or a typed name (s) and airflow (q)
    models: [{ n: "S-86", b: "HP-80", s: "", q: "", v: 1000, di: 36, cl: 8 }],
    cver: 5,
    c: {
      sote: 2.5, o2air: 0.01694, ofac: 1.5, nox: 4.6, nbio: 0.05, alkn: 7.14, alkmin: 50, yld: 0.5, solids: 3,
      hrt: 24, olr: 15, fogpre: 100, dref: 5, cscale: 0, giret: 2.5, gicap: 90, gidens: 7.6, gifrac: 25,
      cn: 4, dnr: 5, rmax: 4, o2cr: 2.86, alkr: 3.57, hpri: 24, hanox: 6, hclar: 4, gimin: 750, ststr: 25, alkcr: 50, loss: 0.5, sor: 1000,
    },
  };
  // Design settings the user can change (Reference > Design Settings)
  const CDEF = [
    ["hrt", "SludgeHammer Treatment Zone minimum retention", "h", "Zone sizing"],
    ["hpri", "Primary settling retention", "h", "Zone sizing"],
    ["ststr", "Septic tank BOD₅ removal at full retention", "% of influent BOD₅", "Treatment zone loading"],
    ["hanox", "Anoxic zone minimum retention", "h", "Zone sizing"],
    ["hclar", "Final clarifier retention", "h", "Zone sizing"],
    ["fogpre", "FOG level that triggers a grease interceptor", "mg/L", "Grease interceptor"],
    ["gimin", "Minimum grease interceptor size", "gal", "Grease interceptor"],
    ["gifrac", "Pump-out when grease and solids reach", "% of liquid volume", "Grease interceptor"],
    ["dnr", "Anoxic denitrification rate", "lb N/1,000 ft³·day", "Denitrification"],
    ["loss", "Air line and diffuser pressure loss", "psi", "Blower airflow"],
  ];
  // Fixed values, shown read-only under Reference > Fixed Values
  const FIXED = [
    ["ofac", "Carbonaceous oxygen demand", "lb O₂/lb BOD₅ applied", "Ten States Standards (2014) 92.331"],
    ["nox", "Nitrification oxygen demand", "lb O₂/lb TKN removed", "Ten States Standards (2014) 92.331"],
    ["olr", "Maximum organic loading", "lb BOD₅/1,000 ft³·day", "Ten States Standards (2014) 92.31"],
    ["sote", "SOTE per foot of submersion", "%/ft", "Wickham"],
    ["o2air", "Oxygen content of air", "lb O₂/ft³", "Wickham"],
    ["dref", "Reference depth for ABG floor coverage", "ft", "SludgeHammer rule, 1,000 gal at 5 ft"],
    ["nbio", "Nitrogen to new biomass", "lb N/lb BOD₅ removed in the treatment zone", "Typical"],
    ["alkn", "Alkalinity used by nitrification", "lb CaCO₃/lb N", "Stoichiometry"],
    ["alkmin", "Minimum residual alkalinity", "mg/L", "Typical"],
    ["cn", "Carbon needed for denitrification", "lb BOD/lb NO₃-N", "Typical"],
    ["rmax", "Maximum practical recirculation", "× design flow", "Typical"],
    ["o2cr", "Oxygen recovered by denitrification, not credited", "lb O₂/lb N", "Stoichiometry"],
    ["alkr", "Alkalinity recovered by denitrification", "lb CaCO₃/lb N", "Stoichiometry"],
    ["alkcr", "Share of denitrification alkalinity credited", "%", "Common design practice"],
    ["sor", "Final clarifier surface overflow limit", "GPD/ft² at peak hourly flow", "Ten States Standards (2014) 72.232"],
    ["giret", "Grease interceptor hydraulic retention", "h at peak hourly flow", "Older UPC Appendix H, commercial kitchen"],
    ["gicap", "Grease interceptor FOG capture", "%", "Typical"],
    ["gidens", "Density of captured grease", "lb/gal", "Typical"],
    ["yld", "Sludge yield", "lb TSS/lb BOD removed", "Typical"],
    ["solids", "Settled sludge solids", "%", "Typical"],
  ];
  // Usual range of each entry: input, name, unit, low, high. Outside it, a design note asks for a check.
  const USUAL = [
    ["flow", "design flow", "GPD", 50, 100000],
    ["alk", "influent alkalinity", "mg/L", 0, 1000],
    ["bod_in", "influent BOD₅", "mg/L", 50, 5000],
    ["tss_in", "influent TSS", "mg/L", 0, 5000],
    ["fog_in", "influent FOG", "mg/L", 0, 2000],
    ["tkn_in", "influent TKN", "mg/L", 0, 500],
    ["depthIn", "liquid depth", "in", 0, 144],
    ["res", "oxygen design reserve", "%", 0, 100],
    ["gi_pump", "grease interceptor pump-out interval", "days", 0, 365],
  ];
  // Application types and typical flow-estimating rates (GPD per unit)
  const APPS = {
    res1: "Residential, single home",
    resm: "Residential, multi-family / community",
    food: "Commercial, food service",
    com: "Commercial, other",
  };
  const USES = {
    office: ["Office", "employee", 15],
    retail: ["Retail store", "employee", 15],
    school: ["School with cafeteria", "student", 15],
    church: ["Church", "seat", 5],
    camp: ["Campground / RV park", "site", 100],
    motel: ["Motel / hotel", "room", 100],
    factory: ["Factory, no showers", "employee per shift", 25],
    other: ["Other", "unit", 50],
  };
  const TYPN = { res: "Residential", food: "Commercial, food service", com: "Commercial, other" };
  const tkey = (a) => (a === "food" ? "food" : a === "com" ? "com" : "res");
  function estUnit() {
    return S.app === "food" ? "seat" : S.app === "com" ? (USES[S.est_use] || USES.other)[1] : "bedroom";
  }
  function estDefault() {
    return S.app === "food" ? 40 : S.app === "com" ? (USES[S.est_use] || USES.other)[2] : 125;
  }
  const plural = (u) => (u.endsWith(" per shift") ? u.replace("employee", "employees") : u + "s");
  const IDS = [
    "p_name", "p_date", "flow", "est_n", "est_gpd", "alk", "bod_in", "bod_out", "tss_in", "tss_out", "fog_in",
    "fog_out", "tkn_in", "tkn_out", "tn_out", "gi_hours", "gi_pump", "depthIn", "res",
  ];
  // Job inputs that start at an example value. Each stays marked as an example until it is changed or the user
  // says it's right. Any left in use are named before the PDF or summary goes out, and on both of them.
  const EX_KEYS = [
    "app", "flow", "est_n", "alk", "bod_in", "bod_out", "tss_in", "tss_out", "fog_in", "fog_out", "tkn_in", "tkn_out",
    "model", "depthIn", "gi_hours", "gi_pump",
  ];
  // What the results have been checked against so far. Update it when an outside design is added to the tests.
  const CHECKED_NOTE = "These results have not been checked against an outside design yet.";
  // Oxygen is on daily loads by decision. Ten States Standards (2014) 92.331 uses design peak hourly BOD₅.
  const BASIS_NOTE =
    "Oxygen demand is based on daily average BOD₅ and TKN loads. Ten States Standards section 92.331 uses the design peak hourly BOD₅, so check which basis the reviewing agency wants.";
  // Reads a typed number box. Blank or unreadable gives "".
  const readBox = (el) => Calc.readEntry(el.value, el.dataset.unit);
  const entry = (t) => {
    const n = readBox(t);
    return Number.isFinite(n) ? n : "";
  };
  const K = 8.34e-6,
    LPCF = 28.3168466,
    GPCF = 7.48052,
    PSI_IN = 0.0361, // psi per inch of water
    KPA = 6.894757; // kPa per psi
  const { BLOWERS, blowerFlow } = window.HiBlow;
  const blowerOf = (m) => BLOWERS.find((b) => b.id === m.b);
  const airName = (m) => (m.b ? "HiBlow " + m.b : String(m.s || "").trim() || "other air source");
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const f = (v, d = 0) =>
    isFinite(v) ? v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "–";
  let S;
  // While a box is being typed in, new design notes wait until it's left, so a half-typed number
  // doesn't flash a message. Notes that clear go away right away.
  let typing = false;
  let shownNotes = [];
  const isBlank = (v) => String(v ?? "").trim() === "";
  const clone = (o) => JSON.parse(JSON.stringify(o));
  // ------------------------------------------------------------------
  // Saved inputs
  // Inputs are kept in the browser (localStorage) between visits.
  // Older saved data is migrated to the current design basis.
  // ------------------------------------------------------------------
  function load(text) {
    try {
      const t = text || localStorage.getItem("shcalc1");
      if (t) {
        const o = JSON.parse(t);
        S = Object.assign(clone(DEF), o);
        S.c = Object.assign(clone(DEF.c), o.c || {});
        for (const [k] of FIXED) S.c[k] = DEF.c[k];
        S.c.cscale = 0;
        S.typ = clone(DEF.typ); // typical strengths are fixed
        S.zv = Object.assign({}, o.zv || {});
        // Convert dates saved in the old day-month-year format to US format
        if (/^\d{1,2} [A-Za-z]{3} \d{4}$/.test(S.p_date || "")) {
          const d = new Date(S.p_date);
          if (!isNaN(d)) S.p_date = d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
        }
        if (!(o.cver >= 2)) {
          S.c.ofac = 1.5;
          S.c.nox = 4.6;
          S.c.olr = 15;
        }
        if (!(o.cver >= 3)) {
          S.res = 10;
          if (S.app !== "food" && S.app !== "com" && +S.est_gpd === 150) S.est_gpd = 125;
        }
        // A 0 zone volume used to mean the recommended size. Now it removes the zone, so old zeros are cleared.
        if (!(o.cver >= 4)) for (const k of Object.keys(S.zv)) if (!(+S.zv[k] > 0)) delete S.zv[k];
        for (const m of S.models) {
          // Air sources used to be typed. A HiBlow model at its rated airflow now uses HiBlow's curve.
          // Any other name or airflow is kept as typed.
          if (!(o.cver >= 5)) {
            const b = BLOWERS.find((x) => x.rated && +m.q === x.rated[1] && new RegExp(`\\b${x.id}A?\\b`, "i").test(m.s));
            m.b = b ? b.id : "";
            if (b) m.s = m.q = "";
          }
          if (m.v === undefined) m.v = 1000;
          if (m.di === undefined) m.di = m.n === "S-86" || m.d === undefined || m.d === 4 ? 36 : m.d * 12;
          if (m.cl === undefined) m.cl = 8;
          delete m.d;
        }
        S.cver = DEF.cver;
        if (o.depthIn === undefined && o.depth) S.depthIn = Math.round(o.depth * 12);
        // Saved before example marking: anything still at its starting value counts as an example
        S.ex = Array.isArray(o.ex) ? o.ex.filter((k) => EX_KEYS.includes(k)) : EX_KEYS.filter((k) => String(S[k]) === String(DEF[k]));
        return;
      }
    } catch (e) {}
    startOver();
  }
  function startOver() {
    S = clone(DEF);
    S.ex = EX_KEYS.slice();
  }
  function save() {
    try {
      localStorage.setItem("shcalc1", JSON.stringify(S));
    } catch (e) {}
  }

  // The job that was open before Reset, kept until the next reset so it can be brought back at any time
  const LAST_KEY = "shcalc1.last";
  let lastJob = null;
  function setLastJob(text) {
    lastJob = text;
    try {
      if (text) localStorage.setItem(LAST_KEY, text);
      else localStorage.removeItem(LAST_KEY);
    } catch (e) {}
    $("backBtn").hidden = !text;
  }
  // True when nothing differs from the starting example. Values worked out by the page don't count.
  function isStart() {
    const key = (o) =>
      JSON.stringify(
        Object.keys(DEF)
          .concat("ex", "p_name")
          .filter((k) => !["depth", "sub", "alpha", "p_date"].includes(k))
          .map((k) => o[k] ?? ""),
      );
    return key(S) === key(Object.assign(clone(DEF), { ex: EX_KEYS }));
  }
  // Swaps the open job with the one from before Reset, so neither is lost
  function bringBack() {
    const now = isStart() ? null : JSON.stringify(S);
    load(lastJob);
    setLastJob(now);
    renderForm();
    update();
    save();
  }

  // ------------------------------------------------------------------
  // Form setup: fills every input from the current state
  // ------------------------------------------------------------------
  // Typical wastewater strengths (fixed), used when "Typical for application" is selected
  function typRows() {
    return Object.keys(TYPN).map((k) => {
      const t = DEF.typ[k];
      return [
        `Typical strength, ${TYPN[k].toLowerCase()}`,
        `${f(t.bod)} / ${f(t.tss)} / ${f(t.fog)} / ${f(t.tkn)} / ${f(t.alk)}`,
        "BOD₅ / TSS / FOG / TKN / alkalinity, mg/L",
        "Typical raw wastewater",
      ];
    });
  }

  function today() {
    const d = new Date();
    return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  }

  function renderForm() {
    for (const id of IDS) $(id).value = S[id];
    if (!S.p_date) $("p_date").value = today();
    $("nit").checked = !!(S.nit || S.den);
    $("nit").disabled = !!S.den;
    $("den").checked = !!S.den;
    $("combine").checked = S.combine !== false;
    $("fogon").checked = !!S.fogon;
    $("app").value = S.app;
    $("fm_" + S.fmode).checked = true;
    $("src_" + S.src).checked = true;
    $("est_use").innerHTML = Object.entries(USES)
      .map(([k, v]) => `<option value="${k}">${v[0]} (${v[2]} GPD per ${v[1]})</option>`)
      .join("");
    $("est_use").value = S.est_use;
    renderModels();
    $("fixedtab").innerHTML =
      FIXED.map(
        ([k, l, u, s]) => `<tr><td>${l}</td><td class="r num">${S.c[k]}</td><td>${u}</td><td class="mute">${s}</td></tr>`,
      ).join("") +
      typRows()
        .map(([l, v, u, s]) => `<tr><td>${l}</td><td class="r num">${v}</td><td>${u}</td><td class="mute">${s}</td></tr>`)
        .join("");
    $("consts").innerHTML = CDEF.map(
      ([k, l, u, s]) =>
        `<label class="ci" for="c_${k}"><span>${l}<small>${u} · ${s}</small></span><input type="text" inputmode="decimal" id="c_${k}" data-c="${k}" data-unit="${u.split(" ")[0]}" value="${S.c[k]}"></label>`,
    ).join("");
  }
  function renderModels() {
    if (S.model >= S.models.length) S.model = 0;
    $("model").innerHTML = S.models.map((m, i) => `<option value="${i}">${esc(m.n)}</option>`).join("");
    $("model").value = S.model;
    const m0 = S.models[S.model];
    $("air").innerHTML = airOptions(m0);
    $("models").innerHTML = S.models
      .map((m, i) => {
        const num = (k, unit, label) =>
          `<td><input id="m_${k}${i}" type="text" inputmode="decimal" data-m="${i}" data-k="${k}" data-unit="${unit}" value="${m[k]}" aria-label="${label}"></td>`;
        const air = `<select id="m_b${i}" data-air="${i}" aria-label="Air source">${airOptions(m)}</select>${m.b ? "" : `<input id="m_s${i}" data-m="${i}" data-k="s" value="${esc(m.s)}" placeholder="Name" aria-label="Air source name" style="margin-top: 6px">`}`;
        return `<tr><td><input id="m_n${i}" data-m="${i}" data-k="n" value="${esc(m.n)}" aria-label="Model name"></td><td>${air}</td>${
          m.b ? `<td class="r num" id="m_qa${i}"></td>` : num("q", "L/min", "Airflow at operating pressure, L/min")
        }${num("v", "gal", "Treatment zone gallons per unit at reference depth")}${num("di", "in", "Minimum liquid depth, in")}${num("cl", "in", "Diffuser height off floor, in")}<td>${S.models.length > 1 ? `<button type="button" data-del="${i}" aria-label="Remove model">Remove</button>` : ""}</td></tr>`;
      })
      .join("");
  }
  function airOptions(m) {
    return (
      BLOWERS.map((b) => `<option value="${b.id}"${b.id === m.b ? " selected" : ""}>HiBlow ${b.id}</option>`).join("") +
      `<option value=""${m.b ? "" : " selected"}>Other, type the airflow</option>`
    );
  }
  // Air pressure at the blower for a model at the entered depth, and the airflow it gives there
  function airAt(m) {
    const sub = Math.max(0, (+S.depthIn || 0) - (+m.cl || 0)),
      psi = sub * PSI_IN + (+S.c.loss || 0),
      b = blowerOf(m);
    return { psi, max: b ? b.max / KPA : NaN, lpm: b ? blowerFlow(b, psi * KPA) : +m.q > 0 ? +m.q : NaN };
  }

  // ------------------------------------------------------------------
  // Design calculation
  // Returns an object (r) with every intermediate and final result.
  // Units: flow in GPD, concentrations in mg/L, loads in lb/day.
  // lb/day = GPD x mg/L x 8.34e-6
  // ------------------------------------------------------------------
  // What a removed zone means for the design
  const CUT_TEXT = {
    gi: "No grease is removed ahead of the treatment zone.",
    pri: "No BOD₅ removal is counted ahead of the treatment zone, so the airflow is sized for the full load. If the site already has a septic tank, enter its volume.",
    pa: "No denitrification or BOD₅ removal ahead of the treatment zone is counted, so the airflow is sized for the full load. If the site already has a septic tank, enter its volume.",
    anox: "No denitrification is counted.",
    clar: "Solids have to be settled or filtered another way before discharge.",
  };
  const denText = (r) => (r.denOn ? "Yes" : S.den ? "No, anoxic zone removed" : "No");
  const offText = (z) => (z.cut ? "Removed" : "Not required");
  // A design volume of 0 takes the zone out of the system. A blank uses the recommended volume.
  const isCut = (k) => k !== "sh" && String(S.zv[k] ?? "").trim() !== "" && +S.zv[k] === 0;
  function calc() {
    const c = S.c,
      Q = Math.max(0, +S.flow || 0),
      L = (x) => Q * Math.max(0, +x || 0) * K;
    const r = {};
    for (const p of ["bod", "tss", "fog", "tkn"]) {
      r[p + "In"] = L(S[p + "_in"]);
      r[p + "Out"] = L(S[p + "_out"]);
      r[p + "Rem"] = Math.max(0, r[p + "In"] - r[p + "Out"]);
      r[p + "Pct"] = +S[p + "_in"] > 0 ? Math.max(0, 1 - +S[p + "_out"] / +S[p + "_in"]) : 0;
    }
    // Oxygen demand: carbonaceous on BOD applied
    // BOD reaching the treatment zone after the septic tank
    // Without the settling tank, none of that removal is counted
    const one = S.den && S.combine;
    r.priCut = isCut(one ? "pa" : "pri");
    // An undersized tank gets the removal in proportion to its retention, so 6 h of the usual 24 h counts a quarter.
    // Real settling removes most of its BOD early, so this errs low. Recirculation isn't counted against the retention.
    const vSettle = (Q * c.hpri) / 24,
      vFront = +S.zv[one ? "pa" : "pri"];
    r.priShare = r.priCut ? 0 : vFront > 0 && vSettle > 0 ? Math.min(1, vFront / vSettle) : 1;
    r.ststr = Math.min(100, Math.max(0, +c.ststr || 0)) * r.priShare;
    r.bodSH = r.bodIn * (1 - r.ststr / 100);
    // Denitrification needs its anoxic zone
    r.denOn = !!S.den && !isCut(one ? "pa" : "anox");
    r.o2c = r.bodSH * c.ofac;

    // Nitrogen: N taken up by new biomass, N nitrified, effluent TKN,
    // and (if denitrifying) the recirculation needed to meet the TN target
    // using the anoxic recycle balance: NO3 out = NO3 produced / (1 + R)
    // Only BOD removed in the treatment zone grows biomass there. The septic tank's share is already gone.
    r.bodZone = Math.max(0, r.bodSH - r.bodOut);
    r.nBio = r.bodZone * c.nbio;
    const nitOn = !!(S.nit || S.den);
    r.nitOn = nitOn;
    r.nOx = nitOn ? Math.max(0, r.tknRem - r.nBio) : 0;
    const QK = Q * K,
      nBioC = QK > 0 ? r.nBio / QK : 0;
    r.tknEff = nitOn ? Math.max(0, Math.min(+S.tkn_out, +S.tkn_in - nBioC)) : Math.max(0, +S.tkn_in - nBioC);
    r.no3Prod = QK > 0 ? r.nOx / QK : 0;
    r.no3Allow = +S.tn_out - r.tknEff;
    r.R = 0;
    r.no3Eff = r.no3Prod;
    r.denFeasible = true;
    if (r.denOn && r.no3Prod > 0) {
      if (r.no3Allow <= 0) {
        r.denFeasible = false;
        r.R = NaN;
        r.no3Eff = r.no3Prod;
      } else if (r.no3Allow < r.no3Prod) {
        r.R = r.no3Prod / r.no3Allow - 1;
        r.no3Eff = r.no3Allow;
      }
    }
    r.nDen = r.denOn && isFinite(r.R) ? (r.no3Prod - r.no3Eff) * QK : 0;
    r.recGpd = isFinite(r.R) ? r.R * Q : NaN;
    r.tnIn = r.tknIn;
    r.carbReq = r.nDen * c.cn;
    // In a combined tank the raw wastewater is the carbon source. A separate anoxic zone comes after the septic tank.
    r.carbAv = one ? r.bodIn : r.bodSH;
    r.vAnoxRate = r.denOn && c.dnr > 0 ? (r.nDen / (c.dnr / 1000)) * GPCF : 0;
    r.vAnoxHrt = r.denOn ? (Q * c.hanox) / 24 : 0;
    r.vAnox = Math.max(r.vAnoxRate, r.vAnoxHrt);
    // An anoxic zone entered smaller than needed removes only what its volume can
    const vAn = +S.zv[one ? "pa" : "anox"];
    r.denCap = vAn > 0 ? (vAn / GPCF / 1000) * c.dnr : Infinity;
    r.nDone = Math.min(r.nDen, r.denCap);
    r.denShort = r.nDone < r.nDen - 1e-9;
    if (r.denShort) r.no3Eff = r.no3Prod - r.nDone / QK;
    r.tnPred = r.tknEff + r.no3Eff;
    r.o2cred = r.nDone * c.o2cr;
    r.alkRec = QK > 0 ? (r.nDone * c.alkr) / QK : 0;
    r.o2n = nitOn ? r.tknRem * c.nox : 0;
    r.o2base = r.o2c + r.o2n;
    r.o2res = r.o2base * (Math.max(0, +S.res || 0) / 100);
    r.o2tot = r.o2base + r.o2res;
    r.sote = (+S.sub / 12) * (c.sote / 100);
    r.stdCfm = 1440 * c.o2air * r.sote;
    r.actCfm = r.stdCfm * +S.alpha;
    r.cfm = r.actCfm > 0 ? r.o2tot / r.actCfm : NaN;
    r.lpm = r.cfm * LPCF;
    const m = S.models[S.model] || S.models[0];
    r.m = m;
    // Airflow per unit, q in L/min, at the operating pressure
    r.air = airAt(m);
    r.q = r.air.lpm;
    r.n = r.q > 0 && isFinite(r.lpm) ? Math.max(1, Math.ceil(r.lpm / r.q - 1e-9)) : NaN;
    // Alkalinity: used by nitrification, part of it recovered by denitrification
    r.alkUse = Q > 0 ? (r.nOx * c.alkn) / (Q * K) : 0;
    r.alkCred = (r.alkRec || 0) * (Math.min(100, Math.max(0, +c.alkcr || 0)) / 100);
    r.alkRes = +S.alk - r.alkUse + r.alkCred;
    r.sludgeLb = r.bodRem * c.yld + r.tssRem;
    r.sludgeGal = r.sludgeLb / ((8.34 * c.solids) / 100);
    r.vHrt = (Q * c.hrt) / 24;
    r.vOlr = c.olr > 0 ? (r.bodSH / (c.olr / 1000)) * GPCF : 0;
    r.vol = Math.max(r.vHrt, r.vOlr);
    r.gov = r.vOlr > r.vHrt ? "organic loading" : "retention time";
    r.hrtAct = Q > 0 ? (r.vol / Q) * 24 : 0;
    // ABG count: larger of the oxygen count and the floor-coverage count.
    // Floor coverage: each ABG covers the floor of its rated zone volume
    // at the reference depth (S-86: 1,000 gal at 5 ft = 26.7 ft2).
    r.nO2 = r.n;
    r.volSHrec = Math.ceil(r.vol / 10) * 10;
    r.volSH = +S.zv.sh > 0 ? +S.zv.sh : r.volSHrec;
    const D = +S.depth || 0;
    r.depth = D;
    r.floorA = D > 0 ? r.volSH / GPCF / D : NaN;
    r.covA = +m.v > 0 && c.dref > 0 && D > 0 ? (m.v / GPCF / c.dref) * Math.pow(D / c.dref, c.cscale) : NaN;
    r.nVol =
      isFinite(r.floorA) && isFinite(r.covA) && r.covA > 0 ? Math.max(1, Math.ceil(r.floorA / r.covA - 1e-9)) : 1;
    r.nVolExact = isFinite(r.floorA) && isFinite(r.covA) && r.covA > 0 ? r.floorA / r.covA : NaN;
    if (isFinite(r.n)) r.n = Math.max(r.nO2, r.nVol);
    r.nGov = r.nVol > r.nO2 ? "floor coverage" : "oxygen demand";
    r.lpmProv = r.n * r.q;
    r.o2sup = (r.lpmProv / LPCF) * r.actCfm;
    r.margin = r.o2sup - r.o2tot;
    // Grease interceptor: larger of hydraulic retention on the peak
    // hourly flow and grease storage between pump-outs (25% rule)
    r.giHrsBad = !(+S.gi_hours >= 1 && +S.gi_hours <= 24);
    r.giPumpBad = !(+S.gi_pump >= 1);
    const hrs = r.giHrsBad ? 24 : +S.gi_hours,
      pump = r.giPumpBad ? 90 : +S.gi_pump;
    r.giHrs = hrs;
    r.giPump = pump;
    r.giPeak = Q / hrs;
    r.giHyd = r.giPeak * c.giret;
    r.giFog = (r.fogIn * c.gicap) / 100;
    r.giGrease = c.gidens > 0 ? (r.giFog * pump) / c.gidens : 0;
    r.giStor = c.gifrac > 0 ? r.giGrease / (c.gifrac / 100) : 0;
    r.giCalc = Math.max(r.giHyd, r.giStor);
    r.giNeed = !!S.fogon && +S.fog_in > c.fogpre;
    r.giVol = Math.max(r.giCalc, c.gimin);
    r.giGov = r.giCalc < c.gimin ? "minimum size" : r.giStor > r.giHyd ? "grease storage" : "hydraulic retention";
    // Treatment train, in flow order. Each zone has a recommended volume,
    // a description (d) and detail rows (kv) for the zone card.
    const up = (v) => Math.ceil(v / 10) * 10,
      z = [];
    const gpm = isFinite(r.recGpd) ? r.recGpd / 1440 : NaN;
    if (S.fogon)
      z.push(
        r.giNeed
          ? {
              k: "gi",
              n: "Grease Interceptor",
              v: up(r.giVol),
              d: `Larger of hydraulic ${f(r.giHyd)} gal (${f(r.giPeak)} GPH × ${c.giret} h) and grease storage ${f(r.giStor)} gal (${f(r.giFog, 2)} lb FOG/day × ${pump} days ÷ ${c.gidens} lb/gal ÷ ${c.gifrac}%).`,
              kv: [
                ["Sized by", r.giGov],
                ["Hydraulic retention", `${f(r.giHyd)} gal`],
                ["Grease storage", `${f(r.giStor)} gal`],
                ["FOG captured", `${f(r.giFog, 2)} lb/day`],
                ["Pump-out interval", `${pump} days`],
                ["Minimum size", `${f(c.gimin)} gal`],
              ],
            }
          : {
              k: "gi",
              n: "Grease Interceptor",
              v: 0,
              off: true,
              d: `Not required. Influent FOG ${f(+S.fog_in)} mg/L is at or below ${f(c.fogpre)} mg/L.`,
              kv: [],
            },
      );
    // Primary settling and anoxic zone can share one tank (recirculation
    // returns to the septic tank). Size it for whichever need is larger.
    if (S.den && S.combine) {
      const vPri = (Q * c.hpri) / 24;
      z.push({
        k: "pa",
        n: "Primary / Anoxic Zone",
        v: up(Math.max(vPri, r.vAnox)),
        d: `Settling and denitrification in one tank. Larger of ${c.hpri} h settling retention (${f(vPri)} gal) and anoxic requirement (${f(r.vAnox)} gal). Recirculation ${isFinite(gpm) ? f(gpm, 1) + " GPM (" + f(r.R, 1) + " × flow) from SludgeHammer Treatment Zone" : "not feasible, check TN target"}`,
        kv: [
          ["Sized by", vPri >= r.vAnox ? "settling" : "denitrification"],
          ["Settling volume", `${f(vPri)} gal`],
          ["Anoxic volume needed", `${f(r.vAnox)} gal`],
          ["Recirculation", isFinite(gpm) ? `${f(gpm, 1)} GPM, ${f(r.R, 1)}× flow` : "not feasible"],
          ["Flow with recirculation", isFinite(r.R) ? `${f(Q * (1 + r.R))} GPD` : "–"],
          ["Nitrate removed", `${f(r.nDone, 2)} lb N/day`],
          ["Carbon needed / available", `${f(r.carbReq, 2)} / ${f(r.carbAv, 2)} lb BOD₅/day`],
          ["Predicted effluent TN", `${f(r.tnPred, 1)} mg/L`],
        ],
      });
    } else
      z.push({
        k: "pri",
        n: "Primary Settling (Septic)",
        v: up((Q * c.hpri) / 24),
        d: `${c.hpri} h retention on design flow. Settles solids ahead of treatment.`,
        kv: [
          ["Retention", `${c.hpri} h at design flow`],
          ["Purpose", "Settles solids and scum ahead of treatment"],
        ],
      });
    if (S.den && !S.combine)
      z.push({
        k: "anox",
        n: "Anoxic Zone",
        v: up(r.vAnox),
        d: `Larger of ${c.hanox} h retention (${f(r.vAnoxHrt)} gal) and denitrification rate (${f(r.vAnoxRate)} gal). Recirculation ${isFinite(gpm) ? f(gpm, 1) + " GPM (" + f(r.R, 1) + " × flow) from SludgeHammer Treatment Zone" : "not feasible, check TN target"}`,
        kv: [
          ["Recirculation", isFinite(gpm) ? `${f(gpm, 1)} GPM, ${f(r.R, 1)}× flow` : "not feasible"],
          ["Nitrate removed", `${f(r.nDone, 2)} lb N/day`],
          ["Carbon needed / available", `${f(r.carbReq, 2)} / ${f(r.carbAv, 2)} lb BOD₅/day`],
          ["Predicted effluent TN", `${f(r.tnPred, 1)} mg/L`],
          [`By ${c.hanox} h retention`, `${f(r.vAnoxHrt)} gal`],
          ["By denitrification rate", `${f(r.vAnoxRate)} gal`],
        ],
      });
    z.push({
      k: "sh",
      n: "SludgeHammer Treatment Zone (ABG)",
      v: r.volSHrec,
      x: "sh",
      d: `Sized by ${r.gov}. ${isFinite(r.n) ? r.n : "–"} × ${r.m.n} supplying ${f(r.lpmProv / LPCF, 1)} CFM.`,
      kv: [
        ["ABG units", `${isFinite(r.n) ? r.n : "–"} × ${r.m.n} (${airName(r.m)})`],
        ["ABG count governed by", isFinite(r.nO2) ? r.nGov : "check inputs"],
        ["Units for oxygen / floor", isFinite(r.nO2) ? `${r.nO2} / ${r.nVol}` : "–"],
        ["Air pressure at the blower", `${f(r.air.psi, 2)} psi`],
        ["Airflow per ABG", `${f(r.q, 1)} L/min`],
        ["Liquid depth / floor area", `${f(+S.depthIn)} in / ${f(r.floorA)} ft²`],
        ["Floor covered per ABG", `${f(r.covA, 1)} ft²`],
        ["Required airflow", `${f(r.cfm, 1)} CFM`],
        ["Supplied airflow", `${f(r.lpmProv / LPCF, 1)} CFM`],
        ["Volume sized by", r.gov],
        ["Oxygen demand", `${f(r.o2tot, 1)} lb O₂/day`],
        ["Oxygen balance", `${r.margin >= 0 ? "+" : ""}${f(r.margin, 1)} lb O₂/day`],
      ],
    });
    z.push({
      k: "clar",
      n: "Final Clarifier",
      v: up((Q * c.hclar) / 24),
      d: `${c.hclar} h retention on design flow before discharge`,
      kv: [
        ["Retention", `${c.hclar} h at design flow`],
        ["Purpose", "Settles remaining solids before discharge"],
      ],
    });
    // Apply any design volumes entered under Zone Volumes and work out
    // what the change does to retention, loading and capacity
    for (const q of z) {
      if (q.off) continue;
      q.rec = q.v;
      if (isCut(q.k)) {
        q.cut = q.off = true;
        q.v = 0;
        q.kv = [];
        q.d = CUT_TEXT[q.k];
        continue;
      }
      const ov = +S.zv[q.k];
      if (ov > 0) {
        q.v = ov;
        q.adj = true;
      }
      q.hrt = Q > 0 ? (q.v / Q) * 24 : 0;
      q.low = q.v < q.rec - 1e-9;
      if (q.k === "clar" && D > 0) {
        r.clarA = q.v / GPCF / D;
        r.sor = Q / r.clarA;
        q.kv.push(
          ["Overflow rate at design flow", `${f(r.sor)} GPD/ft²`],
          [`Peak flow at ${f(c.sor)} GPD/ft²`, `${f(c.sor / r.sor, 1)}× design flow`],
        );
      }
      if (q.k === "gi") {
        q.pumpDays = r.giFog > 0 ? (q.v * (c.gifrac / 100) * c.gidens) / r.giFog : Infinity;
        q.hydH = r.giPeak > 0 ? q.v / r.giPeak : 0;
        q.hrt = q.hydH;
        if (q.adj)
          q.kv.unshift(
            ["Design volume", `${f(q.v)} gal, recommended ${f(q.rec)}`],
            ["Pump-out needed every", isFinite(q.pumpDays) ? `${f(Math.floor(q.pumpDays))} days` : "–"],
            ["Hydraulic retention at peak", `${f(q.hydH, 1)} h`],
          );
      } else if (q.k === "anox" || q.k === "pa") {
        q.cap = (q.v / GPCF / 1000) * c.dnr;
        if (q.adj)
          q.kv.unshift(
            ["Design volume", `${f(q.v)} gal, recommended ${f(q.rec)}`],
            ["Denitrification capacity", `${f(q.cap, 2)} of ${f(r.nDen, 2)} lb N/day needed`],
            ["Design retention", `${f(q.hrt, 1)} h`],
          );
      } else if (q.k === "sh") {
        q.olr = q.v > 0 ? r.bodSH / (q.v / GPCF / 1000) : 0;
        q.kv.push(["Design retention", `${f(q.hrt, 1)} h`], ["Organic loading", `${f(q.olr, 1)} lb BOD₅/1,000 ft³·day`]);
        if (q.adj) q.kv.unshift(["Design volume", `${f(q.v)} gal, recommended ${f(q.rec)}`]);
      } else if (q.adj)
        q.kv.unshift(["Design volume", `${f(q.v)} gal, recommended ${f(q.rec)}`], ["Design retention", `${f(q.hrt, 1)} h`]);
      if (q.adj) q.d = `Design volume ${f(q.v)} gal (recommended ${f(q.rec)} gal). ` + q.d;
    }
    r.zones = z;
    r.volTot = z.reduce((a, b) => a + (b.off ? 0 : b.v), 0);
    r.hrtTot = Q > 0 ? (r.volTot / Q) * 24 : 0;
    r.hrtSH = Q > 0 ? (r.volSH / Q) * 24 : 0;
    return r;
  }

  // Wastewater correction (alpha), fixed for all applications
  const ALPHA = 0.4;
  // ------------------------------------------------------------------
  // sync(): derived inputs (diffuser submersion, estimated flow,
  // typical strengths) and show/hide of input sections
  // ------------------------------------------------------------------
  function sync() {
    $("combinebox").hidden = !S.den;
    S.alpha = ALPHA;
    {
      const m = S.models[S.model] || S.models[0];
      S.depth = (+S.depthIn || 0) / 12;
      S.sub = Math.max(0, (+S.depthIn || 0) - (+m.cl || 0));
      const known = S.depthIn !== "" && m.cl !== "";
      $("subcalc").textContent = !known ? "" : `Diffuser submersion is ${f(+S.depthIn)} in liquid depth less ${f(+m.cl)} in diffuser height = ${f(S.sub)} in.`;
      const a = airAt(m);
      if (known && a.lpm > 0)
        $("subcalc").textContent += m.b
          ? ` With the pressure loss, the blower works at ${f(a.psi, 2)} psi and gives ${f(a.lpm, 1)} L/min.`
          : ` With the pressure loss, the blower works at ${f(a.psi, 2)} psi.`;
      S.models.forEach((x, i) => {
        const e = $("m_qa" + i);
        if (e) e.textContent = f(airAt(x).lpm, 1);
      });
    }
    if (S.fmode === "est") {
      S.flow = +S.est_n > 0 && +S.est_gpd > 0 ? Math.round(S.est_n * S.est_gpd) : "";
      $("flow").value = S.flow;
    }
    if (S.src === "typ") {
      const t = S.typ[tkey(S.app)];
      for (const p of ["bod", "tss", "fog", "tkn"]) {
        S[p + "_in"] = t[p];
        $(p + "_in").value = t[p];
      }
      S.alk = t.alk;
      $("alk").value = t.alk;
    }
    const est = S.fmode === "est",
      u = estUnit();
    $("estbox").hidden = !est;
    $("usebox").hidden = S.app !== "com";
    $("flow").disabled = est;
    $("est_nl").textContent =
      u === "seat" && S.app === "food"
        ? "Seats"
        : u === "bedroom"
          ? S.app === "resm"
            ? "Total bedrooms"
            : "Bedrooms"
          : plural(u).replace(/^./, (x) => x.toUpperCase());
    $("est_gl").textContent = `GPD per ${u}`;
    $("estcalc").textContent = S.flow === "" ? "" : `${f(+S.est_n)} ${plural(u)} × ${f(+S.est_gpd)} GPD = ${f(S.flow)} GPD`;
    for (const p of ["bod", "tss", "fog"]) $(p + "_in").disabled = S.src === "typ";
    $("alk").disabled = S.src === "typ";
    $("infnote").textContent =
      S.src === "typ"
        ? `Typical values for ${TYPN[tkey(S.app)].toLowerCase()}. Switch to Sampled if you have test results.`
        : "Enter your wastewater sampling results.";
    const food = S.app === "food";
    $("fognote").textContent = food ? "On by default for food service." : "Optional for this application.";
  }
  // ------------------------------------------------------------------
  // update(): recalculates and redraws every result on the page.
  // Runs on every input change.
  // ------------------------------------------------------------------
  function update() {
    sync();
    const r = calc(),
      c = S.c;
    const w = [];
    // check() is for a note the reader has to act on. Any of these changes the status to "Check the design notes".
    let odd = false;
    const check = (t) => {
      odd = true;
      w.push(t);
    };
    // need() is for inputs the design can't do without. There are no results until they're filled in, and
    // the PDF and the summary stop too. id is the box the message goes under, and each box gets one message.
    let bad = false;
    const near = [];
    const need = (t, id) => {
      if (id && near.some((x) => x.id === id)) return;
      if (!bad) r.need = t;
      bad = true;
      w.push(t);
      if (id) near.push({ id, t, bad: true });
    };
    for (const el of document.querySelectorAll('input[inputmode="decimal"]')) {
      const unread = el.value.trim() !== "" && !Number.isFinite(readBox(el));
      const show = unread && !el.disabled && !el.closest("[hidden]") && !(typing && el === document.activeElement);
      if (show) need(`${fieldName(el)} isn't a number. Type it${el.dataset.unit ? " in " + el.dataset.unit : ""}, like 1200 or 1,200.`, el.id);
    }
    if (!(+S.flow > 0)) {
      if (S.fmode !== "est") need("Enter a design flow.", "flow");
      else if (!(+S.est_n > 0)) need(`Enter the number of ${plural(estUnit())}.`, "est_n");
      else need(`Enter the GPD per ${estUnit()}.`, "est_gpd");
    }
    // A blank strength would be counted as zero and lower the airflow
    const blank = (k) => isBlank(S[k]);
    if (!(+S.bod_in > 0)) {
      need("Enter the influent BOD₅.", "bod_in");
    }
    if (r.nitOn && blank("tkn_in")) {
      need("Enter the influent TKN, or turn off nitrification.", "tkn_in");
    }
    // A blank TSS would leave its sludge out, and a blank alkalinity would read as none
    if (blank("tss_in")) need("Enter the influent TSS.", "tss_in");
    if (r.nitOn && blank("alk")) need("Enter the influent alkalinity, or turn off nitrification.", "alk");
    if (S.den && !(+S.tn_out > 0)) need("Enter the total N target, or turn off denitrification.", "tn_out");
    if (S.fogon && blank("fog_in")) {
      need("Enter the influent FOG, or turn off the grease interceptor.", "fog_in");
    }
    if (!(+S.depthIn > 0)) {
      need("Enter the liquid depth.", "depthIn");
    }
    if (blank("res")) {
      need("Enter the oxygen design reserve, or 0 for none.", "res");
    }
    const mi = S.models.indexOf(r.m);
    if (isBlank(r.m.cl)) {
      need(`Enter the diffuser height for the ${r.m.n} under ABG Models.`, "m_cl" + mi);
    } else if (!(r.sote > 0)) {
      need("Liquid depth must be greater than the diffuser height.", "depthIn");
    }
    if (isBlank(r.m.di)) {
      need(`Enter the minimum liquid depth for the ${r.m.n} under ABG Models.`, "m_di" + mi);
    }
    if (+S.depthIn > 0 && +r.m.di > 0 && +S.depthIn < +r.m.di) {
      need(`Liquid depth is below the ${r.m.n} minimum of ${f(+r.m.di)} in.`, "depthIn");
    }
    if (r.m.b) {
      if (r.air.psi > r.air.max + 1e-9)
        need(`The ${airName(r.m)} can't be used at this depth. It would work at ${f(r.air.psi, 2)} psi and its maximum is ${f(r.air.max, 2)} psi. Pick another air source or lower the liquid depth.`, "air");
    } else if (!(+r.m.q > 0)) {
      need(`Enter an airflow for the ${r.m.n} under ABG Models.`, "m_q" + mi);
    } else check(`No pressure curve for the ${airName(r.m)}. Its airflow is used as typed at any depth. Make sure it gives ${f(+r.m.q)} L/min at ${f(r.air.psi, 2)} psi.`);
    // The S-86 floor coverage goes with the HP-80. A smaller blower mixes less.
    if (r.m.b && r.m.b !== "HP-80" && r.m.n === "S-86" && +r.m.v === 1000 && r.q < airAt({ b: "HP-80", cl: r.m.cl }).lpm)
      check(`The S-86 coverage of ${f(+r.m.v)} gal per unit is for the HiBlow HP-80. The ${airName(r.m)} gives less air, so check the coverage under ABG Models.`);
    if (isBlank(r.m.v)) {
      need(`Enter the treatment zone gallons per unit for the ${r.m.n} under ABG Models.`, "m_v" + mi);
    } else if (!(+r.m.v > 0)) check(`Floor coverage not checked. Zone gallons per unit is 0 for the ${r.m.n}.`);
    if (S.fogon && r.giNeed && !isCut("gi") && r.giHrsBad) {
      need("Enter grease interceptor hours of operation (1–24).", "gi_hours");
    }
    if (S.fogon && r.giNeed && !isCut("gi") && r.giPumpBad) {
      need("Enter a grease interceptor pump-out interval.", "gi_pump");
    }
    for (const z of r.zones) {
      if (+S.zv[z.k] < 0) need("A zone volume can't be below 0.", "zv_" + z.k);
    }
    if (S.zv.sh === 0) need("The SludgeHammer Treatment Zone can't be removed, because the ABG units go in it.", "zv_sh");
    for (const [k, l] of CDEF) {
      if ((k === "hanox" || k === "dnr") && !S.den) continue;
      if ((k === "fogpre" || k === "gimin" || k === "gifrac") && !S.fogon) continue;
      // Zero can't be divided by, so these two need a real value
      if (isBlank(c[k]) || ((k === "dnr" || k === "gifrac") && !(+c[k] > 0))) need(`Enter a value for "${l}" under Design Settings.`, "c_" + k);
    }
    {
      const nm = { bod: "BOD₅", tss: "TSS", fog: "FOG", tkn: "TKN" };
      for (const p of ["bod", "tss", "fog", "tkn"]) {
        if ((p === "fog" && !S.fogon) || (p === "tkn" && !r.nitOn)) continue;
        if (+S[p + "_in"] > 0 && !(+S[p + "_out"] > 0)) check(`No ${nm[p]} target entered. Designing for 100% removal.`);
      }
    }
    if (r.denOn && r.denFeasible && r.nDen <= 0 && r.nitOn) w.push("TN target is met without denitrification. Anoxic zone not needed.");
    // Entries outside the usual range. The design still runs, and the status asks for a check.
    const oddNote = (t, id) => {
      check(t);
      if (!near.some((x) => x.id === id)) near.push({ id, t });
    };
    for (const [k, l, u, lo, hi] of USUAL) {
      const v = +S[k];
      if (!(v > 0) || (v >= lo && v <= hi)) continue;
      if ((k.startsWith("tkn") && !r.nitOn) || ((k.startsWith("fog") || k === "gi_pump") && !S.fogon)) continue;
      oddNote(`Check the ${l}. ${f(v)} ${u} is ${v > hi ? `above the usual ${f(hi)}` : `below the usual ${f(lo)}`}.`, k);
    }
    for (const [p, l] of [["bod", "BOD₅"], ["tss", "TSS"], ["fog", "FOG"], ["tkn", "TKN"]]) {
      if ((p === "fog" && !S.fogon) || (p === "tkn" && !r.nitOn)) continue;
      if (+S[p + "_in"] > 0 && +S[p + "_out"] > +S[p + "_in"]) {
        oddNote(`Check the ${l} target. It is higher than the influent.`, p + "_out");
      }
    }
    if (r.sote > 0.5) check("SOTE above 50% is outside the tested range.");
    // Without an input it needs, the page shows no results. While that box is still being typed in, the
    // detail below is only dimmed, so the page doesn't jump.
    const inputNotes = w.length;
    const st = $("r_status");
    const held = typing && bad && st.dataset.s !== "warn";
    const g = (v, d) => (bad ? "–" : f(v, d));
    for (const id of ["train", "calcbox", "effl"]) $(id).classList.toggle("held", held);
    const NO_RESULT = "No result until the inputs are fixed. See the design notes.";
    $("r_n").textContent = !bad && isFinite(r.n) ? r.n : "–";
    $("r_nlabel").textContent = `${r.m.n} ABG unit${r.n === 1 && !bad ? "" : "s"}`;
    $("r_nsub").textContent = !bad && isFinite(r.n) ? `${f(r.lpmProv / LPCF, 1)} CFM total from ${r.n} unit${r.n === 1 ? "" : "s"} with ${airName(r.m)}, set by ${r.nGov}.` : "";
    $("r_lpm").textContent = g(r.lpmProv / LPCF, 1);
    $("r_cfm").textContent = g(r.cfm, 1);
    $("r_vol").textContent = g(r.volTot);
    $("r_hrt").textContent = g(r.hrtTot, 1);
    $("r_shh").textContent = g(r.hrtSH, 1);
    $("r_psi").textContent = g(r.air.psi, 2);
    $("gibox").hidden = !S.fogon;
    for (const id of ["row_tkn", "row_tn"]) $(id).classList.toggle("dim", !r.nitOn);
    for (const id of ["tkn_in", "tkn_out", "tn_out"]) $(id).disabled = !r.nitOn || (id === "tkn_in" && S.src === "typ");

    $("tn_in_show").textContent = blank("tkn_in") ? "–" : f(+S.tkn_in);
    // Oxygen budget bar, drawn inside the treatment zone card
    const max = Math.max(r.o2tot, r.o2sup, 1e-9) * 1.04,
      pc = (v) => ((v / max) * 100).toFixed(2) + "%",
      sp = (r.o2sup / max) * 100;
    const o2 = `<div class="o2"><h4>Oxygen needed ${f(r.o2tot, 1)} lb O₂/day</h4><div class="bar"><i style="width:${pc(r.o2c)};background:var(--mute)" title="Carbonaceous"></i><i style="width:${pc(r.o2n)};background:var(--water)" title="Nitrification"></i><i style="width:${pc(r.o2res)};background:color-mix(in srgb,var(--mute) 35%,transparent)" title="Reserve"></i></div><div class="scale"><div class="tick${sp > 60 ? " flip" : ""}" style="left:${Math.min(sp, 100).toFixed(2)}%;border-color:var(--acc)"><b class="num">${f(r.o2sup, 1)}</b> <span class="mute">lb O₂/day supplied</span></div></div><div class="key"><span><i style="background:var(--mute)"></i>Carbonaceous (BOD)</span><span><i style="background:var(--water)"></i>Nitrification</span><span><i style="background:color-mix(in srgb,var(--mute) 35%,transparent)"></i>Reserve</span><span><i style="background:var(--acc)"></i>Supplied by selected units</span></div></div>`;
    if (bad && !held) $("train").innerHTML = `<p class="mute" style="margin: 0 0 0 60px">${NO_RESULT}</p>`;
    if (!bad) $("train").innerHTML = r.zones
      .map(
        (z, i) =>
          `<article class="zc${z.off ? " off" : ""}"><div class="zn">${i + 1}</div><div class="zb"><div class="zh"><h3>${esc(z.n)}</h3><span class="v">${z.off ? offText(z) : f(z.v) + " <small>gal</small>" + (z.adj ? `<span class="rec">rec. ${f(z.rec)}</span>` : "")}</span></div>${z.kv.length ? `<dl class="kv">${z.kv.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : `<p class="d">${esc(z.d)}</p>`}${z.x === "sh" ? o2 : ""}</div></article>`,
      )
      .join("");
    $("ztot").textContent = bad ? "–" : f(r.volTot) + " gal";
    const zs = r.zones.filter((q) => !q.off || q.cut),
      zkeys = zs.map((q) => q.k).join();
    if (bad) {
      // The boxes stay, since one of them may be the one to fix
      for (const e of $("zvtab").querySelectorAll('[id^="zvr_"], [id^="zvh_"], [id^="zvs_"]')) e.textContent = "–";
      for (const e of $("zvtab").querySelectorAll("input")) e.placeholder = "";
      for (const e of $("zvtab").querySelectorAll('[id^="zvs_"]')) e.style.color = "var(--mute)";
    } else if ($("zvtab").dataset.keys !== zkeys) {
      $("zvtab").dataset.keys = zkeys;
      $("zvtab").innerHTML = zs
        .map(
          (q) =>
            `<tr><td>${esc(q.n)}</td><td class="r num" data-l="Recommended, gal" id="zvr_${q.k}"></td><td data-l="Design volume, gal"><input type="text" inputmode="decimal" id="zv_${q.k}" data-zv="${q.k}" data-unit="gal" aria-label="${esc(q.n)} design volume, gallons"></td><td class="r num" data-l="Retention, h" id="zvh_${q.k}"></td><td data-l="Status" id="zvs_${q.k}" style="font-weight:500;white-space:nowrap"></td></tr>`,
        )
        .join("");
      for (const q of zs) {
        $("zv_" + q.k).value = S.zv[q.k] ?? "";
      }
    }
    for (const q of bad ? [] : zs) {
      $("zvr_" + q.k).textContent = q.cut ? "–" : f(q.rec);
      $("zv_" + q.k).placeholder = q.cut ? "" : f(q.rec);
      $("zvh_" + q.k).textContent = q.cut ? "–" : f(q.hrt, 1);
      const e = $("zvs_" + q.k);
      if (q.cut) {
        e.textContent = "Removed";
        e.style.color = "var(--warn)";
      } else if (!q.adj) {
        e.textContent = "Recommended";
        e.style.color = "var(--mute)";
      } else if (q.low) {
        e.textContent = "Below recommended";
        e.style.color = "var(--bad)";
      } else {
        e.textContent = "Adjusted";
        e.style.color = "var(--ok)";
      }
    }

    // Effluent check table and design notes
    const nm = { bod: "BOD₅", tss: "TSS", fog: "FOG", tkn: "TKN" };
    if (bad && !held) $("effl").innerHTML = `<tr><td colspan="4" class="mute">${NO_RESULT}</td></tr>`;
    if (!bad) $("effl").innerHTML =
      Object.keys(nm)
        .map((p) => {
          const i = +S[p + "_in"],
            o = +S[p + "_out"],
            pct = r[p + "Pct"] * 100;
          let s, col;
          if ((p === "fog" && !S.fogon) || (p === "tkn" && !r.nitOn)) {
            s = "Not considered";
            col = "var(--mute)";
          } else if (!(i > 0)) {
            s = "No data";
            col = "var(--mute)";
          } else if (o >= i) {
            s = "No removal needed";
            col = "var(--ok)";
          } else if (pct > 90) {
            s = "High removal";
            col = "var(--warn)";
          } else {
            s = "90% or less";
            col = "var(--mute)";
          }
          return `<tr${s === "Not considered" ? ' class="dim"' : ""}><td>${nm[p]}<div class="small mute">${f(i)} → ${f(o)} mg/L</div></td><td class="r num">${f(r[p + "In"], 2)}</td><td class="r num">${f(pct, 0)}%</td><td style="color:${col};font-weight:500">${s}</td></tr>`;
        })
        .join("") +
      (() => {
        const i = +S.tkn_in,
          o = +S.tn_out,
          hasTn = o > 0,
          pct = i > 0 && hasTn ? Math.max(0, 1 - o / i) * 100 : NaN;
        let s, col;
        if (!r.nitOn) {
          s = "Not considered";
          col = "var(--mute)";
        } else if (!(i > 0) || !hasTn) {
          s = "No target";
          col = "var(--mute)";
        } else if (r.tnPred <= o + 0.05) {
          // Meeting the target needs more recirculation than the practical limit
          const over = S.den && r.nDen > 0 && r.R > c.rmax;
          const carbon = r.carbReq > r.carbAv;
          s = over ? "Over recirculation limit" : carbon ? "Needs a carbon source" : S.den && r.nDen > 0 ? "Met by denitrification" : "OK";
          col = over || carbon ? "var(--warn)" : "var(--ok)";
        } else if (!r.denOn) {
          s = "Needs denitrification";
          col = "var(--bad)";
        } else if (r.denShort) {
          s = "Anoxic zone too small";
          col = "var(--bad)";
        } else {
          s = "Not achievable";
          col = "var(--bad)";
        }
        return `<tr${s === "Not considered" ? ' class="dim"' : ""}><td>Total N<div class="small mute">${hasTn ? `${f(i)} → ${f(o)} mg/L` : `${f(i)} mg/L in, no target`}${r.nitOn && r.tnPred > o + 0.05 ? `<br>Predicted ${f(r.tnPred, 1)} mg/L` : ""}</div></td><td class="r num">${f(r.tnIn, 2)}</td><td class="r num">${hasTn ? f(pct, 0) + "%" : "–"}</td><td style="color:${col};font-weight:500">${s}</td></tr>`;
      })();
    for (const p of ["bod", "tss", "fog", "tkn"]) {
      if ((p === "fog" && !S.fogon) || (p === "tkn" && !r.nitOn)) continue;
      if (r[p + "Pct"] * 100 > 90 && +S[p + "_out"] > 0)
        check(`${nm[p]} removal of ${f(r[p + "Pct"] * 100)}% is high. Confirm with performance data.`);
    }
    {
      const pa = r.zones.find((q) => q.k === "pa" && !q.off);
      if (pa && isFinite(r.R) && r.R > 1.5) {
        const tot = (+S.flow || 0) * (1 + r.R);
        check(`High flow through the Primary/Anoxic Zone with recirculation, ${f(tot)} GPD. Add baffles or an outlet filter.`);
      }
    }
    if (r.nitOn && +S.tn_out > 0 && r.tnPred > +S.tn_out + 0.05 && r.denFeasible)
      check(`Total N is predicted at ${f(r.tnPred, 1)} mg/L, above the ${f(+S.tn_out)} mg/L target.${S.den ? "" : " Turn on denitrification, or clear the target if there isn't one."}`);
    if (r.sor > c.sor) check(`Final clarifier overflow rate is ${f(r.sor)} GPD/ft² at the design flow, above the ${f(c.sor)} GPD/ft² limit. It needs more surface area.`);
    if (S.den && !r.denFeasible) check(`TN target must be higher than the TKN target (${f(r.tknEff, 1)} mg/L).`);
    if (S.den && isFinite(r.R) && r.R > c.rmax)
      check(`Recirculation of ${f(r.R, 1)}× flow exceeds the ${f(c.rmax)}× limit. TN target may not be met.`);
    if (S.den && r.carbReq > r.carbAv) check(`Not enough BOD₅ for denitrification. Add a carbon source.`);
    if (r.nitOn && r.nOx > 0 && r.alkRes < c.alkmin) check(`Low alkalinity, ${f(r.alkRes)} mg/L residual. Add alkalinity.`);
    for (const q of r.zones) {
      if (q.cut) check(`${q.n} is removed. ${CUT_TEXT[q.k]}`);
      if (q.off || !q.low) continue;
      let x = `${q.n} is below the recommended ${f(q.rec)} gal`;
      if (q.k === "sh")
        x += `. Retention is ${f(q.hrt, 1)} h${q.olr > c.olr ? ` and loading ${f(q.olr, 1)} lb BOD₅/1,000 ft³·day is above the ${f(c.olr)} limit` : ""}.`;
      else if (q.k === "anox" || q.k === "pa") x += `. ${r.denShort ? `It removes ${f(q.cap, 2)} of the ${f(r.nDen, 2)} lb N/day needed` : `Retention is ${f(q.hrt, 1)} h`}${q.k === "pa" && r.priShare < 1 ? `, and BOD₅ removal ahead of the treatment zone drops to ${f(r.ststr, 1)}%` : ""}.`;
      else if (q.k === "gi")
        x += isFinite(q.pumpDays)
          ? `. It needs pump-out every ${f(Math.floor(q.pumpDays))} days${q.v < c.gimin ? ` and is under the ${f(c.gimin)} gal minimum` : ""}.`
          : ".";
      else if (q.k === "pri" && r.priShare < 1) x += `. Retention is ${f(q.hrt, 1)} h, so its BOD₅ removal is counted as ${f(r.ststr, 1)}%.`;
      else x += `. Retention is ${f(q.hrt, 1)} h.`;
      check(x);
    }
    r.odd = odd;
    // The status comes after every note, so it can't say the design is fine when a note says it isn't
    if (held) {
      st.textContent = "–";
      st.dataset.s = "";
    } else if (bad) {
      st.textContent = "Check inputs";
      st.dataset.s = "warn";
    } else if (odd && !(typing && st.dataset.s !== "warn")) {
      st.textContent = "Check the design notes";
      st.dataset.s = "warn";
    } else {
      // The unit count is rounded up, so the supply always covers the demand
      st.textContent = `Spare oxygen ${f(r.margin, 1)} lb/day`;
      st.dataset.s = "ok";
    }

    $("sbar").innerHTML = `<span><b>${!bad && isFinite(r.n) ? r.n : "–"} × ${esc(r.m.n)}</b> ABG</span><span><b>${g(r.cfm, 1)}</b> CFM</span><span><b>${g(r.volTot)}</b> gal total</span><span style="color:${{ ok: "#3ccf8e", warn: "var(--acc)" }[st.dataset.s] || "inherit"}">${esc($("r_status").textContent)}</span><a href="#train-sec">Treatment Train ↓</a>`;
    // Notes past the input checks are about the results, so they wait until there are some
    const all = bad ? w.slice(0, inputNotes) : w;
    r.notes = all;
    const notes = typing ? all.filter((x) => shownNotes.includes(x)) : all;
    shownNotes = notes;
    $("warns").innerHTML = notes.map((x) => `<li>${esc(x)}</li>`).join("");
    $("nonotes").hidden = notes.length > 0 || bad;
    markBoxes(near.filter((x) => notes.includes(x.t)));

    // Worked calculation table (also used by the PDF report).
    // Each row: step, equation with the project's numbers substituted, result.
    // Word equation shown in small type above each numeric equation
    const SYM = {
      "Design flow, Q": S.fmode === "est" ? "Number of units × flow per unit" : "",
      "mg/L to lb/day": "Converts flow (GPD) × concentration (mg/L) to lb/day. mg/L is parts per million.",
      "BOD₅ applied": "Daily flow × BOD₅ concentration × 8.34×10⁻⁶",
      "BOD₅ removed": "Daily flow × (influent BOD₅ − target BOD₅) × 8.34×10⁻⁶",
      "TSS removed": "Daily flow × (influent TSS − target TSS) × 8.34×10⁻⁶",
      "FOG applied": "Daily flow × FOG concentration × 8.34×10⁻⁶",
      "TKN applied": "Daily flow × TKN concentration × 8.34×10⁻⁶",
      "TKN removed": "Daily flow × (influent TKN − target TKN) × 8.34×10⁻⁶",
      "BOD₅ to treatment zone": "BOD₅ applied × (1 − septic tank removal)",
      "BOD₅ removed in treatment zone": "BOD₅ to treatment zone − effluent BOD₅",
      Carbonaceous: "BOD₅ to treatment zone × O₂ per lb BOD₅",
      Nitrification: r.nitOn ? "TKN removed × O₂ per lb TKN" : "",
      Reserve: "(Carbonaceous + nitrification) × reserve",
      "Design oxygen demand": "Carbonaceous + nitrification + reserve",
      "Diffuser submersion": "Liquid depth − diffuser height",
      "Air pressure at the blower": "Submersion × psi per inch of water + air line and diffuser loss",
      "Blower airflow": r.m.b ? "Read from HiBlow's 60 Hz curve at that pressure" : "",
      SOTE: "Submersion (ft) × SOTE per foot",
      "Standard transfer per CFM": "Minutes per day × O₂ per ft³ of air × SOTE",
      "Field transfer per CFM": "Standard transfer per CFM × α",
      "Required airflow|CFM": "Design oxygen demand ÷ field transfer per CFM",
      "Airflow per ABG": "Blower airflow (L/min) ÷ liters per ft³",
      "ABGs for oxygen": "Required airflow ÷ airflow per ABG",
      "Treatment zone floor area": "Zone volume ÷ 7.48 gal/ft³ ÷ liquid depth",
      "Floor covered per ABG": "Rated zone volume ÷ 7.48 gal/ft³ ÷ reference depth",
      "ABGs for floor coverage": "Floor area ÷ floor covered per ABG",
      "ABG units": "Larger of the oxygen count and the floor coverage count",
      "Oxygen supplied": "ABGs × airflow per ABG × field transfer per CFM",
      "Oxygen balance": "Oxygen supplied − design oxygen demand",
      "By retention time": "Daily flow × retention time ÷ 24",
      "By organic loading": "BOD₅ to treatment zone ÷ loading limit × 1,000 × 7.48",
      "Recommended volume": "Larger of the retention and loading volumes",
      "N to new biomass": "BOD₅ removed in treatment zone × N per lb BOD₅",
      "N nitrified": "TKN removed − N to new biomass",
      "Nitrate produced": "N nitrified ÷ (daily flow × 8.34×10⁻⁶)",
      "Nitrate allowed": "TN target − effluent TKN",
      "Recirculation ratio, R": "Nitrate produced ÷ nitrate allowed − 1",
      "Recirculation flow": "R × daily flow ÷ 1,440 min/day",
      "Nitrate denitrified": "(Nitrate produced − nitrate allowed) × daily flow × 8.34×10⁻⁶",
      "Carbon needed": "Nitrate denitrified × BOD₅ needed per lb N",
      "Anoxic volume by rate": "Nitrate denitrified ÷ denitrification rate × 1,000 × 7.48",
      "Anoxic volume by retention": "Daily flow × anoxic retention ÷ 24",
      "Oxygen recovered, not credited": "Nitrate removed × O₂ recovered per lb N",
      "Nitrate removed": "Smaller of the nitrate to remove and what the entered anoxic volume can remove",
      "Clarifier surface area": "Clarifier volume ÷ 7.48 gal/ft³ ÷ liquid depth",
      "Overflow rate at design flow": "Daily flow ÷ clarifier surface area",
      "Predicted effluent TN": "Effluent TKN + effluent nitrate",
      "Peak hourly flow": "Daily flow ÷ hours of operation",
      "Hydraulic volume": "Peak hourly flow × retention time",
      "FOG captured": "FOG applied × capture efficiency",
      "Grease stored": "FOG captured × pump-out interval ÷ grease density",
      "Storage volume": "Grease stored ÷ pump-out fraction",
      "Recommended size": "Largest of hydraulic, storage and minimum size",
      "Total system volume": "",
      "Sludge produced": "BOD₅ removed × sludge yield + TSS removed",
      "Sludge volume": "Sludge produced ÷ (8.34 × solids) × 365",
      "Alkalinity used": "N nitrified × alkalinity per lb N ÷ (daily flow × 8.34×10⁻⁶)",
      "Alkalinity credited": "Nitrate removed × alkalinity per lb N ÷ (daily flow × 8.34×10⁻⁶) × credit",
      "Residual alkalinity": r.denOn ? "Influent alkalinity − used + credited" : "Influent alkalinity − alkalinity used",
    };
    const R = (a, e, b, u) => {
        const sym = SYM[a + "|" + u] ?? SYM[a] ?? "";
        return `<tr><td>${a}</td><td class="eq">${sym ? `<span class="sym">${sym}</span>` : ""}${e}</td><td>${b} <span class="mute small">${u}</span></td></tr>`;
      },
      H = (t) => `<tr class="sec"><td colspan="3">${t}</td></tr>`;
    const Q2 = +S.flow || 0;
    const cv = (x) => f(+x || 0); // concentration as entered
    const ld = (lbl, cin) => `${f(Q2)} GPD × ${cv(cin)} mg/L × 8.34×10⁻⁶`;
    if (bad && !held) $("calc").innerHTML = `<tr><td colspan="3" class="mute">${NO_RESULT}</td></tr>`;
    if (!bad) $("calc").innerHTML = [
      H("Design flow"),
      R("Application", "", esc(APPS[S.app]), ""),
      R("Design flow, Q", S.fmode === "est" ? `${f(+S.est_n)} ${plural(estUnit())} × ${f(+S.est_gpd)} GPD each` : "Known design flow", f(Q2), "GPD"),
      R("Wastewater strengths", "", S.src === "typ" ? "typical for application" : "sampled", ""),
      H("Unit conversions"),
      R("mg/L to lb/day", "8.34 lb per gallon of water ÷ 1,000,000", "8.34×10⁻⁶", ""),
      R("Gallons per cubic foot", "1 ft³ = 7.48 gal", "7.48", "gal/ft³"),
      R("Liters per cubic foot", "1 ft³ = 28.317 L", "28.317", "L/ft³"),
      R("Minutes per day", "24 h × 60 min", "1,440", "min/day"),
      R("Hours per day", "Retention (h) ÷ 24 converts daily flow to volume", "24", "h/day"),
      R("Inches per foot", "Liquid depth and submersion (in) ÷ 12", "12", "in/ft"),
      R("Loading basis", "Organic and denitrification loading per 1,000 ft³", "1,000", "ft³"),
      R("Weight of water", "Used for sludge volume", "8.34", "lb/gal"),
      R("Days per year", "Annual sludge volume", "365", "days/yr"),
      R("Oxygen in air", "Weight of oxygen in 1 ft³ of standard air", c.o2air, "lb O₂/ft³"),
      H("Daily average loads"),
      R("BOD₅ applied", ld("BOD", S.bod_in), f(r.bodIn, 2), "lb/day"),
      R("BOD₅ removed", `${f(Q2)} × (${cv(S.bod_in)} − ${cv(S.bod_out)}) × 8.34×10⁻⁶`, f(r.bodRem, 2), "lb/day"),
      R("TSS removed", `${f(Q2)} × (${cv(S.tss_in)} − ${cv(S.tss_out)}) × 8.34×10⁻⁶`, f(r.tssRem, 2), "lb/day"),
      R("FOG applied", ld("FOG", S.fog_in), f(r.fogIn, 2), "lb/day"),
      R("TKN applied", ld("TKN", S.tkn_in), f(r.tknIn, 2), "lb/day"),
      R("TKN removed", `${f(Q2)} × (${cv(S.tkn_in)} − ${cv(S.tkn_out)}) × 8.34×10⁻⁶`, f(r.tknRem, 2), "lb/day"),
      H("Oxygen demand"),
      R("BOD₅ to treatment zone", `${f(r.bodIn, 2)} lb/day × (1 − ${+r.ststr.toFixed(1)}% septic tank removal)`, f(r.bodSH, 2), "lb/day"),
      R("Carbonaceous", `${f(r.bodSH, 2)} lb BOD₅ applied × ${c.ofac} lb O₂/lb`, f(r.o2c, 1), "lb O₂/day"),
      R("Nitrification", r.nitOn ? `${f(r.tknRem, 2)} lb TKN removed × ${c.nox} lb O₂/lb` : "Not designed for nitrification", f(r.o2n, 1), "lb O₂/day"),
      R("Reserve", `(${f(r.o2c, 1)} + ${f(r.o2n, 1)}) × ${f(+S.res || 0)}%`, f(r.o2res, 1), "lb O₂/day"),
      R("Design oxygen demand", `${f(r.o2c, 1)} + ${f(r.o2n, 1)} + ${f(r.o2res, 1)}`, f(r.o2tot, 1), "lb O₂/day"),
      H("Aeration"),
      R("Diffuser submersion", `${f(+S.depthIn)} in liquid depth − ${f(+r.m.cl)} in diffuser height`, f(S.sub), "in"),
      R("SOTE", `${f(S.sub)} in ÷ 12 × ${c.sote}% per ft`, f(r.sote * 100, 1), "%"),
      R("Standard transfer per CFM", `1,440 min/d × ${c.o2air} lb O₂/ft³ × ${f(r.sote * 100, 1)}%`, f(r.stdCfm, 2), "lb O₂/day per CFM"),
      R("Field transfer per CFM", `${f(r.stdCfm, 2)} × α ${ALPHA}`, f(r.actCfm, 2), "lb O₂/day per CFM"),
      R("Required airflow", `${f(r.o2tot, 1)} ÷ ${f(r.actCfm, 2)}`, f(r.cfm, 1), "CFM"),
      R("Air pressure at the blower", `${f(S.sub)} in × ${PSI_IN} psi/in + ${c.loss} psi`, f(r.air.psi, 2), "psi"),
      R("Blower airflow", r.m.b ? `${airName(r.m)} at ${f(r.air.psi, 2)} psi, maximum ${f(r.air.max, 2)} psi` : `${esc(airName(r.m))}, as typed`, f(r.q, 1), "L/min"),
      R("Airflow per ABG", `${f(r.q, 1)} L/min ÷ 28.317 L/ft³`, f(r.q / LPCF, 2), "CFM"),
      R("ABGs for oxygen", `${f(r.cfm, 1)} ÷ ${f(r.q / LPCF, 2)} = ${f(r.lpm / r.q, 2)}, rounded up`, isFinite(r.nO2) ? r.nO2 : "–", esc(r.m.n)),
      R("Treatment zone floor area", `${f(r.volSH)} gal ÷ 7.48 gal/ft³ ÷ ${f(r.depth, 1)} ft`, f(r.floorA), "ft²"),
      R("Floor covered per ABG", `${f(+r.m.v)} gal ÷ 7.48 ÷ ${c.dref} ft reference depth`, f(r.covA, 1), "ft²"),
      R("ABGs for floor coverage", `${f(r.floorA)} ÷ ${f(r.covA, 1)} = ${f(r.nVolExact, 2)}, rounded up`, r.nVol, esc(r.m.n)),
      R("ABG units", `Larger of ${r.nO2} and ${r.nVol}`, isFinite(r.n) ? r.n : "–", esc(r.m.n)),
      R("Oxygen supplied", `${isFinite(r.n) ? r.n : "–"} × ${f(r.q / LPCF, 2)} CFM × ${f(r.actCfm, 2)}`, f(r.o2sup, 1), "lb O₂/day"),
      R("Oxygen balance", `${f(r.o2sup, 1)} − ${f(r.o2tot, 1)}`, f(r.margin, 1), "lb O₂/day"),
      H("SludgeHammer Treatment Zone volume"),
      R("By retention time", `${f(Q2)} GPD × ${c.hrt} h ÷ 24`, f(r.vHrt), "gal"),
      R("By organic loading", `${f(r.bodSH, 2)} lb/day ÷ ${c.olr} lb/1,000 ft³·day × 1,000 × 7.48`, f(r.vOlr), "gal"),
      R("Recommended volume", `Larger of ${f(r.vHrt)} and ${f(r.vOlr)}`, f(r.vol), "gal"),
      ...(r.denOn
        ? [
            H("Denitrification"),
            R("BOD₅ removed in treatment zone", `${f(r.bodSH, 2)} − ${f(r.bodOut, 2)}`, f(r.bodZone, 2), "lb/day"),
            R("N to new biomass", `${f(r.bodZone, 2)} lb BOD₅ × ${c.nbio}`, f(r.nBio, 2), "lb N/day"),
            R("N nitrified", `${f(r.tknRem, 2)} − ${f(r.nBio, 2)}`, f(r.nOx, 2), "lb N/day"),
            R("Nitrate produced", `${f(r.nOx, 2)} lb/day ÷ (${f(Q2)} × 8.34×10⁻⁶)`, f(r.no3Prod, 1), "mg/L"),
            R("Nitrate allowed", `TN ${cv(S.tn_out)} − TKN ${f(r.tknEff, 1)}`, f(r.no3Allow, 1), "mg/L"),
            R("Recirculation ratio, R", `${f(r.no3Prod, 1)} ÷ ${f(r.no3Allow, 1)} − 1`, isFinite(r.R) ? f(r.R, 1) : "–", "× Q"),
            R("Recirculation flow", `${isFinite(r.R) ? f(r.R, 1) : "–"} × ${f(Q2)} GPD ÷ 1,440`, isFinite(r.recGpd) ? f(r.recGpd / 1440, 1) : "–", "GPM"),
            R("Nitrate denitrified", `(${f(r.no3Prod, 1)} − ${f(r.denFeasible ? Math.min(r.no3Allow, r.no3Prod) : r.no3Prod, 1)}) × ${f(Q2)} × 8.34×10⁻⁶`, f(r.nDen, 2), "lb N/day"),
            R("Carbon needed", `${f(r.nDen, 2)} × ${c.cn} lb BOD/lb N (${f(r.carbAv, 2)} available)`, f(r.carbReq, 2), "lb BOD₅/day"),
            R("Anoxic volume by rate", `${f(r.nDen, 2)} ÷ ${c.dnr} lb N/1,000 ft³·day × 1,000 × 7.48`, f(r.vAnoxRate), "gal"),
            R("Anoxic volume by retention", `${f(Q2)} × ${c.hanox} h ÷ 24`, f(r.vAnoxHrt), "gal"),
            ...(r.denShort ? [R("Nitrate removed", `Smaller of ${f(r.nDen, 2)} and ${f(r.denCap, 2)}`, f(r.nDone, 2), "lb N/day")] : []),
            R("Oxygen recovered, not credited", `${f(r.nDone, 2)} × ${c.o2cr}`, f(r.o2cred, 1), "lb O₂/day"),
            R("Predicted effluent TN", `TKN ${f(r.tknEff, 1)} + NO₃ ${f(r.no3Eff, 1)}`, f(r.tnPred, 1), "mg/L"),
          ]
        : r.nitOn
          ? [
              H("Nitrogen"),
              R("BOD₅ removed in treatment zone", `${f(r.bodSH, 2)} − ${f(r.bodOut, 2)}`, f(r.bodZone, 2), "lb/day"),
              R("N to new biomass", `${f(r.bodZone, 2)} lb BOD₅ × ${c.nbio}`, f(r.nBio, 2), "lb N/day"),
              R("N nitrified", `${f(r.tknRem, 2)} − ${f(r.nBio, 2)}`, f(r.nOx, 2), "lb N/day"),
              R("Nitrate produced", `${f(r.nOx, 2)} lb/day ÷ (${f(Q2)} × 8.34×10⁻⁶)`, f(r.no3Prod, 1), "mg/L"),
              R("Predicted effluent TN", `TKN ${f(r.tknEff, 1)} + NO₃ ${f(r.no3Eff, 1)}`, f(r.tnPred, 1), "mg/L"),
            ]
          : []),
      ...(S.fogon
        ? [
            H("Grease interceptor"),
            R("Peak hourly flow", `${f(Q2)} GPD ÷ ${r.giHrs} h of operation`, f(r.giPeak), "GPH"),
            R("Hydraulic volume", `${f(r.giPeak)} GPH × ${c.giret} h retention`, f(r.giHyd), "gal"),
            R("FOG captured", `${f(r.fogIn, 2)} lb/day × ${c.gicap}%`, f(r.giFog, 2), "lb/day"),
            R("Grease stored", `${f(r.giFog, 2)} lb/day × ${r.giPump} days ÷ ${c.gidens} lb/gal`, f(r.giGrease), "gal"),
            R("Storage volume", `${f(r.giGrease)} gal ÷ ${c.gifrac}%`, f(r.giStor), "gal"),
            R("Recommended size", `Largest of ${f(r.giHyd)}, ${f(r.giStor)} and ${f(c.gimin)}`, r.giNeed ? f(r.giVol) : "not required", r.giNeed ? "gal" : ""),
          ]
        : []),
      H("Zone volumes"),
      ...r.zones.map((z) =>
        R(esc(z.n), z.off ? "" : z.adj ? `Design volume, recommended ${f(z.rec)}` : "Recommended", z.off ? offText(z).toLowerCase() : f(z.v), z.off ? "" : "gal"),
      ),
      R("Total system volume", "Sum of zones", f(r.volTot), "gal"),
      ...(isFinite(r.sor)
        ? [
            H("Final clarifier"),
            R("Clarifier surface area", `${f(r.zones.find((z) => z.k === "clar").v)} gal ÷ 7.48 gal/ft³ ÷ ${f(r.depth, 1)} ft`, f(r.clarA, 1), "ft²"),
            R("Overflow rate at design flow", `${f(Q2)} GPD ÷ ${f(r.clarA, 1)} ft²`, f(r.sor), "GPD/ft²"),
          ]
        : []),
      H("Solids and alkalinity"),
      R("Sludge produced", `${f(r.bodRem, 2)} lb BOD₅ removed × ${c.yld} + ${f(r.tssRem, 2)} lb TSS removed`, f(r.sludgeLb, 2), "lb/day"),
      R("Sludge volume", `${f(r.sludgeLb, 2)} lb/day ÷ (8.34 × ${c.solids}%) × 365`, f(r.sludgeGal * 365), "gal/yr"),
      ...(!r.nitOn ? [] : [
      R("Alkalinity used", `${f(r.nOx, 2)} lb N/day × ${c.alkn} ÷ (${f(Q2)} × 8.34×10⁻⁶)`, f(r.alkUse), "mg/L"),
      ...(r.denOn ? [R("Alkalinity credited", `${f(r.nDone, 2)} lb N/day × ${c.alkr} ÷ (${f(Q2)} × 8.34×10⁻⁶) × ${c.alkcr}%`, f(r.alkCred), "mg/L")] : []),
      R("Residual alkalinity", r.denOn ? `${cv(S.alk)} − ${f(r.alkUse)} + ${f(r.alkCred)}` : `${cv(S.alk)} − ${f(r.alkUse)}`, f(r.alkRes), "mg/L"),
      ]),
    ].join("");
    // The sources list prints the values this design used
    $("srcLoad").textContent = `${c.ofac} lb O₂/lb BOD₅ applied to the treatment zone after ${+r.ststr.toFixed(1)}% septic tank removal, ${c.nox} lb O₂/lb TKN removed and ${c.olr} lb BOD₅/1,000 ft³·day. The ${c.hrt} h minimum retention is a design setting.`;
    $("srcLoss").textContent = `${+c.loss || 0} psi`;
    $("srcGi").textContent = `${c.gifrac}%`;
    S._r = r;
    markExamples();
    // Clear an old "Fix the inputs first" message once the inputs are complete
    if (!r.need && $("copyMsg").textContent.startsWith("Fix the inputs")) $("copyMsg").textContent = "";
  }

  // ------------------------------------------------------------------
  // Starting example values
  // ------------------------------------------------------------------
  // Names of the example values this design uses. Hidden and greyed-out boxes don't count.
  function examplesInUse() {
    return S.ex
      .map((k) => $(k))
      .filter((el) => el && !el.disabled && !el.closest("[hidden]"))
      .map(fieldName);
  }
  // Puts each message under its own box, as well as in the design notes
  function markBoxes(msgs) {
    for (const e of document.querySelectorAll(".boxmsg")) e.remove();
    for (const el of document.querySelectorAll("[aria-describedby^='msg_']")) {
      el.removeAttribute("aria-describedby");
      el.removeAttribute("aria-invalid");
    }
    for (const { id, t, bad } of msgs) {
      const el = $(id),
        host = el && el.closest(".fld, td, .ci");
      if (!host) continue;
      const m = document.createElement("span");
      m.className = bad ? "boxmsg" : "boxmsg check";
      m.id = "msg_" + id;
      m.textContent = t;
      host.append(m);
      el.setAttribute("aria-describedby", m.id);
      if (bad) el.setAttribute("aria-invalid", "true");
    }
  }
  function fieldName(el) {
    const a = el.getAttribute("aria-label");
    if (a) return a.replace(/, mg\/L$/, "");
    const lab = document.querySelector(`label[for="${el.id}"]`);
    if (lab && lab.firstChild) return (lab.firstChild.firstChild || lab.firstChild).textContent.trim();
    return el.id;
  }
  function markExamples() {
    for (const k of EX_KEYS) $(k).classList.toggle("ex", S.ex.includes(k));
    const n = examplesInUse().length;
    $("exNote").hidden = !n;
    $("exNoteText").textContent = `${n} ${n === 1 ? "value is" : "values are"} still the starting example, shown in grey italics. Change ${n === 1 ? "it" : "them"} to this job's values, or click the button once you've checked ${n === 1 ? "it" : "them"}.`;
  }
  $("exOk").addEventListener("click", () => {
    const used = new Set(S.ex.filter((k) => !$(k).disabled && !$(k).closest("[hidden]")));
    S.ex = S.ex.filter((k) => !used.has(k));
    markExamples();
    save();
  });
  // The first click on Download PDF or Copy Summary names the example values left. A second click goes ahead,
  // and the PDF or summary lists them.
  let exWarned = "";
  function exStop(m) {
    const names = examplesInUse();
    if (!names.length || exWarned === names.join("|")) return false;
    exWarned = names.join("|");
    m.textContent = `Still the starting example: ${names.join(", ")}. Check ${names.length === 1 ? "it" : "them"}, or click again to go ahead anyway.`;
    return true;
  }
  const exLine = (names) => `This report still uses starting example values. Check these against the job before using it: ${names.join(", ")}.`;

  // Plain-text summary for the Copy Summary button
  function summary() {
    const r = S._r,
      c = S.c,
      ex = examplesInUse();
    return [
      `SludgeHammer Design Summary`,
      ...(ex.length ? [exLine(ex)] : []),
      `Project: ${S.p_name || "Untitled project"}`,
      `Date: ${$("p_date").value}`,
      `Application: ${APPS[S.app]}`,
      `Design flow: ${f(+S.flow)} GPD, ${S.fmode === "est" ? `estimated from ${f(+S.est_n)} ${plural(estUnit())} at ${f(+S.est_gpd)} GPD` : "known"}`,
      `Wastewater strengths: ${S.src === "typ" ? "typical for application" : "sampled"}`,
      `BOD5 ${S.bod_in} to ${S.bod_out} mg/L, TSS ${S.tss_in} to ${S.tss_out} mg/L, FOG ${S.fog_in} to ${S.fog_out} mg/L, TKN ${S.tkn_in} to ${S.tkn_out} mg/L`,
      `Nitrification: ${r.nitOn ? "yes" : "no"}. Denitrification: ${denText(r).toLowerCase()}`,
      ...(r.nitOn && !r.denOn ? [`Total N predicted ${f(r.tnPred, 1)} mg/L, ${+S.tn_out > 0 ? `target ${S.tn_out} mg/L` : "no target entered"}`] : []),
      ...(r.denOn
        ? [`Total N predicted ${f(r.tnPred, 1)} mg/L, target ${S.tn_out} mg/L. Recirculation ${isFinite(r.R) ? f(r.recGpd / 1440, 1) + " GPM at " + f(r.R, 1) + "x flow" : "not feasible"}`]
        : []),
      `Oxygen demand: ${f(r.o2tot, 1)} lb O2/day with ${S.res}% reserve`,
      `Required airflow: ${f(r.cfm, 1)} CFM at ${f(+S.depthIn)} in liquid depth`,
      `ABG units: ${r.n} x ${r.m.n} with ${airName(r.m)}, ${f(r.q, 1)} L/min each at ${f(r.air.psi, 2)} psi, ${f(r.lpmProv / LPCF, 1)} CFM total, ${f(r.margin, 1)} lb O2/day to spare`,
      `Treatment zones:`,
      ...r.zones.map((z, i) => `  ${i + 1}. ${z.n}: ${z.off ? offText(z).toLowerCase() : f(z.v) + " gal" + (z.adj ? `, adjusted from ${f(z.rec)} gal` : "")}`),
      `  Total: ${f(r.volTot)} gal, ${f(r.hrtTot, 1)} h retention, ${f(r.hrtSH, 1)} h of it in the SludgeHammer Treatment Zone`,
      `Sludge: ${f(r.sludgeLb, 2)} lb/day, about ${f(r.sludgeGal * 365)} gal/year at ${c.solids}% solids`,
      ...(r.notes.length ? ["Design notes:", ...r.notes.map((t) => `  - ${t}`)] : ["Design notes: none"]),
      BASIS_NOTE,
      CHECKED_NOTE,
      `Calculated with the SludgeHammer Design Calculator, version ${Calc.VERSION}. For design guidance only.`,
    ].join("\n");
  }

  // ------------------------------------------------------------------
  // Events
  // ------------------------------------------------------------------
  document.addEventListener("focusout", (e) => {
    if (!typing || !e.target.matches("input")) return;
    // "12 in" becomes 12 once the box is left, so it shows how the entry was read
    if (e.target.dataset.unit) {
      const n = readBox(e.target);
      if (Number.isFinite(n) && !Number.isFinite(Calc.readEntry(e.target.value))) e.target.value = n;
    }
    typing = false;
    update();
  });
  const atLeast0 = (n) => (n === "" ? "" : Math.max(0, n)); // a blank stays blank
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.matches('input[inputmode="decimal"], input[type="text"]')) typing = true;
    if (S.ex.includes(t.id)) {
      S.ex = S.ex.filter((k) => k !== t.id);
      markExamples();
      save();
    }
    if (IDS.includes(t.id)) {
      if (t.inputMode === "decimal") {
        const n = entry(t);
        if (n < 0) t.value = "0";
        S[t.id] = n === "" ? "" : Math.max(0, n);
      } else S[t.id] = t.value;
    } else if (t.dataset.c) S.c[t.dataset.c] = atLeast0(entry(t));
    else if (t.dataset.zv) {
      S.zv[t.dataset.zv] = entry(t);
    } else if (t.name === "fmode" || t.name === "src" || t.id === "app" || t.id === "est_use") return;
    else if (t.dataset.m !== undefined) {
      const m = S.models[+t.dataset.m];
      if (!m) return;
      m[t.dataset.k] = ["q", "v", "di", "cl"].includes(t.dataset.k) ? atLeast0(entry(t)) : t.value;
      const o = $("model").options[+t.dataset.m];
      if (o) o.textContent = m.n;
    } else if (t.id === "nit" || t.id === "den" || t.id === "fogon" || t.id === "combine") return;
    else if (t.id === "model" || t.id === "air" || t.dataset.air !== undefined) return;
    update();
    save();
  });
  $("zvReset").addEventListener("click", () => {
    S.zv = {};
    for (const e of document.querySelectorAll("[data-zv]")) e.value = "";
    update();
    save();
  });
  $("app").addEventListener("change", (e) => {
    S.app = e.target.value;
    S.est_gpd = estDefault();
    $("est_gpd").value = S.est_gpd;
    S.fogon = S.app === "food";
    $("fogon").checked = S.fogon;
    update();
    save();
  });
  $("est_use").addEventListener("change", (e) => {
    S.est_use = e.target.value;
    S.est_gpd = estDefault();
    $("est_gpd").value = S.est_gpd;
    update();
    save();
  });
  for (const n of ["fmode", "src"])
    for (const el of document.querySelectorAll(`input[name=${n}]`))
      el.addEventListener("change", (e) => {
        S[n] = e.target.value;
        update();
        save();
      });
  $("nit").addEventListener("change", (e) => {
    S.nit = e.target.checked;
    update();
    save();
  });
  $("combine").addEventListener("change", (e) => {
    S.combine = e.target.checked;
    update();
    save();
  });
  $("fogon").addEventListener("change", (e) => {
    S.fogon = e.target.checked;
    update();
    save();
  });
  $("den").addEventListener("change", (e) => {
    S.den = e.target.checked;
    $("nit").checked = S.nit || S.den;
    $("nit").disabled = S.den;
    update();
    save();
  });
  $("model").addEventListener("change", (e) => {
    S.model = +e.target.value;
    renderModels();
    update();
    save();
  });
  // The air source can be picked by the ABG model or in the ABG Models table
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id !== "air" && t.dataset.air === undefined) return;
    const m = S.models[t.id === "air" ? S.model : +t.dataset.air];
    m.b = t.value;
    m.s = m.q = "";
    renderModels();
    update();
    save();
    if ($(t.id)) $(t.id).focus();
  });
  $("models").addEventListener("click", (e) => {
    const d = e.target.dataset.del;
    if (d !== undefined) {
      S.models.splice(+d, 1);
      if (S.model >= +d && S.model > 0) S.model--;
      renderModels();
      update();
      save();
    }
  });
  $("addModel").addEventListener("click", () => {
    S.models.push({ n: "New model", b: "HP-80", s: "", q: "", v: 1000, di: 36, cl: 8 });
    renderModels();
    update();
    save();
    $("m_n" + (S.models.length - 1)).focus();
  });
  // A short message at the bottom of the screen, with an Undo button when undo is given.
  function toast(msg, undo) {
    const t = $("toast");
    t.textContent = msg;
    if (undo) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = "Undo";
      b.onclick = () => {
        undo();
        toast("Undone.");
      };
      t.append(" ", b);
    }
    t.hidden = false;
    clearTimeout(t._h);
    t._h = setTimeout(() => (t.hidden = true), undo ? 8000 : 2200);
  }
  $("resetBtn").addEventListener("click", () => {
    const had = !isStart();
    if (had) setLastJob(JSON.stringify(S));
    startOver();
    renderForm();
    update();
    save();
    toast("Reset to the starting example.", had ? bringBack : null);
  });
  $("backBtn").addEventListener("click", () => {
    bringBack();
    toast("Brought back the last job.");
  });
  $("copyBtn").addEventListener("click", async () => {
    const m = $("copyMsg");
    if (S._r.need) {
      m.textContent = "Fix the inputs first. " + S._r.need;
      return;
    }
    if (exStop(m)) return;
    try {
      await navigator.clipboard.writeText(summary());
      m.textContent = "Copied";
    } catch (e) {
      m.textContent = "Copy blocked by browser";
    }
    setTimeout(() => (m.textContent = ""), 2500);
  });

  // ------------------------------------------------------------------
  // PDF report, US Letter portrait, built with jsPDF + AutoTable.
  // PA() converts text to the character set of the PDF base font.
  // ------------------------------------------------------------------
  const PA = (s) =>
    String(s ?? "")
      .replace(/₂/g, "2")
      .replace(/₅/g, "5")
      .replace(/₃/g, "3")
      .replace(/8\.34×10⁻⁶/g, "0.00000834")
      .replace(/→/g, "->")
      .replace(/−/g, "-")
      .replace(/α/g, "alpha")
      .replace(/β/g, "beta")
      .replace(/≤/g, "<=")
      .replace(/≥/g, ">=")
      .replace(/[“”]/g, '"')
      .replace(/ /g, " ");
  // Logo for the PDF: the header logo image drawn onto a canvas
  function logoPng() {
    return new Promise((res) => {
      try {
        const img = new Image();
        img.onload = () => {
          try {
            const cv = document.createElement("canvas");
            cv.width = 616;
            cv.height = 238;
            cv.getContext("2d").drawImage(img, 0, 0, 616, 238);
            res(cv.toDataURL("image/png"));
          } catch (e) {
            res(null);
          }
        };
        img.onerror = () => res(null);
        img.src = document.querySelector("img.sh-logo").src;
      } catch (e) {
        res(null);
      }
    });
  }
  async function buildPdf() {
    const r = S._r,
      c = S.c,
      { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: "pt", format: "letter" }),
      W = 612,
      H = 792,
      M = 40,
      OR = [247, 152, 42],
      INK = [17, 17, 17],
      SL = [75, 85, 87],
      RU = [214, 217, 218];
    doc.setProperties({
      title: `SludgeHammer Design Report${S.p_name ? " - " + S.p_name : ""}`,
      subject: "ABG, airflow and treatment zone sizing",
      creator: `SludgeHammer Design Calculator ${Calc.VERSION}`,
    });
    const logo = await logoPng();
    const proj = PA(S.p_name || "Untitled project"),
      date = PA($("p_date").value);
    // page 1 header
    if (logo) doc.addImage(logo, "PNG", M, 28, 104, 40);
    else {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.text("SludgeHammer®", M, 55);
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(...INK);
    doc.text("Design Report", W - M, 46, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...SL);
    doc.text("SludgeHammer Group, Ltd., a subsidiary of AK Industries", W - M, 60, { align: "right" });
    doc.setFillColor(...OR);
    doc.rect(M, 78, W - 2 * M, 3, "F");
    doc.setFontSize(9.5);
    doc.setTextColor(...INK);
    doc.setFont("helvetica", "bold");
    doc.text("Project:", M, 98);
    doc.setFont("helvetica", "normal");
    doc.text(proj, M + 42, 98);
    doc.setFont("helvetica", "bold");
    doc.text("Date:", W - M - 150, 98);
    doc.setFont("helvetica", "normal");
    doc.text(date, W - M - 122, 98);
    // KPI band
    const by = 110,
      bh = 84;
    doc.setFillColor(...INK);
    doc.rect(M, by, W - 2 * M, bh, "F");
    const kp = [
      [isFinite(r.n) ? `${r.n} × ${PA(r.m.n)}` : "-", "ABG units"],
      [`${f(r.cfm, 1)} CFM`, "Required airflow"],
      [`${f(r.o2tot, 1)} lb/d`, `O2 demand incl. ${f(+S.res)}% reserve`],
      [`${f(r.volTot)} gal`, `Total system volume (${f(r.hrtTot, 1)} h, ${f(r.hrtSH, 1)} h in the treatment zone)`],
    ];
    const cw = (W - 2 * M) / 4;
    kp.forEach((k, i) => {
      const x = M + 12 + i * cw;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(17);
      doc.setTextColor(...(i === 0 ? OR : [255, 255, 255]));
      doc.text(k[0], x, by + 32);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(201, 207, 208);
      doc.text(doc.splitTextToSize(k[1], cw - 18), x, by + 47);
    });
    doc.setFontSize(8.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...(r.odd ? OR : [60, 207, 142]));
    doc.text(`${r.odd ? "Check the design notes  |  " : ""}Supplied oxygen ${f(r.o2sup, 1)} lb/day  |  Spare oxygen ${f(r.margin, 1)} lb/day`, M + 12, by + bh - 12);
    let y = by + bh + 8;
    const ex = examplesInUse();
    if (ex.length) {
      const lines = doc.splitTextToSize(PA(exLine(ex)), W - 2 * M - 16);
      const hh = lines.length * 11 + 10;
      doc.setDrawColor(...INK);
      doc.setLineWidth(1);
      doc.rect(M, y, W - 2 * M, hh);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...INK);
      doc.text(lines, M + 8, y + 14);
      y += hh + 8;
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...SL);
    const notes = doc.splitTextToSize(PA(`${BASIS_NOTE} ${CHECKED_NOTE}`), W - 2 * M);
    doc.text(notes, M, y + 6);
    y += 8 + notes.length * 10;
    const base = {
      theme: "grid",
      styles: { font: "helvetica", fontSize: 8.5, cellPadding: 3.5, textColor: INK, lineColor: RU, lineWidth: 0.5, overflow: "linebreak" },
      headStyles: { fillColor: INK, textColor: 255, fontStyle: "bold" },
      margin: { left: M, right: M, top: 62, bottom: 52 },
      rowPageBreak: "avoid",
    };
    const T = (o) => {
      doc.autoTable(
        Object.assign({}, base, o, {
          styles: Object.assign({}, base.styles, o.styles || {}),
          margin: Object.assign({}, base.margin, o.margin || {}),
        }),
      );
      return doc.lastAutoTable.finalY;
    };
    const sec = (t) => {
      y += 20;
      if (y > H - 120) {
        doc.addPage();
        y = 72;
      }
      doc.setFillColor(...OR);
      doc.rect(M, y - 9, 4, 12, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(...INK);
      doc.text(t, M + 10, y + 1);
      y += 8;
    };
    // 1 inputs
    sec("Project Inputs");
    const half = (W - 2 * M - 12) / 2;
    const pr = [
      ["BOD5", S.bod_in, S.bod_out],
      ["TSS", S.tss_in, S.tss_out],
      ["FOG", S.fog_in, S.fog_out + (S.fogon ? "" : " (not considered)")],
      ["TKN", S.tkn_in, S.tkn_out + (r.nitOn ? "" : " (not considered)")],
    ];
    if (r.nitOn) pr.push(["Total N (TN)", `${S.tkn_in} (as TKN)`, +S.tn_out > 0 ? S.tn_out : "none entered"]);
    const y1 = T({
      startY: y,
      head: [["Parameter", "Influent, mg/L", "Target, mg/L"]],
      body: pr.map((a) => a.map(PA)),
      tableWidth: half,
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" } },
    });
    const kv = [
      ["Application", APPS[S.app]],
      ["Design flow", `${f(+S.flow)} GPD` + (S.fmode === "est" ? ` (est. ${f(+S.est_n)} ${plural(estUnit())} x ${f(+S.est_gpd)} GPD)` : " (known)")],
      ["Influent strengths", S.src === "typ" ? "Typical for application" : "Sampled"],
      ["Influent alkalinity", isBlank(S.alk) ? "Not entered" : `${f(+S.alk)} mg/L as CaCO3`],
      ["Nitrification", r.nitOn ? "Yes" : "No"],
      ["Denitrification", r.denOn ? "Yes (anoxic zone + recirculation)" : denText(r)],
      ["ABG (aerobic bacterial generator)", `${PA(r.m.n)}, ${PA(airName(r.m))}, ${f(r.q / LPCF, 2)} CFM each`],
      ["Air pressure at the blower", `${f(r.air.psi, 2)} psi${r.m.b ? ` (HiBlow maximum ${f(r.air.max, 2)} psi)` : ""}`],
      ["Liquid depth", `${f(+S.depthIn)} in (model minimum ${f(+r.m.di)} in)`],
      ["Diffuser submersion", `${f(S.sub)} in (${f(+r.m.cl)} in off floor)`],
      ["Wastewater correction (alpha)", `${ALPHA} (fixed). No correction for dissolved oxygen, beta or temperature.`],
      ["Oxygen design reserve", `${f(+S.res)}%`],
      ["FOG / grease interceptor", S.fogon ? "Considered" : "Not considered"],
    ];
    if (S.fogon) kv.push(["GI hours of operation / pump-out", `${f(+S.gi_hours)} h / ${f(+S.gi_pump)} days`]);
    const y2 = T({
      startY: y,
      head: [["Design basis", "Value"]],
      body: kv,
      tableWidth: half,
      margin: { left: M + half + 12 },
      columnStyles: { 0: { cellWidth: 110 } },
    });
    y = Math.max(y1, y2);
    // 2 zones
    sec("Treatment Zones");
    y = T({
      startY: y,
      head: [["#", "Zone", "Recommended, gal", "Design, gal", "Basis"]],
      body: [
        ...r.zones.map((z, i) => [String(i + 1), PA(z.n), z.off ? "-" : f(z.rec), z.off ? offText(z).toLowerCase() : f(z.v) + (z.adj ? " *" : ""), PA(z.d)]),
        ["", "Total system volume", "", f(r.volTot), `${f(r.hrtTot, 1)} h total retention at design flow, ${f(r.hrtSH, 1)} h in the treatment zone${r.zones.some((z) => z.adj) ? ". * Adjusted from recommended." : ""}`],
      ],
      columnStyles: {
        0: { cellWidth: 20, halign: "center" },
        1: { cellWidth: 120, fontStyle: "bold" },
        2: { cellWidth: 86, halign: "right" },
        3: { cellWidth: 62, halign: "right" },
      },
      didParseCell: (d) => {
        if (d.section === "body" && d.row.index === r.zones.length) {
          d.cell.styles.fontStyle = "bold";
          d.cell.styles.fillColor = [253, 240, 224];
        }
        if (d.section === "body" && d.column.index === 0 && d.row.index < r.zones.length) {
          d.cell.styles.fillColor = OR;
          d.cell.styles.fontStyle = "bold";
        }
      },
    });
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(...SL);
    doc.text("Minimum working volumes. Tank count and layout are up to the designer.", M, y + 10);
    y += 14;
    // 3 effluent
    sec("Treatment Results");
    const er = [...document.querySelectorAll("#effl tr")].map((tr) => {
      const td = tr.cells,
        nm = td[0].childNodes[0].textContent,
        // keep the line break before "Predicted ..."
        sub = [...(td[0].querySelector("div")?.childNodes || [])].map((n) => (n.nodeName === "BR" ? "\n" : n.textContent)).join("");
      return [PA(nm), PA(sub), PA(td[1].textContent), PA(td[2].textContent), PA(td[3].textContent)];
    });
    y = T({
      startY: y,
      head: [["Parameter", "Influent -> target", "Load in, lb/d", "Removal", "Status"]],
      body: er,
      columnStyles: { 2: { halign: "right" }, 3: { halign: "right" } },
      didParseCell: (d) => {
        if (d.section === "body" && d.column.index === 4) {
          const t = d.cell.raw;
          d.cell.styles.fontStyle = "bold";
          d.cell.styles.textColor = /Not considered|No data|No target|90% or less/.test(t)
            ? SL
            : /Needs|Not achievable|too small/.test(t)
              ? [196, 22, 28]
              : /High removal|Over recirculation/.test(t)
                ? [163, 90, 0]
                : [10, 122, 75];
        }
      },
    });
    // 4 notes
    const wn = [...document.querySelectorAll("#warns li")].map((l) => PA(l.textContent));
    if (wn.length) {
      sec("Design Notes");
      y = T({
        startY: y,
        body: wn.map((t) => ["•", t]),
        theme: "plain",
        styles: { cellPadding: 2.5, lineWidth: 0 },
        columnStyles: { 0: { cellWidth: 12 } },
      });
    }
    // 5 worked calc
    sec("Calculation Details");
    const cr = [...document.querySelectorAll("#calc tr")].map((tr) =>
      tr.classList.contains("sec")
        ? [{ content: PA(tr.textContent), colSpan: 3, styles: { fontStyle: "bold", fillColor: [253, 240, 224] } }]
        : [
            PA(tr.cells[0].textContent),
            (() => {
              const sy = tr.cells[1].querySelector(".sym");
              const eq = [...tr.cells[1].childNodes]
                .filter((n) => n !== sy)
                .map((n) => n.textContent)
                .join("");
              return sy ? PA(sy.textContent) + "\n" + PA(eq) : PA(eq);
            })(),
            PA(tr.cells[2].textContent),
          ],
    );
    y = T({
      startY: y,
      head: [["Step", "Equation", "Result"]],
      body: cr,
      columnStyles: { 0: { cellWidth: 130 }, 1: { textColor: [75, 85, 87] }, 2: { halign: "right", cellWidth: 105, fontStyle: "bold" } },
    });
    // 6 constants
    sec("Design Settings & Fixed Values");
    y = T({
      startY: y,
      head: [["Constant", "Value", "Unit", "Source"]],
      body: [
        ...CDEF.map(([k, l, u, s]) => [PA(l), String(c[k]), PA(u), PA(s) + " (setting)"]),
        ...FIXED.map(([k, l, u, s]) => [PA(l), String(c[k]), PA(u), PA(s) + " (fixed)"]),
        ...typRows().map(([l, v, u, s]) => [PA(l), PA(v), PA(u), PA(s) + " (fixed)"]),
      ],
      columnStyles: { 1: { halign: "right", cellWidth: 55 }, 2: { cellWidth: 110 }, 3: { cellWidth: 110 } },
    });
    // 7 sources
    sec("Sources & Limitations");
    const sp = [...document.querySelectorAll(".src p")].map((p) => PA(p.textContent));
    y = T({
      startY: y,
      body: sp.map((t) => [t]),
      theme: "plain",
      styles: { fontSize: 8, cellPadding: 2.5, textColor: SL, lineWidth: 0 },
    });
    // headers/footers
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      if (i > 1) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(...INK);
        doc.text("SludgeHammer Design Report", M, 36);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(...SL);
        doc.text(`${proj}  |  ${date}`, W - M, 36, { align: "right" });
        doc.setFillColor(...OR);
        doc.rect(M, 42, W - 2 * M, 1.5, "F");
      }
      doc.setDrawColor(...RU);
      doc.setLineWidth(0.5);
      doc.line(M, H - 40, W - M, H - 40);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...SL);
      doc.text("For design guidance only. Final designs must meet local regulations. © 2026 SludgeHammer Group, Ltd., a subsidiary of AK Industries.", M, H - 28);
      doc.text(`SludgeHammer Design Calculator, version ${Calc.VERSION} (released ${Calc.RELEASE_DATE}).`, M, H - 18);
      doc.text(`Page ${i} of ${n}`, W - M, H - 28, { align: "right" });
    }
    return doc;
  }
  $("pdfBtn").addEventListener("click", async () => {
    const m = $("copyMsg");
    if (!window.jspdf || !window.jspdf.jsPDF) {
      m.textContent = "The PDF library didn't load. Reload the page and try again.";
      return;
    }
    if (S._r.need) {
      m.textContent = "Fix the inputs first. " + S._r.need;
      return;
    }
    if (exStop(m)) return;
    m.textContent = "Building PDF…";
    try {
      const doc = await buildPdf();
      const fn =
        ("SludgeHammer Design Calc - " + (S.p_name || "Untitled project") + ($("p_date").value ? " - " + $("p_date").value : ""))
          .replace(/[^\p{L}\p{N} ._-]+/gu, " ")
          .replace(/\s+/g, " ")
          .trim() + ".pdf";
      doc.save(fn);
      m.textContent = "PDF saved";
    } catch (e) {
      m.textContent = "Could not build PDF";
      console.error(e);
    }
    setTimeout(() => (m.textContent = ""), 4000);
  });

  // Start
  $("appVer").textContent = `Version ${Calc.VERSION}, released ${Calc.RELEASE_DATE}.`;
  $("basisNote").textContent = BASIS_NOTE;
  $("checkedNote").textContent = CHECKED_NOTE;
  load();
  try {
    setLastJob(localStorage.getItem(LAST_KEY));
  } catch (e) {}
  renderForm();
  update();
}
