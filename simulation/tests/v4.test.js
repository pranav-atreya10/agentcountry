// Version 4 changes (D1 to D7). Disruptions here use 2019 only, the year already read during the audit.
const test = require("node:test"), assert = require("node:assert"), path = require("path"), fs = require("fs"), { spawnSync } = require("child_process");
const { simulate } = require("../js/model.js");
const { buildOilNetwork, placeSpare, SPARE_PLACEMENTS, DATA_VERSIONS, YEARS } = require("../js/oil-network.js");
const { measure } = require("../js/metrics.js");
const issues = require("../js/data-issues.js");
const { runOne, problems, planProblems, combinations } = require("../tools/experiment.js");
const ROOT = path.join(__dirname, "..", ".."), OLD = path.join(ROOT, "archive/simulator_v3_baseline/simulation");
const sum = (v) => v.reduce((a, b) => a + b, 0), near = (a, b, why, t = 1e-6) => assert.ok(Math.abs(a - b) < t, `${why}: ${a} vs ${b}`);
const STRENGTHS = [3, 10, 30];

test("baseline: with default settings every place gives exactly the version 3 result", () => {
  const old = require(OLD + "/js/model.js"), oldNet = require(OLD + "/js/oil-network.js").buildOilNetwork(2019), oldMeasure = require(OLD + "/js/metrics.js").measure, net = buildOilNetwork(2019);
  for (const { id: target } of net.countries) for (const extra of [{}, { stockDays: 15, spare: 0.05, switching: 0.8, exportHit: 1 }]) {
    const a = old.simulate(oldNet, { ...oldNet.settings, target, ...extra }), b = simulate(net, { ...net.settings, target, ...extra });
    assert.deepStrictEqual(b.frames, a.frames);
    const a0 = old.simulate(oldNet, { ...oldNet.settings, target, ...extra, switching: 0 }), b0 = simulate(net, { ...net.settings, target, ...extra, switching: 0 });
    assert.deepStrictEqual(measure(b, b0), oldMeasure(a, a0));
  }
});

test("baseline: the archived copy and the live version 3 data are unchanged", () => {
  const crypto = require("crypto"), base = path.join(ROOT, "archive/simulator_v3_baseline"), sha = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
  for (const line of fs.readFileSync(base + "/SHA256SUMS", "utf8").trim().split("\n")) { const [hash, name] = line.split(/\s+/); assert.strictEqual(sha(path.join(base, name)), hash, name); }
  for (const f of ["simulation/js/oil-data.js", "data/oil/node_flows.csv", "data/oil/node_balances.csv", "data/oil/replaced_quantities.csv"]) assert.strictEqual(sha(path.join(ROOT, f)), sha(path.join(base, f)), f);
});

test("D1: the gradual rule, worked by hand", () => {
  // C buys 10 from A (which stops), 10 from B and 10 from E. B also serves D. Strength 1 keeps the sum easy.
  const tiny = { countries: [["A", 0], ["B", 0], ["E", 0], ["C", 30], ["D", 10]].map(([id, demand]) => ({ id, demand })),
    routes: [["A", "C", 10, 30], ["B", "C", 10, 30], ["E", "C", 10, 30], ["B", "D", 10, 30]] };
  const { frames } = simulate(tiny, { target: "A", severity: 1, spare: 0, startStep: 0, duration: 99, returnRate: 0, switching: 0.5, steps: 3, sellerRule: "gradual", sellerStrength: 1 });
  // Step 0: A delivers 0 of 10, so C moves 5. Room: A 20 x 0 = 0, B 20 x 1, E 20 x 1. So B and E get 2.5 each.
  assert.deepStrictEqual(frames[1].orders, [5, 12.5, 12.5, 10]);
  // Step 1: B has orders for 22.5 and 20 to sell (share 8/9). E has 12.5 and 10 (share 0.8). A delivers 0.
  // C is missing 5 + 12.5/9 + 2.5 = 8.8889 and moves half, 4.4444. Room: B 17.5 x 8/9 = 15.5556, E 17.5 x 0.8 = 14.
  const move = (5 + 12.5 / 9 + 2.5) / 2, b = 17.5 * 8 / 9, e = 14;
  near(frames[2].orders[0], 2.5, "A"); near(frames[2].orders[1], 12.5 - 12.5 / 18 + move * b / (b + e), "B"); near(frames[2].orders[2], 12.5 - 1.25 + move * e / (b + e), "E");
  // D is also short by 10/9 but has no other seller: what it moves goes back to B.
  near(frames[2].orders[3], 10, "D");
});

