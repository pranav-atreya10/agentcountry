/* Why "passed on" jumps, and what stays unused. Run: node audit/cliff.js */
const fs = require("fs"), path = require("path");
const { both, buildOilNetwork, real } = require("./lab.js");
const sum = (v) => v.reduce((a, b) => a + b, 0), r1 = (x) => Math.round(x * 10) / 10;
const file = path.join(__dirname, "..", "archive", "simulator_v3_baseline", "simulation", "js", "model.js"), text = fs.readFileSync(file, "utf8");
/** The same model, except that a seller who delivered at least (1 - t) of an order still counts as having room. */
function tolerant(t) {
  const a = "unfilled[a] > 1e-6 * (orders[k] + 1)"; if (text.split(a).length !== 2) throw new Error("model.js changed");
  const box = { exports: {} }; new Function("module", "window", text.replace(a, `unfilled[a] > ${t} * orders[k] + 1e-6`))(box, undefined); return box.exports;
}
const net = buildOilNetwork(2019);
const f = real.simulate(net, { ...net.settings }).frames[7], p = real.prepare(net);
const out = p.ids.map((_, i) => sum(p.routes.map((r, k) => (r.from === i ? f.shipped[k] : 0)))), ask = p.ids.map((_, i) => sum(p.routes.map((r, k) => (r.from === i ? f.orders[k] : 0))));
console.log("Saudi example, month 7. Sellers (over 100 kb/d): orders % of normal, share of each order delivered, unused export ability kb/d");
let idle = 0; p.ids.forEach((id, i) => { if (p.exportsOf[i] < 1) return; const lim = p.exportsOf[i] * 1.03 * (id === "SAU" ? 0 : 1), left = Math.max(0, lim - out[i]); idle += left; if (p.exportsOf[i] > 100) console.log(" ", id.padEnd(7), r1(100 * ask[i] / p.exportsOf[i]), r1(100 * out[i] / ask[i]), r1(left)); });
console.log("Unused export ability of undisrupted sellers:", r1(idle), "of", r1(0.03 * sum(p.exportsOf.filter((_, i) => p.ids[i] !== "SAU"))), "kb/d, while the world is short", r1(f.totalShortage));
for (const target of ["SAU", "RUS", "USA", "MEAST"]) {
  console.log(target);
  for (const [name, eng] of [["as built", real], ["1% short still counts as open", tolerant(0.01)], ["5%", tolerant(0.05)], ["10%", tolerant(0.1)]]) {
    const row = []; for (const spare of [0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.07, 0.1]) row.push(r1(both(net, { target, spare }, eng).m.passedOn)); console.log("  passed on, spare 0 1 2 3 4 5 7 10%:", row.join(" "), "|", name); }
  const row = []; for (const w of [0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]) row.push(r1(both(net, { target, switching: w }).m.passedOn)); console.log("  passed on, switching 5 10 20 30 40 50 60 70 80%:", row.join(" "));
}
