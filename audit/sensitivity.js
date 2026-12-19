/*
 * One-at-a-time sensitivity, 2019 only, four targets. This is NOT the planned experiment: no other year is
 * run with a disruption, so 2017, 2018 and 2020-2024 stay unseen.   Run: node audit/sensitivity.js
 */
const { both, buildOilNetwork, real } = require("./lab.js");
const sum = (v) => v.reduce((a, b) => a + b, 0), r1 = (x) => Math.round(x * 10) / 10;
const TARGETS = ["SAU", "RUS", "USA", "MEAST"], net = buildOilNetwork(2019), prep = real.prepare(net);
const rank = (v) => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = []; o.forEach(([x], k) => { const same = o.map((q, j) => (q[0] === x ? j : -1)).filter((j) => j >= 0); r[o[k][1]] = sum(same) / same.length; }); return r; };
const corr = (a, b) => { const m = sum(a) / a.length, q = sum(b) / b.length; return sum(a.map((x, i) => (x - m) * (b[i] - q))) / Math.sqrt(sum(a.map((x) => (x - m) ** 2)) * sum(b.map((x) => (x - q) ** 2))); };
const base = Object.fromEntries(TARGETS.map((t) => [t, both(net, { target: t })]));
const likeness = (t, r) => { const keep = prep.ids.map((id, i) => i).filter((i) => i !== base[t].run.target && prep.demand[i] > 50); const share = (L) => keep.map((i) => +(L[i] / prep.demand[i]).toFixed(6)); return corr(rank(share(base[t].loss)), rank(share(r.loss))); };
function line(name, settings, network) {
  const cells = TARGETS.map((t) => { const r = both(network || net, { target: t, ...(typeof settings === "function" ? settings(t) : settings) }); const m = r.m, b = base[t].m;
    return `${r1(m.lost)}|${r1(m.passedOn)}|${m.placesShort}|${m.hardestHit}|${likeness(t, r).toFixed(2)}`; });
  console.log(name + " ; " + cells.join(" ; "));
}
console.log("setting ; for each of " + TARGETS.join(", ") + ": lost | passed on (million barrels) | places short | hardest hit | rank agreement with base");
line("base", {});
for (const v of [0, 0.01, 0.05, 0.1]) line("spare everywhere " + v, { spare: v });
const total = 0.03 * sum(prep.production);
console.log("-- same world total of spare output, " + Math.round(total) + " kb/d, placed differently");
line("spare all in SAU", { spare: 0, spareAt: { SAU: total } });
line("spare half SAU half Middle East", { spare: 0, spareAt: { SAU: total / 2, MEAST: total / 2 } });
line("spare all in Middle East", { spare: 0, spareAt: { MEAST: total } });
const jodi = { SAU: 1284, USA: 683, NORDIC: 406, BRA: 322, CAFR: 321, MEX: 312, CAN: 273, MEAST: 212, CASIA: 170, RUS: 147, WAFR: 145 }, js = sum(Object.values(jodi));
line("spare by JODI past peak output", { spare: 0, spareAt: Object.fromEntries(Object.entries(jodi).map(([k, v]) => [k, v * total / js])) });
line("spare exportable only as uniform, proportional to output", { spare: 0, spareAt: Object.fromEntries(prep.ids.map((id, i) => [id, 0.03 * prep.production[i]])) });
console.log("-- other assumptions");
for (const v of [0.1, 0.2, 0.6, 0.8]) line("switching " + v, { switching: v });
for (const g of [1, 1.1, 1.5, 2, 5, 20]) line("route growth " + g, {}, buildOilNetwork(2019, { routeGrowth: g }));
for (const v of [5, 15, 30, 60]) line("stock days " + v, { stockDays: v });
for (const v of [0, 0.25, 0.75, 1]) line("home priority " + v, { homePriority: v });
for (const v of [0, 0.1, 1]) line("return rate " + v, { returnRate: v });
for (const v of [0, 2, 8]) line("repair " + v, { repair: v });
for (const v of [3, 12]) line("duration " + v, { duration: v });
for (const v of [0.005, 0.05, 0.1]) line("counted as short at " + v, { affectedAt: v });
line("export hit 1", { exportHit: 1 });