test("D1: barrels balance, orders stay constant and limits hold under the gradual rule", () => {
  const net = buildOilNetwork(2019);
  for (const { id: target } of net.countries) for (const sellerStrength of STRENGTHS) {
    const run = simulate(net, { ...net.settings, target, severity: 1, switching: 0.8, stockDays: 10, sellerRule: "gradual", sellerStrength, spare: 0, spareAt: placeSpare(net, "saudi", 0.03), targetSpare: 0 }), p = run.net;
    for (const f of run.frames) {
      const out = p.ids.map(() => 0), asked = p.ids.map(() => 0);
      p.routes.forEach((r, k) => { out[r.from] += f.shipped[k]; asked[r.to] += f.orders[k]; assert.ok(f.orders[k] >= -1e-9 && f.orders[k] <= r.capacity + 1e-6); });
      p.ids.forEach((id, i) => { near(f.produced[i] + f.arrivals[i] + f.drawn[i], f.consumed[i] + out[i] + f.unused[i] + f.stored[i], id); near(asked[i], p.importsOf[i], "orders " + id); });
    }
  }
});

// These targets and ranges were looked at while writing the rule, so this guards against breakage. It is not independent evidence.
test("D1: more spare never raises the harm passed on, in the 2019 cases tested", () => {
  const net = buildOilNetwork(2019), worst = {};
  const rises = (target, rule) => { let last = Infinity, up = 0; for (let spare = 0; spare <= 0.1001; spare += 0.01) { const s = { ...net.settings, target, spare, ...rule }, x = measure(simulate(net, s), simulate(net, { ...s, switching: 0 })).passedOn; up += Math.max(0, x - last); last = x; } return up; };
  for (const target of ["SAU", "RUS", "USA", "MEAST"]) {
    assert.ok(rises(target, {}) > 1, "the old rule does jump for " + target);
    for (const sellerStrength of STRENGTHS) { const up = rises(target, { sellerRule: "gradual", sellerStrength }); assert.ok(up < 0.5, `${target} strength ${sellerStrength} rises by ${up}`); }
  }
});

test("D2: every placement has the same total, in every year and data version", () => {
  for (const year of YEARS) for (const data of DATA_VERSIONS) {
    const net = buildOilNetwork(year, { data }), want = 0.03 * sum(net.countries.map((c) => c.quality.produced));
    for (const where of SPARE_PLACEMENTS) near(sum(Object.values(placeSpare(net, where, 0.03))), want, where + year + data, 1e-6);
    const s = placeSpare(net, "saudi", 0.03); near(s.SAU, 0.7 * want, "70%"); near(s.MEAST, 0.3 * want, "30%");
    const m = placeSpare(net, "middle_east", 0.03); assert.deepStrictEqual(Object.keys(m).filter((k) => m[k] > 0).sort(), ["MEAST", "SAU"]);
  }
  assert.throws(() => placeSpare(buildOilNetwork(2019), "nowhere", 0.03));
});

test("D2: a disrupted place cannot use its spare output until it has recovered", () => {
  const net = buildOilNetwork(2019), i = (r) => r.net.index.get("SAU"), go = (targetSpare) => simulate(net, { ...net.settings, target: "SAU", spare: 0, spareAt: placeSpare(net, "saudi", 0.03), targetSpare });
  const off = go(0), on = go(1), normal = off.net.production[i(off)];
  near(off.frames[2].produced[i(off)], normal / 2, "half of normal output"); assert.ok(on.frames[2].produced[i(on)] > normal / 2 + 100);
});

test("D3: Turkey and Taiwan stay in the network but are never named or counted in place results", () => {
  assert.deepStrictEqual(Object.keys(issues), ["TUR", "TWN"]);
  const net = buildOilNetwork(2019); assert.ok(net.routes.some((r) => r[1] === "TWN") && net.routes.some((r) => r[1] === "TUR"));
  const s = { ...net.settings, target: "USA" }, run = simulate(net, s), still = simulate(net, { ...s, switching: 0 });
  assert.strictEqual(measure(run, still).hardestHit, "TWN");                    // version 3 named Taiwan here
  const m = measure(run, still, net.excluded);
  assert.ok(!["TWN", "TUR"].includes(m.hardestHit)); assert.strictEqual(m.excludedPlaces, "TUR+TWN");
  near(m.lostByOthersChecked + m.lostByExcluded, m.lostByOthers, "nothing is dropped from the total"); assert.ok(m.passedOnChecked <= m.passedOn);
});

test("D4: all versions load, and an undisrupted run repeats the trade in each", () => {
  for (const data of DATA_VERSIONS) for (const year of YEARS) { const net = buildOilNetwork(year, { data }), f = simulate(net, { ...net.settings, severity: 0, steps: 6 }).frames.at(-1); near(f.totalShortage, 0, data + year); f.shipped.forEach((x, k) => near(x, net.routes[k][2], "flow")); }
  const old = require("../js/oil-data.js"), now = require("../js/oil-data-v4.js").corrected;
  for (const y of YEARS) { assert.deepStrictEqual(now[y].routes, old[y].routes); for (const id of Object.keys(old[y].nodes)) assert.deepStrictEqual({ ...now[y].nodes[id], grade: 0 }, { ...old[y].nodes[id], grade: 0 }); }
});

