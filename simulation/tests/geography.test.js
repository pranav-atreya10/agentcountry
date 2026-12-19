// Run: node --test simulation/tests/*.test.js
// Checks the grouping against the official UN lists saved in un-m49.json.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const geo = require("../js/geography.js");
const network = require("../js/data.js");
const un = JSON.parse(fs.readFileSync(path.join(__dirname, "un-m49.json"), "utf8")).rows;
const nodeWith = (code) => geo.nodes.filter((n) => n.countries.includes(code) || n.territories.includes(code));
const subregion = new Map(un.map((r) => [r[0], r[2]]));

test("every country and territory is in exactly one node", () => {
  const expected = un.map((r) => r[0]).concat("TW", "XK");     // M49 does not list these two separately
  assert.strictEqual(un.length, 248);
  for (const code of expected) {
    const places = nodeWith(code).length + (geo.excluded.includes(code) ? 1 : 0);
    assert.strictEqual(places, 1, `${code} ${geo.NAMES[code]} is in ${places} places`);
  }
  const used = geo.nodes.flatMap((n) => n.countries.concat(n.territories)).concat(geo.excluded);
  assert.strictEqual(used.length, expected.length, "no unknown or repeated codes");
  used.forEach((c) => assert.ok(geo.NAMES[c], "name for " + c));
});

test("the 197 countries are the UN members, two observers, Taiwan and Kosovo", () => {
  const members = un.filter((r) => r[3]).map((r) => r[0]);
  assert.strictEqual(members.length, 193);
  assert.deepStrictEqual(geo.nodes.flatMap((n) => n.countries).sort(), members.concat("VA", "PS", "TW", "XK").sort());
});

test("the 19 required countries stand alone", () => {
  const required = { US: "United States", CN: "China", IN: "India", RU: "Russia", AU: "Australia", CA: "Canada", BR: "Brazil", JP: "Japan",
    KR: "South Korea", ID: "Indonesia", MX: "Mexico", GB: "United Kingdom", DE: "Germany", FR: "France", TR: "Turkey", SA: "Saudi Arabia", ZA: "South Africa",
    TW: "Taiwan", KP: "North Korea" };
  assert.strictEqual(Object.keys(required).length, 19);
  for (const [code, name] of Object.entries(required)) {
    const [node] = nodeWith(code);
    assert.strictEqual(node.name, name); assert.strictEqual(node.type, "country"); assert.deepStrictEqual(node.countries, [code]);
  }
});

test("Poland, Russia and Germany are in three different nodes", () => {
  const [pl, ru, de] = ["PL", "RU", "DE"].map((c) => nodeWith(c)[0].id);
  assert.strictEqual(new Set([pl, ru, de]).size, 3);
  assert.strictEqual(pl, "EEUR");
});

test("40 nodes, and the placements decided by the project owner", () => {
  assert.strictEqual(geo.nodes.length, 40);
  assert.strictEqual(geo.nodes.filter((n) => n.type === "region").length, 21);
  for (const [code, id] of Object.entries({ IT: "SEUR", AR: "SCONE", MN: "CASIA", TW: "TWN", KP: "PRK", HK: "EASIA" }))
    assert.strictEqual(nodeWith(code)[0].id, id, code);
});

test("groups that should equal an M49 group do", () => {
  const same = { CAFR: ["Middle Africa"], WAFR: ["Western Africa"], EAFR: ["Eastern Africa"], NAFR: ["Northern Africa"], SAFR: ["Southern Africa"],
    SEASIA: ["South-eastern Asia"], CAMER: ["Central America"], OCEANIA: ["Australia and New Zealand", "Melanesia", "Micronesia", "Polynesia"] };
  const alone = geo.nodes.filter((n) => n.type === "country").flatMap((n) => n.countries);
  for (const [id, groups] of Object.entries(same)) {
    const node = geo.nodes.find((n) => n.id === id);
    const expected = un.map((r) => r[0]).filter((c) => groups.includes(subregion.get(c)) && !alone.includes(c) && !geo.excluded.includes(c));
    assert.deepStrictEqual(node.countries.concat(node.territories).sort(), expected.sort(), id);
  }
});

test("the network uses the same nodes, and every node has identical numbers", () => {
  assert.deepStrictEqual(network.countries.map((c) => c.id).sort(), geo.nodes.map((n) => n.id).sort());
  for (const c of network.countries) {
    assert.strictEqual(c.demand, 100);
    assert.deepStrictEqual(network.routes.filter((r) => r[1] === c.id).map((r) => r[2]), [45, 27, 18, 0, 0]);
    assert.ok(network.routes.some((r) => r[0] === c.id && r[2] > 0), c.id + " sells to somebody");
  }
});

test("the map and the written table match the grouping", () => {
  global.window = {};
  require("../js/map.js");
  for (const n of geo.nodes) assert.ok(window.WORLD_MAP.land[n.id].length > 20, "shape for " + n.id);
  assert.strictEqual(fs.readFileSync(path.join(__dirname, "../GEOGRAPHY.md"), "utf8"), require("../tools/build.js").document());
});
