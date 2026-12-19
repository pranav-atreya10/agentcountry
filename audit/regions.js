/* Does grouping countries into 40 places change the answer? 2019 only. Run: node audit/regions.js (after data_checks.py) */
const { real, both, buildOilNetwork } = require("./lab.js");
const d = require("./output/countries_2019.json"), sum = (v) => v.reduce((a, b) => a + b, 0), r1 = (x) => Math.round(x * 10) / 10;
const base = buildOilNetwork(2019);
/** label(country) decides the place a country belongs to. */
function network(label, routes = d.routes) {
  const names = new Set(), flow = new Map(), made = {}, bal = {};
  for (const c of Object.keys(d.node_of)) { names.add(label(c)); made[label(c)] = (made[label(c)] || 0) + (d.production[c] || 0); }
  for (const [a, b, f] of routes) { if (!d.node_of[a] || !d.node_of[b]) continue; const x = label(a), y = label(b); if (x === y) continue; flow.set(x + ">" + y, (flow.get(x + ">" + y) || 0) + f); bal[x] = (bal[x] || 0) - f; bal[y] = (bal[y] || 0) + f; }
  return { directShare: 0.01, settings: base.settings, countries: [...names].map((id) => ({ id, demand: Math.max(0, made[id] + (bal[id] || 0)) })), routes: [...flow].map(([k, f]) => [...k.split(">"), f, f * 3]) };
}
const node = (c) => d.node_of[c], split = (ids) => (c) => (ids.includes(node(c)) ? c : node(c));
const variants = { "40 places": network(node), "Middle East split": network(split(["MEAST"])), "W. Europe split": network(split(["WEUR"])), "all regions split": network((c) => (["SAU", "RUS", "USA"].includes(node(c)) ? node(c) : c)),
  "40 places, high-price rows as reported": network(node, d.routes_reported_high) };
for (const target of ["SAU", "RUS", "USA"]) { let first; for (const [name, net] of Object.entries(variants)) {
  const q = both(net, { target }, real), by = {}; q.run.net.ids.forEach((id, i) => { const n = d.node_of[id] || id; by[n] = (by[n] || 0) + q.loss[i] * 0.0304; }); first = first || by;
  const moved = sum(Object.keys(first).map((n) => Math.abs(by[n] - first[n]))) / 2, top = Object.entries(by).filter(([n]) => n !== target).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, v]) => n + " " + r1(v)).join(", ");
  console.log(target, "|", name, "| places", net.countries.length, "| lost", r1(q.m.lost), "| passed on", r1(q.m.passedOn), "| loss landing on a different place", r1(moved), "| most barrels lost:", top); } }
for (const id of ["MEAST", "IQ", "AE", "KW", "IR"]) { const n = id === "MEAST" ? variants["40 places"] : variants["Middle East split"], q = both(n, { target: id }, real); console.log("a 50% loss in", id, "removes", r1(q.run.net.production[q.run.target] / 2), "kb/d; lost", r1(q.m.lost)); }