test("D5: no place with reported use or impossible trade is called 'no crude use'", () => {
  const now = require("../js/oil-data-v4.js"); assert.strictEqual(require("../js/oil-data.js")[2018].nodes.TUR.grade, "no crude use");
  for (const v of Object.keys(now)) { assert.strictEqual(now[v][2018].nodes.TUR.grade, "poor"); for (const y of YEARS) for (const n of Object.values(now[v][y].nodes)) assert.ok(n.grade !== "no crude use" || n.gap < 1); }
});

test("D6: unknown, misspelled and impossible settings are rejected everywhere", () => {
  const net = buildOilNetwork(2019);
  assert.throws(() => simulate(net, { ...net.settings, stokDays: 60 }), /Unknown setting stokDays/);
  assert.throws(() => buildOilNetwork(2019, { growth: 2 })); assert.throws(() => buildOilNetwork(2019, { routeGrowth: 0 })); assert.throws(() => buildOilNetwork(2019, { data: "best" }));
  for (const bad of [{ stokDays: 60 }, { switching: 1.2 }, { switching: "0.4" }, { target: "TAIWAN" }, { data: "best" }, { spareWhere: "saudi" }, { spareWhere: "saudi", spareShare: 0.03, spare: 0.03 }, { sellerStrength: 3 }, { sellerRule: "gradual", sellerStrength: 0 }, { targetSpare: 0.5 }, { spare: NaN }, { toString: 1 }]) {
    assert.ok(problems({ year: 2019, ...bad }).length, JSON.stringify(bad)); assert.throws(() => runOne({ year: 2019, ...bad })); }
  assert.deepStrictEqual(problems({ year: 2019, target: "SAU" }), []); assert.ok(problems({ target: "SAU" }).length, "year is needed");
  for (const s of [{ sellerRule: "x" }, { sellerStrength: NaN }, { targetSpare: 2 }, { spareAt: { XXX: 1 } }, { spareAt: { SAU: -1 } }]) assert.throws(() => simulate(net, { ...net.settings, ...s }), JSON.stringify(s));
});

test("D6 and D7: plans are checked before running, and research plans wait for approval", () => {
  const good = { fixed: { year: 2019 }, grid: { switching: [0.2, 0.4] }, output: "experiments/output/x.csv" };
  assert.deepStrictEqual(planProblems(good), []);
  for (const bad of [{ ...good, hypotesis: "" }, { ...good, grid: {} }, { ...good, grid: { switching: [0.2, 0.2] } }, { ...good, grid: { switching: 0.2 } }, { ...good, fixed: { year: 2019, switching: 0.1 } }, { ...good, output: "../x.csv" }, { ...good, grid: { swiching: [0.2] } }]) assert.ok(planProblems(bad).length, JSON.stringify(bad));
  for (const [name, runs] of [["main_v4", 5670], ["spare_amount_v4", 540]]) {
    const file = path.join(ROOT, "experiments", name + ".json"), plan = JSON.parse(fs.readFileSync(file, "utf8"));
    assert.deepStrictEqual(planProblems(plan), []); assert.strictEqual(combinations(plan.grid).length, runs); assert.ok(plan.needs_hypothesis);
    assert.ok(!plan.grid.target.some((t) => issues[t]) && !(plan.grid.switching || []).includes(0) && !(plan.grid.year || []).includes(2019));
  }
  const os = require("os"), folder = fs.mkdtempSync(path.join(os.tmpdir(), "plan-")), file = path.join(folder, "p.json"), tool = path.join(ROOT, "simulation/tools/experiment.js");
  const attempt = (plan) => { fs.writeFileSync(file, JSON.stringify(plan)); return spawnSync("node", [tool, file], { encoding: "utf8" }); };
  const research = { ...good, needs_hypothesis: true, hypothesis: "text", output: "experiments/output/never-written.csv" };
  assert.match(attempt(research).stderr, /not approved/); assert.match(attempt({ ...research, approved: "yes" }).stderr, /not approved/); assert.match(attempt({ ...research, hypothesis: " ", approved: true }).stderr, /hypothesis/);
  assert.ok(!fs.existsSync(path.join(ROOT, "experiments/output/never-written.csv"))); fs.rmSync(folder, { recursive: true });
});

test("D6: a results file matches its manifest and can be repeated", () => {
  const plan = JSON.parse(fs.readFileSync(path.join(ROOT, "experiments/smoke_v4.json"), "utf8")), text = fs.readFileSync(path.join(ROOT, plan.output), "utf8").trim().split("\n"), keys = text[0].split(",");
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, plan.output.replace(".csv", ".manifest.json")), "utf8"));
  assert.strictEqual(m.results_sha256, require("crypto").createHash("sha256").update(fs.readFileSync(path.join(ROOT, plan.output))).digest("hex"));
  for (const key of ["git_commit", "node_version", "uncommitted_changes", "model_defaults"]) assert.ok(key in m, key);
  combinations(plan.grid).forEach((c, i) => { const r = runOne({ ...plan.fixed, ...c }).result, row = text[i + 1].split(","); near(r.lost, Number(row[keys.indexOf("lost")]), "row " + i, 1e-5); });
});
