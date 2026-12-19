/* Three worked examples on the 2019 network, with every intermediate value. Run: node audit/trace.js */
const { real, buildOilNetwork } = require("./lab.js");
const sum = (v) => v.reduce((a, b) => a + b, 0), r = (x) => (Math.round(x * 10) / 10).toFixed(1);
const net = buildOilNetwork(2019), run = real.simulate(net, net.settings), p = run.net, I = (id) => p.index.get(id), F = run.frames;
const out = (f, i, key) => sum(p.routes.map((q, k) => (q.from === i ? f[key][k] : 0))), into = (f, i, key) => sum(p.routes.map((q, k) => (q.to === i ? f[key][k] : 0)));
function ledger(t, id) { const f = F[t], i = I(id);
  console.log(`  month ${t} ${id}: produced ${r(f.produced[i])} + arrived ${r(f.arrivals[i])} + from stock ${r(f.drawn[i])} = used ${r(f.consumed[i])} + shipped ${r(out(f, i, "shipped"))} + into stock ${r(f.stored[i])} + unused ${r(f.unused[i])} | normal use ${r(p.demand[i])}, short ${r(f.shortage[i])} | orders received ${r(out(f, i, "orders"))}`); }
console.log("1. NORMAL MONTH"); for (const id of ["SAU", "JPN", "USA"]) ledger(0, id);
console.log("2. SAUDI ARABIA LOSES 50% OF OUTPUT (month 2)"); const i = I("SAU");
console.log(`  production ${r(p.production[i])}, normal exports ${r(p.exportsOf[i])}, use ${r(p.demand[i])}, spare 3%, home priority 0.5`); for (const t of [2, 3, 4]) ledger(t, "SAU");
console.log("3. BUYERS COMPETE: Japan switches to Russia, Germany loses Russian oil");
for (const t of [2, 3, 4, 5]) for (const id of ["JPN", "RUS", "DEU"]) ledger(t, id);
for (const id of ["JPN", "DEU"]) { console.log(`  ${id}: supplier, normal flow, then orders>shipped by month 2,3,4,5`);
  p.routes.map((q, k) => [q, k]).filter(([q]) => q.to === I(id)).sort((a, b) => b[0].flow - a[0].flow).slice(0, 9).forEach(([q, k]) => console.log("   ", p.ids[q.from].padEnd(7), r(q.flow).padStart(7), [2, 3, 4, 5].map((t) => `${r(F[t].orders[k])}>${r(F[t].shipped[k])}`).join("  "))); }
console.log("  Buyers whose orders to Russia rose most, month 2 to 4:", p.routes.map((q, k) => [p.ids[q.to], F[4].orders[k] - q.flow, q.from]).filter((x) => x[2] === I("RUS")).sort((a, b) => b[1] - a[1]).slice(0, 6).map((x) => x[0] + " +" + r(x[1])).join(", "));
{ const b = I("JPN"), f = F[2], mine = p.routes.map((q, k) => [q, k]).filter(([q]) => q.to === b), un = sum(mine.map(([, k]) => f.orders[k] - f.shipped[k])), room = sum(mine.filter(([, k]) => f.orders[k] - f.shipped[k] <= 1e-6 * (f.orders[k] + 1)).map(([q, k]) => q.capacity - f.orders[k]));
  const k = mine.find(([q]) => q.from === I("RUS"))[1]; console.log(`  Japan after month 2: unfilled ${r(un)} x 40% = ${r(un * .4)} to move, room on open routes ${r(room)}. Russia's part = ${r(un * .4)} x ${r(p.routes[k].capacity - f.orders[k])} / ${r(room)} = ${r(un * .4 * (p.routes[k].capacity - f.orders[k]) / room)}; order ${r(f.orders[k])} -> ${r(F[3].orders[k])}`); }
