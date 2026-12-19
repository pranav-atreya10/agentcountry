/* Structural checks. Run: node audit/checks.js */
const { real, both, buildOilNetwork, lossByNode } = require("./lab.js");
const { runOne, combinations } = require("../archive/simulator_v3_baseline/simulation/tools/experiment.js");
const plan = require("../archive/simulator_v3_baseline/experiments/main.json");
const YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024], sum = (v) => v.reduce((a, b) => a + b, 0), r1 = (x) => Math.round(x * 10) / 10;

// 1. Does the order of places or routes matter?
{ const net = buildOilNetwork(2019); let worst = 0;
  const flip = { ...net, countries: net.countries.slice().reverse(), routes: net.routes.slice().sort((a, b) => (a[1] + a[0] < b[1] + b[0] ? -1 : 1)) };
  for (const { id } of net.countries) { const a = real.simulate(net, { ...net.settings, target: id }), b = real.simulate(flip, { ...net.settings, target: id });
    a.frames.forEach((f, t) => a.net.ids.forEach((p, i) => { worst = Math.max(worst, Math.abs(f.shortage[i] - b.frames[t].shortage[b.net.index.get(p)])); })); }
  console.log("1. Reordered input, largest change in any shortage:", worst); }

// 2. Model production against EIA production (they differ where exports exceed known supply)
for (const y of YEARS) { const net = buildOilNetwork(y), p = real.prepare(net);
  const off = p.ids.map((id, i) => [id, r1(p.production[i] - net.countries[i].quality.produced)]).filter((x) => Math.abs(x[1]) > 0.5);
  if (off.length) console.log("2. Model production above EIA,", y, JSON.stringify(off)); }

// 3. Stocks: do they ever refill, and how fast can they drain?
{ const net = buildOilNetwork(2019); let refilled = 0, drawn = 0, fastest = 0;
  for (const { id } of net.countries) { const run = real.simulate(net, { ...net.settings, target: id, stockDays: 30 });
    run.frames.forEach((f) => { refilled += sum(f.stored); drawn += sum(f.drawn); f.drawn.forEach((d, i) => { if (run.net.demand[i] > 100 && i !== run.target) fastest = Math.max(fastest, d / run.net.demand[i]); }); }); }
  console.log("3. 40 targets, 30 days of stock: drawn", r1(drawn), "refilled", r1(refilled), "(thousand b/d x months); fastest draw, share of use in one month, not the target:", r1(fastest * 100) + "%"); }

// 4. Supplier choice: how concentrated, how much room, does anything exceed limits
for (const y of [2019, 2023]) { const net = buildOilNetwork(y), p = real.prepare(net); let single = [], few = 0;
  p.ids.forEach((id, i) => { const q = p.routes.filter((r) => r.to === i); if (p.importsOf[i] > 50 && q.length < 3) single.push(id + ":" + q.length); });
  const cap = sum(p.routes.map((r) => r.capacity - r.flow)), spareX = sum(p.exportsOf) * 0.03;
  console.log("4.", y, "buyers (>50 kb/d) with under 3 suppliers:", single.join(" ") || "none", "| unused route room", r1(cap), "kb/d against spare exports", r1(spareX), "kb/d: ratio", r1(cap / spareX)); }

// 5. Cliff: a seller that delivers 99.99% counts as having no room at all
{ const net = { countries: ["A", "B", "C", "E"].map((id) => ({ id, demand: id === "C" ? 20 : id === "E" ? 0.01 : 0 })), routes: [["A", "C", 10, 10], ["B", "C", 10, 30], ["B", "E", 0.01, 0.01]] };
  for (const cut of [0, 1e-5, 1e-3]) { // B loses a tiny bit; A is the target
    const n2 = { ...net }; const run = real.simulate(n2, { target: "A", severity: 1, spare: 0.5, switching: 1, startStep: 0, duration: 99, returnRate: 0, steps: 6, exportHit: 1 });
    if (cut === 0) console.log("5. C's order to B by month, spare 50%:", run.frames.map((f) => r1(f.orders[1])).join(" "), "| shipped", run.frames.map((f) => r1(f.shipped[1])).join(" ")); } }
for (const target of ["SAU", "RUS"]) { const net = buildOilNetwork(2019), row = [];
  for (let s = 0; s <= 0.1001; s += 0.01) row.push(r1(both(net, { target, spare: s }).m.passedOn)); console.log("5. passed on as spare goes 0 to 10%,", target, row.join(" ")); }

// 6. Month to month swings in one seller's total orders during a steady disruption
{ const net = buildOilNetwork(2019), run = real.simulate(net, { ...net.settings, duration: 20, steps: 22 }), p = run.net;
  const total = (f, i) => sum(p.routes.map((r, k) => (r.from === i ? f.orders[k] : 0)));
  for (const id of ["SAU", "RUS", "MEAST", "USA", "NAFR"]) { const i = p.index.get(id); console.log("6. orders to", id.padEnd(5), "as % of normal:", run.frames.map((f) => Math.round((100 * total(f, i)) / p.exportsOf[i])).join(" ")); } 
  console.log("6. world shortage % by month:", run.frames.map((f) => r1(100 * f.shortageShare)).join(" ")); }

// 7. Is the run long enough, and is a misspelled setting caught?
{ const net = buildOilNetwork(2019); let late = 0, who = ""; for (const { id } of net.countries) for (const switching of [0, 0.4, 0.8]) { const f = real.simulate(net, { ...net.settings, target: id, switching }).frames.at(-1); if (f.shortageShare > late) { late = f.shortageShare; who = id; } }
  console.log("7. Largest world shortage left in the last month:", late, who);
  let msg = "accepted silently"; try { runOne({ year: 2019, stokDays: 60 }); } catch (e) { msg = "rejected"; } console.log("7. Misspelled setting 'stokDays':", msg);
  const a = JSON.stringify(runOne({ year: 2019, target: "SAU" }).result), b = JSON.stringify(runOne({ year: 2019, target: "SAU" }).result); console.log("7. Same run twice identical:", a === b); }

// 8. The planned grid, WITHOUT running it
{ const g = combinations(plan.grid); console.log("8. Planned runs:", g.length, "| with switching 0, where 'passed on' is 0 by definition:", g.filter((c) => c.switching === 0).length); }

// 9. Same loss of production: how much do exports fall, and where does the difference come from
for (const hp of [0, 0.5, 1]) for (const exportHit of [0, 1]) { const net = buildOilNetwork(2019), run = real.simulate(net, { ...net.settings, switching: 0, spare: 0, severity: 0.3, homePriority: hp, exportHit }), p = run.net, i = p.index.get("SAU"), f = run.frames[3];
  const x = sum(p.routes.map((r, k) => (r.from === i ? f.shipped[k] : 0))); console.log(`9. SAU loses 30% of output, homePriority ${hp}, exportHit ${exportHit}: exports -${r1(100 * (1 - x / p.exportsOf[i]))}%, home -${r1(100 * f.shortage[i] / p.demand[i])}%, barrels lost ${r1(p.production[i] - f.produced[i])} = exports ${r1(p.exportsOf[i] - x)} + home ${r1(f.shortage[i])}, output able but unsold ${r1(p.production[i] * 0.7 - f.produced[i])}`); }
