/* Candidate repairs for the "one late barrel closes the seller" rule, tried in memory only. Run: node audit/freeze_fix.js */
const fs = require("fs"), path = require("path"); const { both, buildOilNetwork, real } = require("./lab.js");
const text = fs.readFileSync(path.join(__dirname, "../archive/simulator_v3_baseline/simulation/js/model.js"), "utf8"), r1 = (x) => Math.round(x * 10) / 10, sum = (v) => v.reduce((a, b) => a + b, 0);
const OLD = "(unfilled[a] > 1e-6 * (orders[k] + 1) ? 0 : routes[k].capacity - orders[k])"; if (text.split(OLD).length !== 2) throw new Error("model.js changed");
const make = (rule) => { const box = { exports: {} }; new Function("module", "window", text.replace(OLD, rule))(box, undefined); return box.exports; };
const engines = { "as built": real,
  "open if at least 95% delivered": make("(unfilled[a] > 0.05 * orders[k] + 1e-6 ? 0 : routes[k].capacity - orders[k])"),
  "room x share delivered^10": make("(routes[k].capacity - orders[k]) * (orders[k] > 1e-9 ? Math.pow(shipped[k] / orders[k], 10) : 0)"),
  "room x share delivered^30": make("(routes[k].capacity - orders[k]) * (orders[k] > 1e-9 ? Math.pow(shipped[k] / orders[k], 30) : 0)") };
const net = buildOilNetwork(2019), grid = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
// wrong-way steps: how often, and by how much, "passed on" RISES while spare rises
for (const [name, eng] of Object.entries(engines)) for (const target of ["SAU", "RUS", "USA", "MEAST"]) {
  const a = grid(0, 0.1, 20).map((spare) => both(net, { target, spare }, eng).m.passedOn), w = grid(0.1, 0.8, 14).map((switching) => both(net, { target, switching }, eng).m.passedOn);
  const up = sum(a.slice(1).map((x, i) => Math.max(0, x - a[i]))), rev = w.slice(2).filter((x, i) => (x - w[i + 1]) * (w[i + 1] - w[i]) < 0).length, f = both(net, { target }, eng), fr = f.run.frames[7], p = f.run.net;
  const idle = sum(p.ids.map((id, i) => (i === f.run.target ? 0 : Math.max(0, p.exportsOf[i] * 1.03 - sum(p.routes.map((r, k) => (r.from === i ? fr.shipped[k] : 0)))))));
  console.log(`${name.padEnd(32)} ${target.padEnd(5)} default: lost ${r1(f.m.lost)}, passed on ${r1(f.m.passedOn)} | wrong-way rise over spare 0-10%: ${r1(up)} (start ${r1(a[0])}) | reversals over switching 10-80%: ${rev} of 13 | idle export ability month 7: ${r1(idle)}`); }
