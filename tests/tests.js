/*
 * TDH & Flow Calculator - automated test suite.
 * Open tests/run.html in a browser (served from the project folder) to run.
 *
 * Every scenario is checked against independent hand-calculation formulas written
 * here (not taken from js/calc.js), and the generated report is checked against the
 * engine results.
 */
(function (root) {
  'use strict';
  const C = root.Calc;

  // ------------------------------------------------------------ independent formulas
  const G = 32.174, FT = 2.307;
  const ORIF = 448.831 * Math.PI / 576 * Math.sqrt(2 * G);       // gpm = ORIF·Cd·d²·√h
  const vel = (Q, d) => (Q / 448.831) / (Math.PI / 4 * Math.pow(d / 12, 2));   // ft/s
  const hv = v => v * v / (2 * G);
  const hw = (Q, L, d, Cc) => (Q > 0 && L > 0) ? 4.52 * FT * L * Math.pow(Q, 1.852) / (Math.pow(Cc, 1.852) * Math.pow(d, 4.8704)) : 0;
  const gpf = d => Math.PI / 4 * Math.pow(d / 12, 2) * 7.48052;
  const n = v => { const x = parseFloat(v); return Number.isFinite(x) ? x : 0; };
  const clone = o => JSON.parse(JSON.stringify(o));
  const near = (a, b, rel, abs) => Math.abs(a - b) <= Math.max(abs || 1e-6, (rel || 1e-6) * Math.abs(b));

  // ------------------------------------------------------------ bookkeeping
  let checks = 0, runs = 0;
  const fails = [], notes = [];
  function check(cond, where, msg) { checks++; if (!cond) fails.push(`${where}: ${msg}`); return cond; }
  function note(where, msg) { notes.push(`${where}: ${msg}`); }

  /** Finds non-finite numbers anywhere in an object (functions skipped). */
  function badNumbers(obj, path, seen, out) {
    if (obj === null || obj === undefined) return out;
    if (typeof obj === 'number') { if (!Number.isFinite(obj)) out.push(path); return out; }
    if (typeof obj !== 'object' || seen.has(obj)) return out;
    seen.add(obj);
    for (const k of Object.keys(obj)) {
      if (typeof obj[k] === 'function') continue;
      if (['hMin', 'pMin', 'drawdown', 'tankDrawdown', 'minDose', 'minGross', 'manifold'].includes(k) && obj[k] === null) continue;
      badNumbers(obj[k], path + '.' + k, seen, out);
    }
    return out;
  }

  const txt = html => { const d = document.createElement('div'); d.innerHTML = html; return d; };
  const numIn = s => { const m = String(s).replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN; };

  // ------------------------------------------------------------ scenario checks
  function verify(name, s, R) {
    runs++;
    if (!check(R.errors.length === 0, name, 'unexpected input error: ' + R.errors.join('; '))) return;
    const bad = badNumbers(R, 'R', new Set(), []);
    check(bad.length === 0, name, 'non-finite values at ' + bad.slice(0, 5).join(', '));

    const set = s.settings, Cpvc = n(set.cPVC), sf = n(set.frictionSF);
    const Qd = R.design.Q;

    R.scenarios.forEach(sc => {
      const w = `${name} [${sc.label}]`;
      // TDH = sum of its parts
      const sum = sc.lift + sc.segTotal + sc.valveLoss + sc.addonTotal + sc.teeLoss + sc.hNet;
      check(near(sum, sc.TDH, 1e-9, 1e-9), w, `TDH ${sc.TDH} != sum of parts ${sum}`);
      check(near(sc.lift, n(s.lift), 0, 1e-12), w, 'static head not equal to input');

      // manifold / header inlet tee: K(tee branch) × v²/2g at the manifold velocity, only where a manifold serves 2+ connections
      const sp = R.model && R.model.spec;
      if (sp && sp.nConn > 1) {
        const Qin = sp.manFeed === 'center' ? sc.Q / 2 : sc.Q;
        const exp = n(set.K.teeBr) * hv(vel(Qin, sp.dMan));
        check(near(sc.teeLoss, exp, 1e-6, 1e-9), w, `inlet tee loss ${sc.teeLoss} vs ${exp}`);
        if (sc.net) check(near(Qin, sc.net.Qhalf, 1e-9, 1e-9), w, `tee flow ${Qin} vs manifold inlet flow ${sc.net.Qhalf}`);
      } else check(sc.teeLoss === 0 && !sc.tee, w, 'inlet tee added without a manifold');

      // force main segments vs independent formulas
      sc.segs.forEach(g => {
        const d = C.pipeId(g.pipe, 'x');
        const v = vel(sc.Q, d);
        check(near(g.v, v, 1e-4), w, `${g.label} velocity ${g.v} vs ${v}`);
        if (set.method !== 'DW') check(near(g.hf, hw(sc.Q, g.L, d, Cpvc), 1e-4, 1e-9), w, `${g.label} hf ${g.hf} vs ${hw(sc.Q, g.L, d, Cpvc)}`);
        let K = n(g.kOther !== undefined ? 0 : 0);
        const seg = s.transport[g.key];
        K = n(seg.kOther);
        C.FITTINGS.forEach(f => { K += n(seg.fit[f.k]) * n(set.K[f.k]); });
        check(near(g.sumK, K, 1e-9, 1e-9), w, `${g.label} ΣK ${g.sumK} vs ${K}`);
        check(near(g.hm, K * hv(v), 1e-4, 1e-9), w, `${g.label} minor loss`);
        check(near(g.total, (g.hf + g.hm) * (1 + sf / 100), 1e-9, 1e-9), w, `${g.label} total with safety factor`);
        check(near(g.vol, g.L * gpf(d), 1e-6, 1e-9), w, `${g.label} volume`);
      });

      // indexing valve and supplemental device scaling
      if (s.valve.use) {
        const qref = n(s.valve.q) > 0 ? n(s.valve.q) : Qd;
        const exp = (s.valve.unit === 'psi' ? n(s.valve.loss) * FT : n(s.valve.loss)) * Math.pow(sc.Q / qref, 2);
        check(near(sc.valveLoss, exp, 1e-9, 1e-9), w, `valve loss ${sc.valveLoss} vs ${exp}`);
      } else check(sc.valveLoss === 0, w, 'valve loss without valve');
      const expAdd = (s.addons || []).filter(a => n(a.val) !== 0).reduce((t, a) => {
        const qref = n(a.q) > 0 ? n(a.q) : Qd;
        return t + (a.unit === 'psi' ? n(a.val) * FT : n(a.val)) * Math.pow(sc.Q / qref, 2);
      }, 0);
      check(near(sc.addonTotal, expAdd, 1e-9, 1e-9), w, `supplemental losses ${sc.addonTotal} vs ${expAdd}`);

      // distribution network
      const net = sc.net;
      if (net) {
        const model = R.model;
        const target = sc.flush ? sc.flush.hEnd : model.hEnd;
        const minEnd = Math.min(...net.conns.map(c => c.hEnd));
        check(near(minEnd, target, 0, 2e-4), w, `critical distal head ${minEnd} vs target ${target}`);
        const qsum = net.conns.reduce((t, c) => t + c.qConn, 0);
        check(near(net.Q, qsum * net.mult, 1e-9, 1e-9), w, `network flow ${net.Q} vs Σ connections ${qsum}×${net.mult}`);
        check(near(sc.Q, net.Q, 1e-12, 1e-12), w, 'scenario flow != network flow');
        // outlet-by-outlet check of the critical lateral
        const rows = net.criticalRows.rows;
        const endFlow = sc.flush ? sc.flush.qFlush : 0;
        const qRows = rows.reduce((t, r) => t + r.q, 0);
        check(near(net.criticalRows.Q, qRows + endFlow, 1e-9, 1e-9), w, 'critical lateral flow != Σ outlet flows');
        rows.forEach(r => {
          let qe;
          if (s.systemType === 'lpd') qe = r.h > 0 ? ORIF * n(s.lpd.cd) * Math.pow(n(s.lpd.orifice), 2) * Math.sqrt(r.h) : 0;
          else if (s.systemType === 'spray') qe = r.h > 0 ? n(s.spray.ratedQ) * Math.pow((r.h / FT) / n(s.spray.ratedP), n(s.spray.x)) : 0;
          else if (s.drip.emType === 'npc') qe = r.h > 0 ? (n(s.drip.emQ) / 60) * Math.pow((r.h / FT) / n(s.drip.emPref), n(s.drip.emX)) : 0;
          else qe = r.h > 0 ? n(s.drip.emQ) / 60 : 0;
          check(near(r.q, qe, 1e-6, 1e-9), w, `outlet ${r.i} flow ${r.q} vs ${qe} at h=${r.h}`);
        });
        // independent step calculation of the critical lateral (Hazen-Williams only)
        if (set.method !== 'DW') {
          const run = model.spec.run;
          const Cl = s.systemType === 'drip' ? n(s.drip.latC) : Cpvc;
          const tot = run.firstLen + (run.n - 1) * run.spacing;
          const slope = tot > 0 ? run.dz / tot : 0;
          let H = net.criticalRows.hEnd, Q = endFlow + rows[rows.length - 1].q;
          for (let i = rows.length - 2; i >= 0; i--) { H += hw(Q, run.spacing, run.d, Cl) + slope * run.spacing; Q += rows[i].q; }
          H += hw(Q, run.firstLen, run.d, Cl) + slope * run.firstLen;
          check(near(H, net.criticalRows.hIn, 1e-6, 1e-6), w, `critical lateral inlet head ${net.criticalRows.hIn} vs independent ${H}`);
        }
        // a variation above the design limit must raise a caution
        const lim = s.systemType === 'lpd' ? n(s.lpd.maxVar) : s.systemType === 'spray' ? n(s.spray.maxVar) : (s.drip.emType === 'npc' ? 10 : Infinity);
        if (sc === R.design && net.variation > lim) check(R.checks.some(c => c.level === 'warn' && /variation|differential/.test(c.text)), w, `variation ${net.variation.toFixed(1)}% > ${lim}% with no caution`);
      }
    });

    // volumes
    const V = R.volumes;
    check(near(V.beforeValve, V.discharge + V.before, 1e-12, 1e-12), name, 'volume upstream total');
    check(near(V.afterValve, V.after + V.manifold + V.laterals, 1e-12, 1e-12), name, 'volume downstream total');
    Object.values(V.items).forEach(it => { if (it) check(near(it.vol, it.L * gpf(it.d), 1e-9, 1e-9) && near(it.L, it.count * it.lenEach, 1e-12, 1e-12), name, `${it.label} volume item`); });

    // dosing
    const ds = R.dose;
    if (ds.valid) {
      if (ds.mode === 'timed') {
        check(near(ds.netDose * ds.totalDoses, n(s.dose.gpd), 1e-9), name, 'timed: net dose × doses != daily flow');
        check(near(ds.offMin + ds.runMin, 1440 / ds.totalDoses, 1e-9), name, 'timed: ON + OFF != cycle');
      } else {
        check(near(ds.netDose, ds.grossDose - ds.drainback, 1e-12, 1e-12), name, 'demand: net != gross − drainback');
        check(near(ds.totalDoses * ds.netDose, n(s.dose.gpd), 1e-9), name, 'demand: doses × net != daily flow');
      }
      check(near(ds.runMin * Qd, ds.grossDose, 1e-9), name, 'run time × Q != gross dose');
      check(near(ds.drainback, s.dose.drainback ? V.beforeValve : 0, 1e-12, 1e-12), name, 'drainback volume');
    }

    // system curve: non-decreasing and passes through the design point
    const cv = R.curve;
    for (let i = 1; i < cv.length; i++) {
      if (cv[i].Q < cv[i - 1].Q - 1e-9) { check(false, name, 'system curve flows not sorted'); break; }
      if (cv[i].H < cv[i - 1].H - 1e-6) { check(false, name, `system curve decreases between ${cv[i - 1].Q.toFixed(2)} and ${cv[i].Q.toFixed(2)} gpm`); break; }
    }
    const hAtD = C.interp(cv, R.design.Q);
    check(hAtD !== null && near(hAtD, R.design.TDH, 0.005, 0.05), name, `system curve at design flow ${hAtD} vs TDH ${R.design.TDH}`);

    // report matches the calculations
    let html = '';
    try { html = Report.build(s, R, { system: R.curve, duty: [], pumps: [] }); } catch (e) { check(false, name, 'report threw: ' + e.message); return; }
    // print layout groups (div wrappers) must open and close evenly
    { const o = (html.match(/<div\b/g) || []).length, c = (html.match(/<\/div>/g) || []).length; check(o === c, name, `report has ${o} <div> and ${c} </div>`); }
    check(!/Pipe inside diameters are nominal/.test(html), name, 'report still has the pipe inside diameter note');
    check(!!R.design.net === /evenly spaced/.test(html), name, 'outlet spacing note shown for a design without a distribution network (or missing for one with it)');
    const doc = txt(html);
    const t = doc.textContent;
    const badTxt = t.match(/NaN|undefined|Infinity|\bnull\b|\[object/g);
    check(!badTxt, name, 'report contains ' + (badTxt || []).slice(0, 3).join(', '));
    const sum = doc.querySelectorAll('.summary b');
    check(sum.length === 3 && near(numIn(sum[0].textContent), +R.governing.Q.toFixed(1), 0, 0.051) && near(numIn(sum[1].textContent), +R.governing.TDH.toFixed(1), 0, 0.051), name, 'report summary flow/TDH mismatch');
    const h2 = [...doc.querySelectorAll('h2')].find(h => /Total Dynamic Head/.test(h.textContent));
    if (check(!!h2, name, 'report missing TDH section')) {
      const rows = [...h2.nextElementSibling.querySelectorAll('tbody tr')];
      const iTot = rows.findIndex(r => /Total dynamic head \(ft\)/.test(r.textContent));
      R.scenarios.forEach((sc, j) => {
        const col = r => numIn(r.cells[1 + j].textContent);
        const parts = rows.slice(0, iTot).reduce((t2, r) => t2 + col(r), 0);
        const tot = col(rows[iTot]);
        check(near(tot, +sc.TDH.toFixed(2), 0, 0.006), name, `report TDH ${tot} vs ${sc.TDH.toFixed(2)} (${sc.label})`);
        check(near(parts, tot, 0, 0.011 * iTot + 0.006), name, `report TDH rows sum ${parts.toFixed(2)} vs total ${tot} (${sc.label})`);
        const qr = rows.find(r => /Flow rate \(gpm\)/.test(r.textContent));
        check(qr && near(col(qr), +sc.Q.toFixed(2), 0, 0.006), name, 'report flow row mismatch');
      });
    }
    // every force main pipe appears in the report
    R.design.segs.forEach(g => check(t.includes(C.pipeLabel(g.pipe)), name, `report missing pipe ${C.pipeLabel(g.pipe)}`));

    // diagram renders
    try { const svg = Diagram.render(s, R); check(svg.startsWith('<svg') && !/NaN|undefined/.test(svg), name, 'diagram has NaN/undefined'); }
    catch (e) { check(false, name, 'diagram threw: ' + e.message); }
  }

  // ------------------------------------------------------------ scenario matrix
  function base(type) {
    const s = clone(root.TDHApp.defaultState());
    s.systemType = type;
    return s;
  }
  const variants = {
    method: [s => {}, s => { s.settings.method = 'DW'; }],
    valve: [s => {}, s => { s.valve.use = true; s.valve.zones = 3; s.valve.loss = 4; s.transport.after.pipe.nom = '1.5'; s.transport.after.L = 60; }, s => { s.valve.use = true; s.valve.loss = 2; s.valve.unit = 'psi'; s.valve.q = 30; }],
    addons: [s => { s.addons = []; }, s => { s.addons = [{ label: 'Disc filter', val: 3, unit: 'psi', q: 20 }, { label: 'Meter', val: 1.5, unit: 'ft', q: '' }]; }],
    dose: [s => {}, s => { s.dose.mode = 'demand'; s.dose.drainback = true; s.dose.drawdownIn = 5; s.dose.drawdownGal = 150; }, s => { s.dose.mode = 'demand'; s.dose.drawdownIn = ''; s.dose.drawdownGal = ''; }, s => { s.dose.drainback = true; s.settings.frictionSF = 15; }]
  };
  function product(lists) { return lists.reduce((acc, l) => acc.flatMap(a => l.map(f => a.concat([f]))), [[]]); }

  const systemVariants = {
    lpd: product([
      [s => { s.lpd.sides = 'one'; }, s => { s.lpd.sides = 'both'; }],
      [s => { s.lpd.manFeed = 'end'; }, s => { s.lpd.manFeed = 'center'; }],
      [s => { s.lpd.nLat = 1; }, s => { s.lpd.nLat = 2; }, s => { s.lpd.nLat = 3; }, s => { s.lpd.nLat = 7; }, s => { s.lpd.nLat = 12; }],
      [s => {}, s => { s.lpd.connDz = 0.5; }, s => { s.lpd.connDz = -0.75; s.lpd.latDz = 1.5; }, s => { s.lpd.latDz = -2; }],
      [s => {}, s => { s.lpd.orifice = '0.125'; s.lpd.hEnd = 5; s.lpd.spacing = 2; }, s => { s.lpd.orifice = '0.25'; s.lpd.hEnd = 2; s.lpd.latLen = 80; }]
    ]),
    drip: product([
      [s => {}, s => { s.drip.emType = 'npc'; }],
      [s => { s.drip.flush = true; }, s => { s.drip.flush = false; }, s => { s.drip.flush = true; s.drip.retDz = 30; }],
      [s => { s.drip.nLat = 1; }, s => { s.drip.nLat = 2; }, s => { s.drip.nLat = 9; }],
      [s => {}, s => { s.drip.manFeed = 'center'; s.drip.latDz = 3; s.drip.connDz = 0.5; }]
    ]),
    spray: product([
      [s => { s.spray.nHeads = 1; s.spray.firstLen = 30; }, s => {}, s => { s.spray.nHeads = 12; s.spray.spacing = 20; }],
      [s => {}, s => { s.spray.nBranches = 3; s.spray.branchSpacing = 25; }],
      [s => {}, s => { s.spray.latDz = 6; s.spray.x = 0.46; }]
    ]),
    gravity: [[s => {}], [s => { s.gravity.resid = 0; }]],
    other: [[s => {}], [s => { s.other.resid = 25; s.other.unit = 'psi'; }]],
    discharge: product([
      [s => { s.discharge.mode = 'outfall'; }, s => { s.discharge.mode = 'outfall'; s.discharge.tailwater = 2.5; s.discharge.exitK = 1; }, s => { s.discharge.mode = 'main'; s.discharge.pMax = 35; s.discharge.pMin = ''; }, s => { s.discharge.mode = 'main'; s.discharge.pMax = 35; s.discharge.pMin = 12; }],
      [s => {}, s => { s.lift = -3; }]
    ])
  };

  function runMatrix() {
    Object.entries(systemVariants).forEach(([type, sysList]) => {
      const common = product([variants.method, variants.valve, variants.addons, variants.dose]);
      // full system matrix with every common variant would be large; pair each system variant with a rotating common variant
      sysList.forEach((sv, i) => {
        const picks = [common[i % common.length], common[(i * 7 + 3) % common.length], common[(i * 13 + 5) % common.length]];
        picks.forEach((cv, j) => {
          const s = base(type);
          sv.forEach(f => f(s)); cv.forEach(f => f(s));
          let R;
          try { R = C.compute(s); } catch (e) { check(false, `${type} #${i}.${j}`, 'compute threw: ' + e.message); return; }
          verify(`${type} #${i}.${j}`, s, R);
        });
      });
      // every common variant once on the default system variant
      common.forEach((cv, j) => {
        const s = base(type); cv.forEach(f => f(s));
        verify(`${type} common#${j}`, s, C.compute(s));
      });
    });
  }

  // ------------------------------------------------------------ invalid / edge inputs (must not crash; must give a clear error)
  function runInvalid() {
    const cases = [
      ['blank static head', 'lpd', s => { s.lift = ''; }],
      ['blank force main length', 'lpd', s => { s.transport.before.L = ''; }],
      ['blank discharge assembly length', 'gravity', s => { s.transport.discharge.L = ''; }],
      ['negative force main length', 'lpd', s => { s.transport.before.L = -50; }],
      ['blank zone force main length', 'lpd', s => { s.valve.use = true; s.transport.after.L = ''; }],
      ['blank LPD manifold length', 'lpd', s => { s.lpd.manLen = ''; }],
      ['LPD laterals = 0', 'lpd', s => { s.lpd.nLat = 0; }],
      ['LPD blank lateral length', 'lpd', s => { s.lpd.latLen = ''; }],
      ['LPD zero spacing', 'lpd', s => { s.lpd.spacing = 0; }],
      ['LPD too many orifices for length', 'lpd', s => { s.lpd.nOverride = 40; s.lpd.latLen = 50; s.lpd.spacing = 3; }],
      ['LPD zero residual head', 'lpd', s => { s.lpd.hEnd = 0; }],
      ['1/2" not made in SDR 21', 'lpd', s => { s.transport.before.pipe = { cls: 'PVC SDR 21 (Class 200)', nom: '0.5', id: '' }; }],
      ['Custom pipe with no ID', 'lpd', s => { s.lpd.latPipe = { cls: 'Custom ID', nom: '1', id: '' }; }],
      ['Drip no dripline ID', 'drip', s => { s.drip.latId = ''; }],
      ['Drip zero emitter flow', 'drip', s => { s.drip.emQ = 0; }],
      ['Drip zero minimum pressure', 'drip', s => { s.drip.minP = 0; }],
      ['Spray no head rating', 'spray', s => { s.spray.ratedQ = ''; }],
      ['Spray multiple heads, zero spacing', 'spray', s => { s.spray.spacing = 0; }],
      ['Gravity zero flow', 'gravity', s => { s.gravity.Q = 0; }],
      ['Discharge zero flow', 'discharge', s => { s.discharge.Q = ''; }],
      ['too many LPD laterals', 'lpd', s => { s.lpd.nLat = 100000; }, 'lpd.nLat'],
      ['LPD lateral far too long', 'lpd', s => { s.lpd.latLen = 1e8; }, 'lpd.spacing'],
      ['LPD spacing far too small', 'lpd', s => { s.lpd.spacing = 0.000001; }, 'lpd.spacing'],
      ['too many drip laterals', 'drip', s => { s.drip.nLat = 1e9; }, 'drip.nLat'],
      ['drip spacing far too small', 'drip', s => { s.drip.emSpacing = 0.000001; }, 'drip.emSpacing'],
      ['too many spray heads', 'spray', s => { s.spray.nHeads = 1e8; }, 'spray.nHeads'],
      ['too many spray lines', 'spray', s => { s.spray.nBranches = 1e8; }, 'spray.nBranches'],
      ['head far too high', 'spray', s => { s.spray.nBranches = 10; s.spray.nHeads = 500; }],
      ['Main no max pressure', 'discharge', s => { s.discharge.mode = 'main'; s.discharge.pMax = ''; }],
      ['Main min > max', 'discharge', s => { s.discharge.mode = 'main'; s.discharge.pMax = 10; s.discharge.pMin = 20; }]
    ];
    cases.forEach(([name, type, f, path]) => {
      const s = base(type); f(s);
      let R;
      const t0 = performance.now();
      try { R = C.compute(s); } catch (e) { check(false, 'invalid: ' + name, 'compute threw instead of reporting an error: ' + e.message); return; }
      check(R.errors.length > 0, 'invalid: ' + name, 'no error reported');
      check(performance.now() - t0 < 1000, 'invalid: ' + name, 'took longer than 1 second');
      if (path) check(R.errorPath === path, 'invalid: ' + name, `message should be at ${path}, found ${R.errorPath}`);
      try { const h = Report.build(s, R, null); check(!/NaN|undefined/.test(txt(h).textContent), 'invalid: ' + name, 'error report contains NaN/undefined'); }
      catch (e) { check(false, 'invalid: ' + name, 'report threw: ' + e.message); }
      try { Diagram.render(s, R); } catch (e) { check(false, 'invalid: ' + name, 'diagram threw: ' + e.message); }
    });

    // inputs that are valid but should raise a caution
    const cautions = [
      ['timed dosing, run longer than cycle', 'gravity', s => { s.gravity.Q = 2; s.dose.drainback = true; s.dose.dosesPerDay = 400; }, /dose cycle is only/],
      ['demand: drawdown < drainback', 'lpd', s => { s.dose.mode = 'demand'; s.dose.drainback = true; s.dose.drawdownGal = 10; }, /does not exceed the drainback/],
      ['valve with no zone force main', 'lpd', s => { s.valve.use = true; s.transport.after.L = 0; }, /zone force main/],
      ['high manifold velocity', 'lpd', s => { s.lpd.nLat = 10; }, /manifold inlet velocity/],
      ['LPD large variation', 'lpd', s => { s.lpd.latLen = 120; s.lpd.latPipe.nom = '1'; }, /exceeds the 10% design limit/],
      ['drip inlet over max pressure', 'drip', s => { s.drip.maxP = 12; }, /exceeds the 12 psi maximum/],
      ['drainback with a check valve', 'lpd', s => { s.dose.drainback = true; }, /weep hole/],
      ['negative static head', 'gravity', s => { s.lift = -4; }, /siphoning/],
      ['submerged outfall', 'discharge', s => { s.discharge.tailwater = 2; }, /flap gate/],
      ['LPD dose below minimum multiple', 'lpd', s => { s.dose.minMult = 5; s.dose.dosesPerDay = 40; }, /less than 5 × the lateral volume/],
      ['LPD demand: minimum drawdown stated', 'lpd', s => { s.dose.minMult = 5; s.dose.mode = 'demand'; s.dose.drawdownGal = ''; }, /drawdown volume must be at least/]
    ];
    // minimum dose multiple of 0 (the default) turns the minimum dose check off
    {
      const s = base('lpd'); s.dose.dosesPerDay = 40; const R = C.compute(s);
      check(s.dose.minMult === 0 && R.dose.minDose === null && !R.checks.some(c => /lateral volume/.test(c.text)), 'minimum dose off', 'minimum dose check raised with a multiple of 0');
      const h = txt(Report.build(s, R, null)).textContent;
      check(!/Minimum dose/.test(h), 'minimum dose off', 'report shows a minimum dose with a multiple of 0');
    }
    // a typed 0 is a valid static head and force main length, and the LPD starting example raises no caution
    { const s = base('lpd'); s.lift = 0; s.transport.before.L = 0; check(C.compute(s).errors.length === 0, 'typed zero', 'a typed 0 was rejected'); }
    { const w = C.compute(base('lpd')).checks.filter(c => c.level === 'warn'); check(w.length === 0, 'LPD starting example', 'raises a caution: ' + w.map(c => c.text).join(' | ')); }
    cautions.forEach(([name, type, f, re]) => {
      const s = base(type); f(s);
      const R = C.compute(s);
      check(R.errors.length === 0 && R.checks.some(c => re.test(c.text)), 'caution: ' + name, 'expected caution not raised' + (R.errors.length ? ' (error: ' + R.errors[0] + ')' : ''));
    });
  }

  // ------------------------------------------------------------ engineering trend checks
  function runTrends() {
    const tdh = (type, f) => { const s = base(type); f(s); const R = C.compute(s); return R.errors.length ? NaN : R.design.TDH; };
    const q = (type, f) => { const s = base(type); f(s); const R = C.compute(s); return R.errors.length ? NaN : R.design.Q; };
    const t = (name, cond) => check(cond, 'trend: ' + name, 'trend not as expected');
    t('longer force main → higher TDH', tdh('lpd', s => { s.transport.before.L = 300; }) > tdh('lpd', s => {}));
    t('larger force main → lower TDH', tdh('lpd', s => { s.transport.before.pipe.nom = '3'; }) < tdh('lpd', s => {}));
    t('more static head → TDH up by same amount', near(tdh('lpd', s => { s.lift = 15; }) - tdh('lpd', s => {}), 10, 1e-9, 1e-9));
    t('higher residual head → more LPD flow', q('lpd', s => { s.lpd.hEnd = 8; }) > q('lpd', s => {}));
    t('larger orifice → more LPD flow', q('lpd', s => { s.lpd.orifice = '0.25'; }) > q('lpd', s => {}));
    t('more laterals → more LPD flow', q('lpd', s => { s.lpd.nLat = 8; }) > q('lpd', s => {}));
    t('center-fed manifold → TDH ≤ end-fed', tdh('lpd', s => { s.lpd.manFeed = 'center'; s.lpd.nLat = 8; }) <= tdh('lpd', s => { s.lpd.nLat = 8; }) + 1e-9);
    t('safety factor raises TDH', tdh('lpd', s => { s.settings.frictionSF = 20; }) > tdh('lpd', s => {}));
    t('C = 130 raises TDH vs C = 150', tdh('lpd', s => { s.settings.cPVC = 130; }) > tdh('lpd', s => {}));
    const hwT = tdh('lpd', s => {}), dwT = tdh('lpd', s => { s.settings.method = 'DW'; });
    t('Darcy-Weisbach within 15% of Hazen-Williams (PVC)', Math.abs(dwT - hwT) / hwT < 0.15);
    { const s = base('drip'); const R = C.compute(s); t('drip flushing flow > dosing flow', R.scenarios[1].Q > R.scenarios[0].Q); t('drip flushing TDH > dosing TDH', R.scenarios[1].TDH > R.scenarios[0].TDH); }
    { const a = q('spray', s => {}), b = q('spray', s => { s.spray.nBranches = 3; s.spray.branchSpacing = 10; s.spray.manPipe.nom = '3'; }); t('3 identical spray lines ≈ 3× flow', b > 2.85 * a && b < 3.01 * a); }
    { const a = q('lpd', s => { s.lpd.nLat = 4; }), b = q('lpd', s => { s.lpd.nLat = 4; s.lpd.sides = 'both'; }); t('4 laterals one side vs both sides: flows within 3%', Math.abs(a - b) / a < 0.03); }
    t('uphill laterals need more head than level', tdh('lpd', s => { s.lpd.latDz = 2; }) > tdh('lpd', s => {}));
    t('PC drip: flow independent of pressure margin', near(q('drip', s => { s.drip.minP = 20; }), q('drip', s => {}), 1e-9));
    t('outfall tailwater adds head 1:1', near(tdh('discharge', s => { s.discharge.tailwater = 3; }) - tdh('discharge', s => {}), 3, 1e-9, 1e-9));
    t('sewer main: TDH rises 2.307 ft per psi', near(tdh('discharge', s => { s.discharge.mode = 'main'; s.discharge.pMax = 31; }) - tdh('discharge', s => { s.discharge.mode = 'main'; s.discharge.pMax = 30; }), FT, 1e-6));
  }

  // ------------------------------------------------------------ hand calculations (documented textbook values)
  function runHandCalcs() {
    const h = (name, got, exp, tol) => check(near(got, exp, tol), 'hand calc: ' + name, `${got} vs expected ${exp}`);
    h('3/16" orifice, Cd 0.6, 5 ft → 0.926 gpm', C.orificeQ(0.1875, 5, 0.6), 0.926, 0.002);
    h('1/8" orifice, Cd 0.6, 5 ft → 0.412 gpm', C.orificeQ(0.125, 5, 0.6), 0.4117, 0.002);
    h('HW 100 ft 2" Sch 40 @ 50 gpm, C150 → ~4.0 ft', C.frictionLoss(50, 100, 2.067, { method: 'HW', C: 150 }), 4.03, 0.02);
    h('velocity 2" Sch 40 @ 50 gpm → 4.78 ft/s', C.velocity(50, 2.067), 4.78, 0.005);
    h('volume 2" Sch 40 → 0.1743 gal/ft', C.galPerFt(2.067), 0.1743, 0.002);
    h('1 psi → 2.307 ft', C.FT_PER_PSI, 2.307, 1e-9);
    // HW and DW agree for smooth PVC at moderate Reynolds number
    const hwv = C.frictionLoss(30, 100, 1.61, { method: 'HW', C: 150 }), dwv = C.frictionLoss(30, 100, 1.61, { method: 'DW', eps: 5e-6 });
    check(Math.abs(hwv - dwv) / hwv < 0.12, 'hand calc: HW vs DW 1-1/2" @ 30 gpm', `${hwv.toFixed(3)} vs ${dwv.toFixed(3)}`);
  }

  // ------------------------------------------------------------ pump library checks
  function runPumps() {
    PumpData.BUILTIN_PUMPS.forEach(p => {
      const w = 'pump ' + p.name;
      check(p.pts.length >= 3, w, 'fewer than 3 curve points');
      check(p.pts[0].Q === 0, w, 'curve does not start at shutoff (0 gpm)');
      for (let i = 1; i < p.pts.length; i++) {
        check(p.pts[i].Q > p.pts[i - 1].Q, w, `flow not increasing at point ${i}`);
        check(p.pts[i].H <= p.pts[i - 1].H, w, `head rises with flow at point ${i}`);
      }
      check(PumpData.PUMP_CATEGORIES.some(c => c.id === p.category), w, 'unknown category');
      check(!!p.source, w, 'no source document');
    });
    // oversized pump on drip: field pressure at the operating point must be flagged over the emitter maximum
    {
      const sd = base('drip'); sd.drip.emType = 'npc'; const Rd = C.compute(sd);
      const big = PumpData.BUILTIN_PUMPS.find(p => p.id === 'ashland-20cpm');
      const fp = C.fieldPressureCheck(sd, Rd, C.operatingPoint(big.pts, Rd.curve));
      check(fp && fp.over, 'pump field pressure', 'Ashland 20CPM on default drip should exceed the 45 psi emitter maximum' + (fp ? ` (got ${fp.psi.toFixed(1)} psi)` : ' (no result)'));
      const small = PumpData.BUILTIN_PUMPS.find(p => p.id === 'liberty-fl30');
      const op = C.operatingPoint(small.pts, Rd.curve), fp2 = C.fieldPressureCheck(sd, Rd, op);
      check(!op || (fp2 && !fp2.over), 'pump field pressure', 'FL30 should not exceed the emitter maximum');
    }
    // whenever a pump curve physically crosses the system curve, an operating point must be found
    ['lpd', 'drip', 'spray', 'gravity', 'other', 'discharge'].forEach(type => {
      const st = base(type); if (type === 'drip') st.drip.emType = 'npc';
      const Rt = C.compute(st);
      PumpData.BUILTIN_PUMPS.forEach(p => {
        const sorted = p.pts.slice().sort((a, b) => a.Q - b.Q);
        const end = sorted[sorted.length - 1];
        const sysAt0 = C.interp(Rt.curve, 0), sysAtEnd = C.interp(Rt.curve, end.Q);
        if (sysAt0 !== null && sysAtEnd !== null && sorted[0].H > sysAt0 && end.H < sysAtEnd) {
          check(!!C.operatingPoint(p.pts, Rt.curve), `pump ${p.name} on ${type}`, 'curves cross but no operating point reported');
        }
      });
    });
    // operating point lies on both curves
    const s = base('lpd'); const R = C.compute(s);
    PumpData.BUILTIN_PUMPS.forEach(p => {
      const op = C.operatingPoint(p.pts, R.curve);
      if (op) {
        const hp = C.interp(p.pts, op.Q), hs = C.interp(R.curve, op.Q);
        check(near(hp, op.H, 0.01, 0.1) && near(hs, op.H, 0.02, 0.3), 'pump ' + p.name, `operating point not on both curves (${op.Q.toFixed(1)} gpm: pump ${hp}, system ${hs}, op ${op.H})`);
      }
    });
  }

  // ------------------------------------------------------------ input plausibility cautions
  function runPlausibility() {
    const has = R => R.checks.some(c => /^Check the input:/.test(c.text));
    // defaults for every system type must not raise a plausibility caution
    ['lpd', 'drip', 'spray', 'gravity', 'other', 'discharge'].forEach(type => {
      const R = C.compute(base(type));
      check(!has(R), 'plausibility: default ' + type, 'defaults raise a plausibility caution: ' + R.checks.filter(c => /^Check the input:/.test(c.text)).map(c => c.text).join(' | '));
    });
    const cases = [
      ['drip emitter spacing in feet', 'drip', s => { s.drip.emSpacing = 2; }, /emitter spacing is 2 in/],
      ['drip emitter flow in gpm', 'drip', s => { s.drip.emQ = 0.01; }, /emitter flow is 0.01 gph/],
      ['LPD residual entered as large value', 'lpd', s => { s.lpd.hEnd = 25; }, /distal residual head is 25 ft/],
      ['LPD lateral length label', 'lpd', s => { s.lpd.latLen = 200; }, /Check the input: LPD lateral length/],
      ['static head 500 ft', 'lpd', s => { s.lift = 500; }, /static head is 500 ft/],
      ['discharge assembly 200 ft', 'lpd', s => { s.transport.discharge.L = 200; }, /discharge assembly length/],
      ['demand drawdown height in feet', 'lpd', s => { s.dose.mode = 'demand'; s.dose.drawdownIn = 1.5; s.dose.drawdownGal = 120; }, /float drawdown height is 1.5 in/],
      ['demand height and volume mismatched', 'lpd', s => { s.dose.mode = 'demand'; s.dose.drawdownIn = 10; s.dose.drawdownGal = 10000; }, /1000.0 gal\/in/],
      ['Cd typo', 'lpd', s => { s.lpd.cd = 6; }, /discharge coefficient is 6/],
      ['spray pressure out of range', 'spray', s => { s.spray.reqP = 150; s.spray.maxP = 200; }, /minimum pressure at last head is 150 psi/],
      ['design flow over 500 gpm', 'other', s => { s.other.Q = 800; }, /design flow is 800.0 gpm/]
    ];
    cases.forEach(([name, type, f, re]) => {
      const s = base(type); f(s);
      let R; try { R = C.compute(s); } catch (e) { check(false, 'plausibility: ' + name, 'compute threw: ' + e.message); return; }
      check(R.checks.some(c => c.level === 'warn' && re.test(c.text)), 'plausibility: ' + name, 'expected caution not raised' + (R.errors.length ? ' (error: ' + R.errors[0] + ')' : ''));
    });
    // a timed-dosing tank volume left blank must not raise a caution
    { const s = base('lpd'); s.dose.galPerIn = ''; check(!has(C.compute(s)), 'plausibility: blank gal/in', 'caution raised for a blank optional input'); }
  }

  // ------------------------------------------------------------ reference cases (outside answers, tests/reference-cases.js)
  function deepMerge(base, over) {
    if (Array.isArray(over)) return over.slice();
    if (over && typeof over === 'object' && base && typeof base === 'object' && !Array.isArray(base)) {
      const out = Object.assign({}, base);
      Object.keys(over).forEach(k => { out[k] = deepMerge(base[k], over[k]); });
      return out;
    }
    return over === undefined ? base : over;
  }
  const refs = [];
  function runReference() {
    refs.length = 0;
    const list = root.REFERENCE_CASES || [];
    const ids = new Set();
    list.forEach(rc => {
      const w = 'reference ' + rc.id;
      check(!ids.has(rc.id), w, 'duplicate id'); ids.add(rc.id);
      check(!!rc.source, w, 'no source recorded');
      const s = deepMerge(clone(root.TDHApp.defaultState()), rc.project ? (rc.project.state || rc.project) : (rc.inputs || {}));
      let R; try { R = C.compute(s); } catch (e) { check(false, w, 'compute threw: ' + e.message); return; }
      if (R.errors.length) { check(false, w, 'input error: ' + R.errors.join('; ')); return; }
      const fl = R.scenarios.length > 1 ? R.scenarios[1] : null;
      const got = { Q: R.governing.Q, TDH: R.governing.TDH, flushQ: fl && fl.Q, flushTDH: fl && fl.TDH, netDose: R.dose && R.dose.valid ? R.dose.netDose : null };
      const rows = [];
      Object.keys(rc.expect || {}).forEach(k => {
        const exp = rc.expect[k];
        if (exp === null || exp === undefined) return;
        const g = got[k];
        const t = Object.assign({ pct: 3, abs: 0.5 }, (rc.tol || {})[k] || {});
        if ((rc.tol || {})[k] && !('pct' in rc.tol[k])) t.pct = 0;
        if ((rc.tol || {})[k] && !('abs' in rc.tol[k])) t.abs = 0;
        const diff = g === null || g === undefined ? NaN : g - exp;
        const ok = Number.isFinite(diff) && Math.abs(diff) <= Math.max(t.abs, t.pct / 100 * Math.abs(exp));
        rows.push({ k, exp, got: g, diff, pct: exp ? 100 * diff / exp : NaN, ok, tol: t });
        if (rc.status === 'active') check(ok, w, `${k} = ${Number.isFinite(g) ? g.toFixed(3) : g}, expected ${exp} (tolerance ${t.pct}% or ${t.abs})`);
      });
      refs.push({ id: rc.id, title: rc.title, source: rc.source, status: rc.status || 'pending', why: rc.why || '', rows });
    });
  }

  // ------------------------------------------------------------ release: page cache-busting matches the version
  // index.html (TDH & Flow Calculator) and design.html (SludgeHammer Design Calculator).
  function runRelease() {
    for (const [page, min] of [['index.html', 10], ['design.html', 7]]) {
      let html = '';
      try { const x = new XMLHttpRequest(); x.open('GET', '../' + page, false); x.send(); html = x.status === 200 ? x.responseText : ''; } catch (e) { html = ''; }
      if (!html) { note('release', `could not read ${page} to check the ?v= links`); continue; }
      const links = html.match(/(?:src|href)="(?:js|css|fonts)\/[^"]+"/g) || [];
      check(!/<(?:script|link)[^>]+(?:src|href)="https?:/.test(html), 'release', `${page} loads a script, style or font from another site`);
      check(links.length >= min, 'release', `expected ${min} local script/style links in ${page}, found ${links.length}`);
      links.forEach(l => check(l.includes('?v=' + C.VERSION + '"'), 'release', `${l} in ${page} does not end in ?v=${C.VERSION} (VERSION in js/calc.js)`));
    }
  }

  // Brand selection by web address, and brand names in the report.
  function runBrand() {
    if (!root.pickBrand || !root.BRANDS) { check(false, 'brand', 'js/brand.js is not loaded'); return; }
    const id = (host, search) => root.pickBrand({ hostname: host, search: search || '' }).id;
    check(id('hydro-action.github.io') === 'hydroaction', 'brand', 'hydro-action.github.io should show Hydro-Action');
    check(id('calc.sludgehammer.net') === 'sludgehammer', 'brand', 'a sludgehammer host name should show SludgeHammer');
    check(id('sludgehammer.github.io') === 'sludgehammer', 'brand', 'sludgehammer.github.io should show SludgeHammer');
    check(id('localhost', '?brand=sludgehammer') === 'sludgehammer', 'brand', '?brand=sludgehammer should override');
    check(id('calc.sludgehammer.net', '?brand=hydroaction') === 'hydroaction', 'brand', '?brand=hydroaction should override');
    check(id('localhost', '?brand=other') === 'hydroaction', 'brand', 'an unknown brand should fall back to Hydro-Action');
    const keep = root.BRAND;
    const s = base('lpd'), R = C.compute(s);
    Object.values(root.BRANDS).forEach(b => {
      root.BRAND = b;
      const h = Report.build(s, R, { system: R.curve, duty: [], pumps: [] });
      const t = txt(h).textContent;
      check(t.includes(b.company.replace(/&amp;/g, '&')), 'brand', `${b.id} report should name ${b.company}`);
      check(h.includes(b.calcName), 'brand', `${b.id} report stamp should name the ${b.name} calculator`);
      check(t.includes('For design guidance only. Final designs must meet local regulations.'), 'brand', `${b.id} report should have the design guidance statement`);
      check(h.includes('src="' + b.reportLogo + '"'), 'brand', `${b.id} report should use ${b.reportLogo}`);
      Object.values(root.BRANDS).filter(o => o !== b).forEach(o => check(!t.includes(o.name), 'brand', `${b.id} report mentions ${o.name}`));
      [b.logo, b.reportLogo].forEach(f => {
        let ok = false; try { const x = new XMLHttpRequest(); x.open('GET', '../' + f, false); x.send(); ok = x.status === 200; } catch (e) { ok = false; }
        check(ok, 'brand', `logo file ${f} is missing`);
      });
    });
    root.BRAND = keep;
  }

  // Starting example values stay marked until changed or confirmed, and the report lists the ones left.
  function runExamples() {
    const A = root.TDHApp, w = 'examples';
    const fresh = A.withState({});
    check(fresh.examples.includes('lift') && fresh.examples.includes('transport.before.L') && fresh.examples.includes('lpd.nLat'), w, 'a new project should mark the job inputs as examples');
    check(!fresh.examples.some(p => /^(settings|chart|info|valve)\.|\.cd$|\.maxVar$/.test(p)), w, 'design criteria or project details are marked as examples');
    const old = clone(fresh); delete old.examples; old.lift = 12;
    const opened = A.withState(old);
    check(!opened.examples.includes('lift') && opened.examples.includes('transport.before.L'), w, 'an older project should mark only the values still at their starting value');
    check(A.withState(Object.assign(clone(fresh), { examples: [] })).examples.length === 0, w, 'confirmed values came back as examples');
    const S = A.getState(), keep = clone(S);
    Object.assign(S, clone(fresh), { systemType: 'lpd' });
    const names = A.examplesInUse().names;
    check(names.includes('Static head (elevation lift)') && names.includes('Force main fittings') && names.includes('Orifice spacing'), w, `the LPD example list is missing a field: ${names.join(', ')}`);
    check(!names.some(n => /drip|spray|zone force main/i.test(n)), w, `fields this project doesn't use are listed: ${names.join(', ')}`);
    S.examples = [];
    check(A.examplesInUse().names.length === 0, w, 'values listed after they were confirmed');
    Object.keys(S).forEach(k => delete S[k]); Object.assign(S, keep);
    const s = base('lpd'), R = C.compute(s), data = { system: R.curve, duty: [], pumps: [] };
    const withEx = txt(Report.build(s, R, data, ['Force main length', 'Orifice spacing'])).textContent;
    check(/still uses starting example values/.test(withEx) && withEx.includes('Force main length, Orifice spacing'), w, 'the report does not list the example values left');
    const without = txt(Report.build(s, R, data, [])).textContent;
    check(!/starting example/.test(without), w, 'the report warns with no example values left');
    check(without.includes(C.CHECKED_NOTE), w, 'the report does not say what the results were checked against');
  }

  // Number boxes accept a comma between thousands. Anything else that isn't a plain number is refused.
  function runEntry() {
    const w = 'entry';
    const cases = [['1,200', 1200], ['1200', 1200], ['1,200.5', 1200.5], ['12,345,678', 12345678], ['.5', 0.5], ['-3', -3], ['  42 ', 42], ['', ''],
      ['1,5', NaN], ['1200,000', NaN], ['12 ft', NaN], ['abc', NaN], ['1 200', NaN], ['.', NaN], [',', NaN]];
    for (const [t, want] of cases) {
      const got = C.readEntry(t);
      check(Number.isNaN(want) ? Number.isNaN(got) : got === want, w, `"${t}" reads as ${got}, should be ${want}`);
    }
    // A box takes its own unit and refuses any other.
    for (const [t, u, want] of [['12 ft', 'ft', 12], ['12ft.', 'ft', 12], ["4'", 'ft', 4], ['4 in', 'in', 4], ['4"', 'in', 4], ['1,200 GPD', 'gpd', 1200], ['1200 gal/day', 'GPD', 1200],
      ['30 %', '%', 30], ['5 fps', 'ft/s', 5], ['250 mg/L', 'mg/L', 250], ['12 psi', 'ft', NaN], ['12 ft', 'psi', NaN], ['12 gal/in', 'in', NaN], ['12 gal/in', 'gal/in', 12], ['5 gph', 'h', NaN],
      ['12 min', 'in', NaN], ['ft', 'ft', NaN], ['1,5 ft', 'ft', NaN], ['12 ft', '', NaN], ['', 'ft', '']]) {
      const got = C.readEntry(t, u);
      check(Number.isNaN(want) ? Number.isNaN(got) : got === want, w, `"${t}" in a ${u || 'plain'} box reads as ${got}, should be ${want}`);
    }
    // The pump calculator stores what a box reads as.
    const S = root.TDHApp.getState(), keep = clone(S), page = document.getElementById('page-params');
    if (page) {
      const box = document.createElement('input');
      box.dataset.path = 'lift'; box.dataset.type = 'num'; page.appendChild(box);
      const put = v => { box.value = v; box.dispatchEvent(new Event('input', { bubbles: true })); };
      put('1,200'); check(S.lift === 1200, w, `"1,200" in static head stored ${S.lift}`);
      put('1,5'); check(S.lift === '', w, `"1,5" in static head stored ${S.lift}, should be blank`);
      box.dispatchEvent(new Event('focusout', { bubbles: true }));
      box.remove();
    }
    Object.keys(S).forEach(k => delete S[k]); Object.assign(S, keep);
    localStorage.setItem('tdhcalc.current', JSON.stringify(keep));
  }

  // Runs a check that saves things, then puts this browser's saved projects and pumps back.
  function withSaved(fn) {
    const all = () => Object.keys(localStorage).filter(k => k.startsWith('tdhcalc.'));
    const before = all().map(k => [k, localStorage.getItem(k)]);
    try { fn(); } finally {
      all().forEach(k => localStorage.removeItem(k));
      before.forEach(([k, v]) => localStorage.setItem(k, v));
    }
  }

  // Unsaved work has to survive starting or opening another project, even after the Undo message is gone.
  function runUnsaved() {
    const w = 'unsaved work', byId = id => document.getElementById(id), app = root.TDHApp;
    if (!byId('btnNew')) return;
    withSaved(() => {
      localStorage.removeItem('tdhcalc.aside'); localStorage.removeItem('tdhcalc.projects');
      const main = document.querySelector('main');
      const name = v => { const b = document.createElement('input'); b.dataset.path = 'info.name'; main.appendChild(b); b.value = v; b.dispatchEvent(new Event('input', { bubbles: true })); b.remove(); };
      const aside = () => JSON.parse(localStorage.getItem('tdhcalc.aside') || '[]');
      name('Job A');
      byId('btnNew').click();
      check(app.getState().info.name !== 'Job A' && aside().length === 1 && aside()[0].state.info.name === 'Job A', w, 'a new project did not keep the unsaved one');
      byId('btnNew').click();
      check(aside().length === 1, w, 'an untouched project was kept as unsaved work');
      const link = document.querySelector('#page-start [data-aside]');
      check(!!link && /Job A \(unsaved changes\)/.test(link.textContent), w, 'the unsaved work is not listed under Recent projects');
      if (link) link.click();
      check(app.getState().info.name === 'Job A' && aside().length === 0 && localStorage.getItem('tdhcalc.unsaved') === 'true', w, 'the unsaved work did not open again as unsaved');
      byId('btnNew').click();
      const undo = byId('toast').querySelector('button');
      if (undo) undo.click();
      check(app.getState().info.name === 'Job A' && aside().length === 0, w, 'Undo after New did not bring the project back');
      byId('btnSave').click();
      name('Job B');
      byId('btnNew').click();
      const open = document.querySelector('#page-start [data-open]');
      check(!!open && open.textContent === 'Job A', w, 'the saved project was changed by unsaved work');
      if (open) open.click();
      check(app.getState().info.name === 'Job A' && aside().length === 1 && aside()[0].state.info.name === 'Job B', w, 'the saved copy and the unsaved copy got mixed up');
      for (let i = 0; i < 14; i++) { name('Job ' + i); byId('btnNew').click(); }
      check(aside().length === 10 && aside()[0].state.info.name === 'Job 13', w, `${aside().length} unsaved copies are kept, should be the last 10`);
      byId('btnNew').click();
    });
  }

  // A blank or unreadable point on a pump curve is never read as zero.
  function runCurveGap() {
    const w = 'pump curve point', byId = id => document.getElementById(id), chart = document.getElementById('page-chart');
    if (!chart || !document.querySelector('.tabs')) return;
    withSaved(() => {
      root.TDHApp.openPumpDialog();
      byId('pAdd').click();
      const point = () => document.querySelector('[data-pt="1"][data-f="H"]');
      const saved = () => JSON.parse(localStorage.getItem('tdhcalc.pumps')).pop();
      const put = v => { point().value = v; point().oninput(); point().onchange(); };
      const msg = () => point().closest('td').querySelector('.field-err');
      const used = () => { const s = root.TDHApp.getState(); s.chart.selected = [saved().id]; return root.TDHApp.chartData().pumps[0]; };
      put('1,5');
      check(saved().pts[1].H === '' && !!msg(), w, `"1,5" stored ${JSON.stringify(saved().pts[1])}${msg() ? '' : ' with no message'}`);
      check(used().gap && used().pts.length === 0 && !used().op, w, 'a curve with a blank point is still used');
      put('');
      check(saved().pts[1].H === '' && !!msg(), w, 'a blank point was stored as a number or has no message');
      put('65 ft');
      check(saved().pts[1].H === 65 && point().value === '65' && !msg() && !used().gap, w, `"65 ft" stored ${JSON.stringify(saved().pts[1])}`);
      byId('pDel').click();
      root.TDHApp.getState().chart.selected = [];
      byId('pumpDialog').close();
    });
  }

  // Opening a project file must not let it put HTML on the page.
  function runFileSafety() {
    const bad = '140<img src=x onerror=alert(1)>';
    const st = clone(root.TDHApp.defaultState());
    st.systemType = 'drip'; st.drip.latC = bad; st.drip.emX = bad; st.valve.unit = bad; st.info.name = 'Tank <2> & "A"';
    st.addons = [{ label: '2" meter', val: 1, unit: bad, q: '' }];
    const c = root.TDHApp.withState(st);
    check(!/<img/.test(JSON.stringify(c)), 'file safety', 'HTML kept in a number or list value');
    check(c.info.name === st.info.name && c.addons[0].label === '2" meter', 'file safety', 'typed text was changed');
    const plain = clone(root.TDHApp.withState({}));
    check(JSON.stringify(root.TDHApp.withState(plain)) === JSON.stringify(plain), 'file safety', 'a normal project changed when opened');
    check(!txt(Report.build(st, C.compute(st), null)).querySelector('li img, td img, .w img, .eq img'), 'file safety', 'report shows HTML from a project value');
  }

  // ------------------------------------------------------------ SludgeHammer Design Calculator
  // Types inputs into design.html (loaded in a frame by run.html) and compares what the page shows
  // with the formulas below, which are written here and not taken from js/design.js.
  function runDesign(win) {
    const d = win.document, $ = id => d.getElementById(id);
    // Types a value and leaves the box, the way a person would. type() leaves it out of the box's focus.
    const type = (id, v) => { $(id).value = v; $(id).dispatchEvent(new win.Event('input', { bubbles: true })); };
    const leave = id => $(id).dispatchEvent(new win.Event('focusout', { bubbles: true }));
    const set = (id, v) => { type(id, v); leave(id); };
    const tick = (id, on) => { if ($(id).checked !== on && !$(id).disabled) $(id).click(); };
    const num = t => parseFloat(String(t).replace(/,/g, ''));
    const LB = 8.34e-6, GAL = 7.48052, up = v => Math.ceil(v / 10 - 1e-9) * 10;
    const start = { flow: 1500, bod_in: 500, bod_out: 60, tss_in: 300, tss_out: 60, fog_in: 150, fog_out: 25, tkn_in: 60, tkn_out: 10, tn_out: '', alk: 400, depthIn: 60, res: 10, gi_hours: 12, gi_pump: 90 };
    const reset = () => {
      tick('den', false); tick('nit', true); tick('fogon', true);
      Object.keys(start).forEach(k => set(k, start[k]));
    };
    const notesText = () => $('warns').textContent;

    // A fresh page marks the starting example values, and the first PDF click names them instead of building it.
    // Hidden boxes (Bedrooms, while the flow is known) stay marked until they're used, so they aren't counted.
    const exCount = () => [...d.querySelectorAll('input.ex, select.ex')].filter(e => !e.disabled && !e.closest('[hidden]')).length;
    check(exCount() === 15 && !$('exNote').hidden && /^15 values/.test($('exNoteText').textContent), 'design examples', `a fresh page marks ${exCount()} example values: "${$('exNoteText').textContent}"`);
    $('copyMsg').textContent = '';
    $('pdfBtn').click();
    check(/^Still the starting example: Application, Design flow/.test($('copyMsg').textContent), 'design examples', `the first PDF click says "${$('copyMsg').textContent}"`);
    set('flow', 1600);
    check(!$('flow').classList.contains('ex') && exCount() === 14, 'design examples', 'a changed value is still marked as an example');
    set('flow', 1500);
    $('exOk').click();
    check(exCount() === 0 && $('exNote').hidden, 'design examples', '"These values are right" leaves values marked');
    check($('checkedNote').textContent.includes('not been checked against an outside design'), 'design examples', 'the page does not say what the results were checked against');
    $('copyMsg').textContent = '';

    // Commas, unreadable entries, notes held while typing, the oxygen basis line, and Undo on reset.
    reset();
    const cfmOf = () => $('r_cfm').textContent;
    const plainCfm = cfmOf();
    set('flow', '1,500');
    check(cfmOf() === plainCfm, 'design entry', `"1,500" gives ${cfmOf()} CFM where 1500 gives ${plainCfm}`);
    set('flow', '1,5');
    check(/Design flow isn't a number/.test(notesText()) && $('flow').hasAttribute('aria-invalid'), 'design entry', `"1,5" is not flagged: ${notesText()}`);
    set('flow', 1500);
    check(!$('flow').hasAttribute('aria-invalid') && !/isn't a number/.test(notesText()), 'design entry', 'the flag stays after a good entry');
    type('flow', '');
    check(!/Enter a design flow/.test(notesText()), 'design entry', 'a note shows while the box is still being typed in');
    leave('flow');
    check(/Enter a design flow/.test(notesText()), 'design entry', 'the note does not show after leaving the box');
    set('flow', 1500);
    check(/daily average BOD₅ and TKN loads/.test($('basisNote').textContent) && /92\.331/.test($('basisNote').textContent), 'design entry', 'the page does not say oxygen is based on daily loads');
    // A blank never counts as zero. There's no result, and the message is under the box.
    const shown = () => ['r_n', 'r_cfm', 'r_lpm', 'r_vol', 'r_hrt', 'ztot'].map(id => $(id).textContent);
    const under = id => { const h = $(id).closest('.fld, td, .ci'), m = h && h.querySelector('.boxmsg'); return m ? m.textContent : ''; };
    const good = shown().join();
    for (const [id, bads, msg] of [['flow', ['', '0', '1,5', '1500 psi'], /design flow/i], ['bod_in', [''], /influent BOD/], ['res', [''], /reserve/], ['depthIn', ['', '5', '96'], /[Ll]iquid depth/],
      ['tss_in', [''], /influent TSS/], ['alk', [''], /influent alkalinity/], ['c_loss', [''], /pressure loss/],
      ['gi_hours', ['', '30'], /hours of operation/], ['m_cl0', [''], /diffuser height/], ['m_v0', [''], /gallons per unit/], ['m_di0', [''], /minimum liquid depth/],
      ['c_ststr', [''], /Septic tank BOD/], ['c_gifrac', ['', '0'], /Pump-out/], ['c_hrt', [''], /minimum retention"/]]) {
      const was = $(id).value;
      for (const v of bads) {
        type(id, v);
        check(shown().every(t => t === '–') && !/Spare/.test($('sbar').textContent), 'design blank', `${id} = "${v}" shows ${shown().join(', ')} while typing`);
        check(under(id) === '', 'design blank', `${id} = "${v}" shows a message while typing`);
        leave(id);
        check(shown().every(t => t === '–') && $('r_status').textContent === 'Check inputs', 'design blank', `${id} = "${v}" shows ${shown().join(', ')}`);
        const box = v === '96' ? 'air' : id; // too deep for the blower, so the message is under the air source
        check(msg.test(under(box)) && $(box).hasAttribute('aria-invalid'), 'design blank', `${id} = "${v}" has "${under(box)}" under the box`);
        check(!/\d/.test($('train').textContent + $('effl').textContent + $('calc').textContent), 'design blank', `${id} = "${v}" still shows detail numbers`);
        set(id, was);
        check(shown().join() === good && under(id) === '' && !$(id).hasAttribute('aria-invalid'), 'design blank', `${id} does not come back after "${v}"`);
      }
    }
    set('res', 0); check(shown().every(t => t !== '–'), 'design blank', 'a typed 0 reserve gives no result'); set('res', 10);
    $('fm_est').click(); set('est_n', '');
    check(shown().every(t => t === '–') && /number of/.test(under('est_n')), 'design blank', `a blank unit count shows ${shown().join(', ')} and "${under('est_n')}"`);
    set('est_n', 40); $('fm_known').click(); set('flow', 1500);
    // A box takes its own unit
    set('flow', '1,500 gpd'); check(shown().join() === good && $('flow').value === '1500', 'design entry', `"1,500 gpd" leaves "${$('flow').value}"`);
    set('depthIn', '60 in'); check(shown().join() === good && $('depthIn').value === '60', 'design entry', '"60 in" is not read as 60');
    set('flow', 1500); set('depthIn', 60);

    // A zone volume of 0 removes the zone and what it was counted on for. Blank puts it back.
    {
      const w = 'design zones', n = id => num($(id).textContent), row = k => $('zvs_' + k).textContent, train = () => $('train').textContent;
      const load = 1500 * 500 * LB, perCfm = 1440 * 0.01694 * (52 / 12 * 0.025) * 0.4;
      const cfm = (pre) => (load * pre * 1.5 + 50 * LB * 1500 * 4.6) * 1.1 / perCfm; // worked here, not taken from the page
      const base = shown().join(), vol0 = n('r_vol');
      const near = (a, b) => Math.abs(a - b) < 0.0501;
      check(near(n('r_cfm'), cfm(0.75)), w, `airflow with the tank is ${n('r_cfm')}, expected ${cfm(0.75).toFixed(2)}`);
      set('zv_pri', 0);
      check(near(n('r_cfm'), cfm(1)), w, `airflow without the septic tank is ${n('r_cfm')}, expected ${cfm(1).toFixed(2)}`);
      check(row('pri') === 'Removed' && /Removed/.test(train()) && /Primary Settling.*is removed/.test(notesText()), w, 'the removed tank is not shown as removed');
      const sh = up(Math.max(1500, load / 15 * 1000 * GAL)), gi = num($('zvr_gi').textContent);
      check(n('r_vol') === gi + sh + 250, w, `total without the septic tank is ${n('r_vol')}, expected ${gi + sh + 250}`);
      set('zv_pri', ''); check(shown().join() === base, w, 'a blank does not put the tank back');
      for (const [k, v] of [['clar', 250], ['gi', gi]]) {
        set('zv_' + k, 0); check(n('r_vol') === vol0 - v && near(n('r_cfm'), cfm(0.75)) && row(k) === 'Removed', w, `removing ${k} gives ${shown().join(', ')}`);
        set('zv_' + k, '');
      }
      set('tn_out', 20); tick('den', true); tick('combine', true);
      const tn = () => num((($('effl').textContent.match(/Predicted ([\d.]+)/) || [])[1]) || 0);
      check(tn() === 0 && /Met by denitrification/.test($('effl').textContent), w, 'the TN target should be met with the anoxic zone');
      set('zv_pa', 0);
      const made = 50 - (500 - 60) * 0.05, made75 = 50 - (375 - 60) * 0.05; // nitrate made without and with the septic tank
      check(near(tn(), 10 + made) && /Needs denitrification/.test($('effl').textContent), w, `TN without the anoxic zone is ${tn()}, expected ${10 + made}`);
      check(near(n('r_cfm'), cfm(1)) && row('pa') === 'Removed' && !/Nitrate denitrified/.test($('calc').textContent), w, `removing the primary/anoxic zone gives ${shown().join(', ')}`);
      set('zv_pa', ''); tick('combine', false);
      set('zv_anox', 0);
      check(near(tn(), 10 + made75) && near(n('r_cfm'), cfm(0.75)) && row('anox') === 'Removed' && row('pri') === 'Recommended', w, 'removing only the anoxic zone changed the wrong things');
      set('zv_anox', ''); tick('combine', true); tick('den', false); tick('nit', true); set('tn_out', '');
      // An undersized zone only counts for what its volume does
      for (const v of [1, 375, 750, 1499, 1500, 3000]) {
        set('zv_pri', v);
        const left = 1 - 0.25 * Math.min(1, v / 1500);
        check(near(n('r_cfm'), cfm(left)), w, `a ${v} gal septic tank gives ${n('r_cfm')} CFM, expected ${cfm(left).toFixed(2)}`);
      }
      set('zv_pri', '');
      set('tn_out', 20); tick('den', true); tick('combine', false);
      const pred = () => num($('train').textContent.match(/Predicted effluent TN([\d.]+)/)[1]);
      for (const v of [50, 100, 300, 1000]) {
        set('zv_anox', v);
        const got = Math.min(made75 - 10, v / GAL / 1000 * 5 / (1500 * LB));
        check(Math.abs(pred() - (10 + made75 - got)) < 0.0501, w, `a ${v} gal anoxic zone predicts ${pred()} mg/L TN, expected ${(10 + made75 - got).toFixed(2)}`);
        check(got < made75 - 10 - 0.05 ? /too small/.test($('effl').textContent) && !/Met by/.test($('effl').textContent) && $('r_status').textContent === 'Check the design notes' : /Met by denitrification/.test($('effl').textContent), w, `a ${v} gal anoxic zone shows "${$('effl').textContent}"`);
      }
      check(/Carbon needed \/ available[\d.]+ \/ 4\.69/.test($('train').textContent), w, 'a separate anoxic zone should have the BOD left after the septic tank');
      set('zv_anox', ''); tick('combine', true);
      check(/Carbon needed \/ available[\d.]+ \/ 6\.26/.test($('train').textContent), w, 'a combined tank should have all the influent BOD');
      set('tn_out', ''); check(/total N target/.test(under('tn_out')), w, 'denitrification runs with no TN target');
      tick('den', false); tick('nit', true);
      set('zv_sh', 500); check($('r_status').textContent === 'Check the design notes' && !/Spare/.test($('sbar').textContent), w, 'an overloaded treatment zone still shows as fine'); set('zv_sh', '');
      set('zv_clar', 30); check(/overflow rate/.test(notesText()), w, 'a clarifier over 1,000 GPD/ft² raises no note'); set('zv_clar', '');
      check(/Overflow rate at design flow224 GPD/.test(train()), w, 'the overflow rate of the 250 gal clarifier at 5 ft should be 224'); // 1500 / (250 / 7.48 / 5)
      set('zv_sh', 0); check(shown().every(t => t === '–') && /can't be removed/.test(under('zv_sh')), w, 'the treatment zone can be removed'); set('zv_sh', '');
      set('zv_clar', -5); check(shown().every(t => t === '–') && /below 0/.test(under('zv_clar')), w, 'a negative volume is accepted'); set('zv_clar', '');
      check(shown().join() === base, w, 'the design does not come back after the zones are put back');
    }

    // Blower airflow at depth. The points here were read off the published graphs again, apart from js/blower-data.js.
    {
      const w = 'design blower', B = win.HiBlow, at = (id, kPa) => B.blowerFlow(B.BLOWERS.find(b => b.id === id), kPa);
      const pick = (id, v) => { $(id).value = v; $(id).dispatchEvent(new win.Event('change', { bubbles: true })); };
      check(B.BLOWERS.length === 27 && new Set(B.BLOWERS.map(b => b.id)).size === 27, w, `${B.BLOWERS.length} blowers`);
      for (const b of B.BLOWERS) {
        const p = b.pts;
        check(p.every((q, i) => !i || (q[0] > p[i - 1][0] && q[1] <= p[i - 1][1])), w, `${b.id}: the airflow rises with pressure or the points are out of order`);
        check(Math.abs(p[p.length - 1][0] - b.max) < 1e-9 && p.every(q => q[1] > 0), w, `${b.id}: the curve doesn't end at the maximum pressure`);
        check(Number.isNaN(B.blowerFlow(b, b.max + 0.01)) && B.blowerFlow(b, 0) === p[0][1], w, `${b.id}: airflow outside the curve`);
        if (b.rated) check(Math.abs(at(b.id, b.rated[0]) / b.rated[1] - 1) < 0.1, w, `${b.id}: ${at(b.id, b.rated[0]).toFixed(1)} L/min at its rated pressure, HiBlow lists ${b.rated[1]}`);
      }
      reset();
      // 52 in of water is 1.877 psi. With 0.5 psi of loss that's 2.377 psi or 16.39 kPa, and the HP-80 gives 74.6 L/min there.
      check($('r_psi').textContent === '2.38' && $('m_qa0').textContent === '74.6', w, `at 60 in the page shows ${$('r_psi').textContent} psi and ${$('m_qa0').textContent} L/min`);
      set('c_loss', 0); check($('r_psi').textContent === '1.88' && num($('m_qa0').textContent) > 82, w, 'the pressure loss setting does nothing'); set('c_loss', 0.5);
      // The deepest tank for the HP-80: (25 kPa / 6.895 - 0.5) / 0.0361 + 8 = 94.6 in
      set('depthIn', 94); check($('r_n').textContent !== '–', w, 'no result at 94 in');
      set('depthIn', 95); check($('r_n').textContent === '–' && /maximum is 3\.63 psi/.test(notesText()), w, `95 in gives ${$('r_n').textContent}: ${notesText()}`);
      pick('air', 'HP-120LL'); check($('r_n').textContent !== '–' && $('m_b0').value === 'HP-120LL', w, 'a stronger blower does not fix a deep tank');
      set('depthIn', 60); pick('air', 'HP-40'); check(/coverage/.test(notesText()), w, 'no note for a small blower on the S-86');
      pick('m_b0', ''); check(/Enter an airflow/.test(notesText()) && $('r_n').textContent === '–', w, 'a typed air source starts with an airflow');
      set('m_s0', 'Shop <b>air</b>'); set('m_q0', 80);
      check($('r_n').textContent === '4' && /No pressure curve for the Shop <b>air<\/b>/.test(notesText()) && !$('train').querySelector('dd b'), w, `a typed 80 L/min gives ${$('r_n').textContent} units: ${notesText()}`);
      set('m_q0', ''); check(/Enter an airflow/.test(under('m_q0')), w, 'a blank airflow has no message');
      pick('m_b0', 'HP-80'); check($('warns').children.length === 0 && $('air').value === 'HP-80', w, `going back to the HP-80 leaves "${notesText()}"`);
    }

    set('flow', 2200);
    $('resetBtn').click();
    const undo = $('toast').querySelector('button');
    check(!$('toast').hidden && undo && +$('flow').value === 1500, 'design undo', 'reset does not show Undo or did not reset');
    if (undo) undo.click();
    check(+$('flow').value === 2200, 'design undo', `Undo after reset gives flow ${$('flow').value}`);
    // The job from before a reset can still be brought back after the message is gone
    $('resetBtn').click(); $('toast').hidden = true;
    check(!$('backBtn').hidden, 'design undo', 'no way to bring the last job back after a reset');
    set('flow', 1800);
    $('backBtn').click(); check(+$('flow').value === 2200, 'design undo', `the last job came back with flow ${$('flow').value}`);
    $('backBtn').click(); check(+$('flow').value === 1800, 'design undo', 'the job that was swapped out was lost');
    $('backBtn').click();
    $('exOk').click();

    const jobs = [];
    for (const flow of [300, 1500, 9000]) for (const bod of [200, 500, 1200]) for (const depth of [45, 60, 84])
      for (const [nit, den, combine] of [[false, false, true], [true, false, true], [true, true, true], [true, true, false]])
        for (const fog of [0, 90, 400]) jobs.push({ flow, bod, depth, nit, den, combine, fog, tkn: 40 + bod / 20, tn: flow === 300 ? 14 : 25, res: flow === 9000 ? 20 : 10 });
    for (const j of jobs) {
      runs++;
      reset();
      tick('fogon', j.fog > 0); tick('nit', j.nit); tick('den', j.den); if (j.den) tick('combine', j.combine);
      set('flow', j.flow); set('bod_in', j.bod); set('depthIn', j.depth); set('res', j.res);
      if (j.fog) set('fog_in', j.fog);
      if (j.nit) { set('tkn_in', j.tkn); set('tn_out', j.tn); }
      const w = 'design ' + JSON.stringify(j), Q = j.flow, lb = LB * Q;
      const load = Q * j.bod * LB * 0.75;                                  // after 25% septic tank removal
      const o2 = (load * 1.5 + (j.nit ? (j.tkn - 10) * lb * 4.6 : 0)) * (1 + j.res / 100);
      const perCfm = 1440 * 0.01694 * ((j.depth - 8) / 12 * 0.025) * 0.4;  // S-86 diffuser is 8 in off the floor
      const cfm = o2 / perCfm;
      // HP-80 between its points on the published curve, kPa and L/min
      const kPa = ((j.depth - 8) * 0.0361 + 0.5) * 6.894757;
      const unit = (kPa < 19.9 ? 86 - (kPa - 11.6) * 19.7 / 8.3 : 66.3 - (kPa - 19.9) * 11.2 / 5.1) / 28.3168466;
      const zone = up(Math.max(Q, load / 15 * 1000 * GAL));
      const floor = (zone / GAL / (j.depth / 12)) / (1000 / GAL / 5);
      const count = Math.max(Math.ceil(cfm / unit - 1e-9), Math.ceil(floor - 1e-9), 1);
      const gi = j.fog > 100 ? up(Math.max(Q / 12 * 2.5, Q * j.fog * LB * 0.9 * 90 / 7.6 / 0.25, 750)) : 0;
      let front = up(Q), tnOut = null, ratio = null;
      if (j.den) {
        const bio = Math.max(0, j.bod * 0.75 - 60) * lb * 0.05, made = Math.max(0, (j.tkn - 10) * lb - bio) / lb;
        const tkn = Math.max(0, Math.min(10, j.tkn - bio / lb)), left = Math.min(made, j.tn - tkn);
        const anox = Math.max((made - left) * lb / 5 * 1000 * GAL, Q * 6 / 24);
        front = j.combine ? up(Math.max(Q, anox)) : up(Q) + up(anox);
        tnOut = tkn + left; ratio = Math.max(0, made / (j.tn - tkn) - 1);
      }
      const total = gi + front + zone + up(Q * 4 / 24);
      check(Math.abs(num($('r_cfm').textContent) - cfm) < 0.0501, w, `airflow ${$('r_cfm').textContent}, expected ${cfm.toFixed(2)}`);
      check(num($('r_n').textContent) === count, w, `units ${$('r_n').textContent}, expected ${count}`);
      check(Math.abs(num($('r_lpm').textContent) - count * unit) < 0.0501, w, `supplied airflow ${$('r_lpm').textContent}`);
      check(num($('r_vol').textContent) === total, w, `total volume ${$('r_vol').textContent}, expected ${total}`);
      const spare = count * unit * perCfm - o2, st = $('r_status').textContent;
      check($('warns').children.length ? st === 'Check the design notes' || /^TN target is met/.test($('warns').textContent) : /^Spare oxygen/.test(st) && Math.abs(num(st.replace('Spare oxygen ', '')) - spare) < 0.0501, w, `status "${st}", expected ${spare.toFixed(2)} spare`);
      if (j.den) {
        const t = $('train').textContent;
        const shown = num((t.match(/GPM, ([\d.,]+)× flow/) || [])[1]);
        check(Math.abs(shown - ratio) < 0.0501, w, `recirculation ${shown}× flow, expected ${ratio.toFixed(2)}`);
        check(t.includes(`Predicted effluent TN${tnOut.toFixed(1)} mg/L`), w, `predicted TN should be ${tnOut.toFixed(1)}`);
      }
    }

    // The starting example has no notes
    reset();
    check($('warns').children.length === 0, 'design notes', `the starting example shows "${notesText()}"`);
    check(d.body.textContent.includes(`Version ${C.VERSION}, released ${C.RELEASE_DATE}`), 'design version', 'the page does not show the version');
    check(!/average flow|Oxygen demand met|[Tt]ank depth|Peak daily|peak daily/.test(d.body.textContent), 'design wording', 'old wording is still on the page');
    check([...$('effl').rows].slice(0, 4).every(r => r.cells[3].textContent === '90% or less'), 'design status', 'removal status should read "90% or less"');

    set('tn_out', 20);
    check(/Total N is predicted at 44\.2 mg\/L/.test(notesText()) && $('r_status').textContent === 'Check the design notes', 'design notes', `a missed TN target shows "${notesText()}"`); // 10 + 50 - 315 x 0.05
    set('tn_out', '');
    set('zv_pri', 0); check(/after 0% septic tank removal/.test($('srcLoad').textContent), 'design sources', $('srcLoad').textContent); set('zv_pri', '');
    set('c_ststr', 30); check(/after 30% septic tank removal/.test($('srcLoad').textContent), 'design sources', $('srcLoad').textContent); set('c_ststr', 25);
    check($('r_shh').textContent === '37.4' && $('r_hrt').textContent === '77.4', 'design retention', `${$('r_shh').textContent} h of ${$('r_hrt').textContent} h`); // 2,340 and 4,840 gal at 1,500 GPD

    // Missing inputs stop the PDF. The message names the first one.
    for (const [id, v, msg] of [['flow', '', /design flow/], ['flow', '0', /design flow/], ['bod_in', '', /influent BOD/], ['tkn_in', '', /influent TKN/], ['fog_in', '', /influent FOG/], ['tss_in', '', /influent TSS/], ['alk', '', /influent alkalinity/], ['depthIn', '', /[Ll]iquid depth/], ['depthIn', '20', /minimum of 36 in/], ['gi_hours', '0', /hours of operation/], ['gi_pump', '', /pump-out/]]) {
      reset(); set(id, v);
      $('copyMsg').textContent = '';
      $('pdfBtn').click();
      const m = $('copyMsg').textContent;
      check(/^Fix the inputs first/.test(m) && msg.test(m), 'design PDF', `${id} = "${v}" gives "${m}"`);
      check($('r_status').textContent === 'Check inputs', 'design PDF', `${id} = "${v}" shows "${$('r_status').textContent}"`);
      set(id, start[id]);
      check($('copyMsg').textContent === '', 'design PDF', `the message stays after ${id} is corrected`);
    }

    // Unusual entries raise a note and change the status. The design still runs.
    for (const [id, v, msg] of [['flow', 20, 'design flow'], ['flow', 1e12, 'design flow'], ['bod_in', 9000, 'influent BOD₅'], ['tss_in', 6000, 'influent TSS'], ['fog_in', 3000, 'influent FOG'], ['tkn_in', 900, 'influent TKN'], ['alk', 4000, 'influent alkalinity'],  ['res', 500, 'oxygen design reserve'], ['gi_pump', 900, 'pump-out interval'], ['bod_out', 5000, 'BOD₅ target'], ['tkn_out', 100, 'TKN target']]) {
      reset(); set(id, v);
      check(notesText().includes('Check the') && notesText().includes(msg), 'design range', `${id} = ${v} raises no note`);
      check($('r_status').textContent === 'Check the design notes', 'design range', `${id} = ${v} shows "${$('r_status').textContent}"`);
    }
    reset();
  }

  /** win is the window of design.html. Without it the Design Calculator checks are skipped and a note says so. */
  function run(win) {
    const t0 = performance.now();
    checks = 0; runs = 0; fails.length = 0; notes.length = 0;
    runHandCalcs(); runMatrix(); runInvalid(); runTrends(); runPumps(); runPlausibility(); runReference(); runRelease(); runBrand(); runExamples(); runEntry(); runUnsaved(); runCurveGap(); runFileSafety();
    if (win) runDesign(win); else note('design', 'design.html was not loaded, so the Design Calculator was not checked');
    return { scenarios: runs, checks, fails: fails.slice(), notes: notes.slice(), refs: refs.slice(), version: C.VERSION, ms: Math.round(performance.now() - t0) };
  }

  root.TDHTests = { run };
})(typeof self !== 'undefined' ? self : this);
