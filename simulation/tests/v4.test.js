// Version 4 changes (D1 to D7). Disruptions here use 2019 only, the year already read during the audit.
const test = require("node:test"), assert = require("node:assert"), path = require("path"), fs = require("fs"), { spawnSync } = require("child_process");
const { simulate, fillByChoice } = require("../js/model.js");
const { buildOilNetwork, placeSpare, unreliableIn, SPARE_PLACEMENTS, DATA_VERSIONS, YEARS } = require("../js/oil-network.js");
const { measure } = require("../js/metrics.js");
const issues = require("../js/data-issues.js");
const { runOne, problems, planProblems, runsOf } = require("../tools/experiment.js");
const ROOT = path.join(__dirname, "..", ".."), OLD = path.join(ROOT, "archive/simulator_v3_baseline/simulation");
const sum = (v) => v.reduce((a, b) => a + b, 0), near = (a, b, why, t = 1e-6) => assert.ok(Math.abs(a - b) < t, `${why}: ${a} vs ${b}`);
const STRENGTHS = [3, 10, 30, 300];
// A sells 10 to C. B sells 10 to D and may sell 10 to C. Used for sums done by hand.
const FOUR = { countries: [["A", 0], ["B", 0], ["C", 10], ["D", 10]].map(([id, demand]) => ({ id, demand })), routes: [["A", "C", 10, 10], ["B", "D", 10, 10], ["B", "C", 0, 10]] };
const STOP = { target: "A", severity: 1, spare: 0, startStep: 0, duration: 99, returnRate: 0, switching: 1, stepDays: 1000, steps: 3, sellerRule: "gradual", sellerStrength: 1 };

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

test("D1: barrels balance, orders stay constant and limits hold under both new rules", () => {
  const net = buildOilNetwork(2019);
  for (const { id: target } of net.countries) for (const sellerRule of ["gradual", "choice"]) for (const sellerStrength of [3, 300]) {
    const run = simulate(net, { ...net.settings, target, severity: 1, switching: 0.8, stockDays: 10, sellerRule, sellerStrength, spare: 0, spareAt: placeSpare(net, "saudi", 0.03), targetSpare: 0 }), p = run.net;
    for (const f of run.frames) {
      const out = p.ids.map(() => 0), asked = p.ids.map(() => 0);
      p.routes.forEach((r, k) => { out[r.from] += f.shipped[k]; asked[r.to] += f.orders[k]; assert.ok(f.orders[k] >= -1e-9 && f.orders[k] <= r.capacity + 1e-6); });
      p.ids.forEach((id, i) => { near(f.produced[i] + f.arrivals[i] + f.drawn[i], f.consumed[i] + out[i] + f.unused[i] + f.stored[i], id); near(asked[i], p.importsOf[i], "orders " + id); });
    }
  }
});

// These targets and ranges were looked at while writing the rule, so this guards against breakage. It is not independent evidence.
test("D1: up to strength 30, more spare never raises the harm passed on in the 2019 cases tested. At 300 it can", () => {
  const net = buildOilNetwork(2019), worst = {};
  const rises = (target, rule) => { let last = Infinity, up = 0; for (let spare = 0; spare <= 0.1001; spare += 0.01) { const s = { ...net.settings, target, spare, ...rule }, x = measure(simulate(net, s), simulate(net, { ...s, switching: 0 })).passedOn; up += Math.max(0, x - last); last = x; } return up; };
  for (const target of ["SAU", "RUS", "USA", "MEAST"]) {
    assert.ok(rises(target, {}) > 1, "the old rule does jump for " + target);
    for (const sellerStrength of [3, 10, 30]) { const up = rises(target, { sellerRule: "gradual", sellerStrength }); assert.ok(up < 0.5, `${target} strength ${sellerStrength} rises by ${up}`); }
  }
  // Not a defect to hide: a very strong rule is almost the old cutoff again. If this ever changes, the notes in docs/model-v4.md must change too.
  assert.ok(rises("MEAST", { sellerRule: "gradual", sellerStrength: 300 }) > 1);
});

test("D1: a seller that delivers nothing stays empty, even after everybody has left it", () => {
  const net = buildOilNetwork(2019);
  for (const sellerRule of ["gradual", "choice"]) for (const sellerStrength of STRENGTHS) { const run = simulate(net, { ...net.settings, severity: 1, duration: 20, switching: 1, sellerRule, sellerStrength });
    for (const f of run.frames.slice(3, 21)) near(sum(run.net.routes.map((r, k) => (r.from === run.target ? f.orders[k] : 0))), 0, "orders to the dead seller, month " + f.step); }
});

test("D1: the share of moved orders that reaches another seller, by hand", () => {
  // Step 0: C moves all 10 from A to B. Step 1: B has 10 for orders of 20, so C and D each miss 5. Everybody's only working seller is B,
  // so nothing can reach a different one: C's 5 and D's 5 stay. Step 2 repeats step 1. Wanted 10 + 10 + 10, away 10.
  const { moved } = simulate(FOUR, STOP); near(moved.wanted, 30, "wanted"); near(moved.away, 10, "away");
});

test("D1: orders that go back to the same seller do not count as moved, by hand", () => {
  // A delivers 5 of 10. C wants to move 5. Room at A = (20 - 10) x 0.5 = 5, at B = 10. So 5 x 10/15 reaches B and the rest stays with A.
  const net = { ...FOUR, routes: [["A", "C", 10, 20], ["B", "D", 10, 10], ["B", "C", 0, 10]] };
  const { moved } = simulate(net, { ...STOP, severity: 0.5, steps: 1 }); near(moved.wanted, 5, "wanted"); near(moved.away, 10 / 3, "away");
  // The choice rule gives the same here, because no seller fills up.
  const other = simulate(net, { ...STOP, sellerRule: "choice", severity: 0.5, steps: 1 }).moved; near(other.wanted, 5, "wanted"); near(other.away, 10 / 3, "away");
});

test("D1: a seller nobody buys from yet can be chosen, if it has oil to sell, by hand", () => {
  // B sells nothing in normal times. With 5 of spare it can take C's 10 moved orders and deliver 5. Without spare it gets no orders.
  const net = { countries: FOUR.countries.slice(0, 3).map((c) => ({ ...c, demand: c.id === "A" ? 0 : 10 })), routes: [["A", "C", 10, 10], ["B", "C", 0, 10]] };
  const go = (spareAt) => simulate(net, { ...STOP, spareAt }).frames[1];
  near(go({ B: 5 }).orders[1], 10, "orders"); near(go({ B: 5 }).shipped[1], 5, "shipped"); near(go(null).orders[1], 0, "no oil, no orders");
});

test("D1: choice rule, strength decides who gets the orders and never how much is moved", () => {
  // By hand: 10 to place, rooms 8, 8, 4, reliability 1, 0.5, 0. Strength 1: weights 8 and 4, so 6.667 and 3.333. Strength 3: 8 and 1 -> 8.889, over
  // the first seller's room of 8, so it gets 8 and the second gets the other 2. The third delivers nothing and is never chosen.
  const go = (k, amount = 10) => fillByChoice(amount, [8, 8, 4], [1, 0.5, 0], k);
  near(go(1)[0], 20 / 3, "weak"); near(go(1)[1], 10 / 3, "weak"); assert.deepStrictEqual(go(3), [8, 2, 0]); assert.deepStrictEqual(go(300), [8, 2, 0]);
  assert.deepStrictEqual(go(300, 99), [8, 8, 0]); near(go(300, 5)[0], 5, "only the best"); assert.deepStrictEqual(fillByChoice(5, [0, 0], [1, 1], 3), [0, 0]);
  // Against a second method (bisection on the shared multiplier), with made-up sellers from a fixed number sequence.
  let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 500; n++) {
    const room = Array.from({ length: 6 }, () => Math.max(0, random() * 12 - 2)), reliable = room.map(() => (random() < 0.15 ? 0 : 0.3 + 0.7 * random())), amount = random() * 40, total = Math.min(amount, sum(room.filter((_, i) => reliable[i] > 0)));
    for (const k of [3, 30]) {
      const given = fillByChoice(amount, room, reliable, k), w = room.map((x, i) => x * reliable[i] ** k);
      let low = -100, high = 200; for (let i = 0; i < 200; i++) { const m = (low + high) / 2; if (sum(w.map((x, j) => Math.min(room[j], x * Math.exp(m)))) < total) low = m; else high = m; }
      w.forEach((x, j) => near(given[j], Math.min(room[j], x * Math.exp(high)), "seller " + j, 1e-6));
    }
    for (const k of STRENGTHS) near(sum(fillByChoice(amount, room, reliable, k)), total, "the amount does not depend on strength", 1e-9);
  }
  // In the model: after the first month of a shock every strength has tried to move the same amount, but to different sellers.
  const net = buildOilNetwork(2019), first = (k) => simulate(net, { ...net.settings, steps: 4, sellerRule: "choice", sellerStrength: k });
  const [a, b] = [first(3), first(300)]; near(first(3).frames[2].totalShortage, first(300).frames[2].totalShortage, "same first month");
  const one = (k) => simulate(net, { ...net.settings, steps: 3, sellerRule: "choice", sellerStrength: k }).moved; near(one(3).wanted, one(300).wanted, "wanted"); assert.ok(one(300).away > one(3).away);
  assert.ok(a.frames[3].orders.some((x, k) => Math.abs(x - b.frames[3].orders[k]) > 1));
});

test("D1: choice rule has no jumps in the 2019 cases tested", () => {
  // Zoom in on the steepest place 20 times. A real jump keeps its size, as the old rule's does.
  const net = buildOilNetwork(2019), f = (target, rule, spare) => { const s = { ...net.settings, target, spare, ...rule }; return measure(simulate(net, s), simulate(net, { ...s, switching: 0 })).passedOn; };
  const jump = (target, rule) => { const line = Array.from({ length: 51 }, (_, i) => f(target, rule, i / 500)); let at = 0; for (let i = 0; i < 50; i++) if (Math.abs(line[i + 1] - line[i]) > Math.abs(line[at + 1] - line[at])) at = i;
    let a = at / 500, b = (at + 1) / 500; for (let i = 0; i < 20; i++) { const m = (a + b) / 2, x = f(target, rule, m); if (Math.abs(x - f(target, rule, a)) > Math.abs(f(target, rule, b) - x)) b = m; else a = m; } return Math.abs(f(target, rule, b) - f(target, rule, a)); };
  for (const target of ["SAU", "MEAST"]) { assert.ok(jump(target, {}) > 5, "old rule"); for (const k of [3, 30, 300]) { const x = jump(target, { sellerRule: "choice", sellerStrength: k }); assert.ok(x < 0.01, `${target} ${k} ${x}`); } }
});

test("D2: spare output can be exported, by hand", () => {
  // B may make and export 15. Step 1: orders 20, so C and D get 7.5 each.
  const { frames } = simulate(FOUR, { ...STOP, spareAt: { B: 5 } });
  near(frames[1].shipped[1], 7.5, "B to D"); near(frames[1].shipped[2], 7.5, "B to C"); near(frames[1].produced[1], 15, "output");
});

test("D2: every placement has the same total, in every year and data version", () => {
  for (const year of YEARS) for (const data of DATA_VERSIONS) {
    const net = buildOilNetwork(year, { data }), want = 0.03 * sum(net.countries.map((c) => c.quality.produced));
    for (const where of SPARE_PLACEMENTS) near(sum(Object.values(placeSpare(net, where, 0.03))), want, where + year + data, 1e-6);
    const made = Object.fromEntries(net.countries.map((c) => [c.id, c.quality.produced])), world = want / 0.03, region = made.SAU + made.MEAST;
    const e = placeSpare(net, "even", 0.03), s = placeSpare(net, "saudi", 0.03), m = placeSpare(net, "middle_east", 0.03);
    near(s.SAU, 0.7 * want, "70%"); near(s.MEAST, 0.2 * want, "20%"); near(m.SAU, 0.9 * want * made.SAU / region, "by output"); near(m.SAU + m.MEAST, 0.9 * want, "90%");
    for (const id of Object.keys(e)) { near(e[id], 0.03 * made[id], "even " + id); if (id !== "SAU" && id !== "MEAST") { near(s[id], 0.1 * want * made[id] / (world - region), "residual"); near(m[id], s[id], "same residual in both"); } }
    for (const x of [0, 0.2]) for (const where of ["saudi", "middle_east"]) { const t = placeSpare(net, where, 0.03, x); near(sum(Object.values(t)), want, "total"); near(t.SAU + t.MEAST, (1 - x) * want, "residual " + x); }
  }
  assert.throws(() => placeSpare(buildOilNetwork(2019), "nowhere", 0.03)); assert.throws(() => placeSpare(buildOilNetwork(2019), "saudi", 0.03, 0.5));
});

test("D2: a disrupted place cannot use its spare output until it has recovered", () => {
  const net = buildOilNetwork(2019), i = (r) => r.net.index.get("SAU"), go = (targetSpare) => simulate(net, { ...net.settings, target: "SAU", spare: 0, spareAt: placeSpare(net, "saudi", 0.03), targetSpare });
  const off = go(0), on = go(1), normal = off.net.production[i(off)];
  near(off.frames[2].produced[i(off)], normal / 2, "half of normal output"); near(on.frames[2].produced[i(on)], (normal + on.settings.spareAt.SAU) / 2, "half of normal plus spare");
  // The runner passes the residual on: with Russia hit, only its own part of the residual is lost.
  const made = Object.fromEntries(net.countries.map((c) => [c.id, c.quality.produced])), all = sum(Object.values(made)), rest = all - made.SAU - made.MEAST;
  for (const spareResidual of [undefined, 0, 0.2]) near(runOne({ year: 2019, target: "RUS", spareWhere: "saudi", spareShare: 0.03, targetSpare: 0, ...(spareResidual === undefined ? {} : { spareResidual }) }).result.usableSpare, 0.03 * all * (1 - (spareResidual ?? 0.1) * made.RUS / rest), "residual " + spareResidual);
  // Without switching, orders never fall, so output equals the limit in every month, repair included.
  const still = simulate(net, { ...off.settings, switching: 0 });
  for (const f of still.frames) near(f.produced[i(still)], normal * (1 - f.shock), "month " + f.step);
  assert.strictEqual(still.frames.filter((f) => f.shock > 0 && f.shock < 0.5).length, 4);
  // usableSpare: 30% of the total is outside Saudi Arabia. With targetSpare 1, half of the Saudi 70% counts too.
  const total = 0.03 * sum(net.countries.map((c) => c.quality.produced)), usable = (targetSpare) => runOne({ year: 2019, target: "SAU", spareWhere: "saudi", spareShare: 0.03, targetSpare }).result.usableSpare;
  near(usable(0), 0.3 * total, "usable"); near(runOne({ year: 2019, target: "SAU", spareWhere: "saudi", spareShare: 0.03, targetSpare: 0 }).result.spareCoverage, 0.3 * total / (normal / 2), "coverage"); near(usable(1), (0.3 + 0.35) * total, "usable");
});

test("D3: places graded poor in a year are left out of place conclusions for that year, in every version", () => {
  const now = require("../js/oil-data-v4.js");
  for (const year of YEARS) {
    const want = new Set(["TUR", "TWN"]); for (const v of Object.values(now)) for (const [id, n] of Object.entries(v[year].nodes)) if (n.grade === "poor") want.add(id);
    for (const data of DATA_VERSIONS) { const net = buildOilNetwork(year, { data }); assert.deepStrictEqual([...net.excluded].sort(), [...want].sort()); assert.strictEqual(net.countries.length, 40); for (const id of want) assert.ok(net.issues[id].length > 20); }
  }
  assert.deepStrictEqual(Object.keys(unreliableIn(2019)).sort(), ["CAN", "OCEANIA", "TUR", "TWN"]); assert.deepStrictEqual(Object.keys(unreliableIn(2018)).sort(), ["CAN", "TUR", "TWN"]);
});

test("D3: Turkey and Taiwan stay in the network but are never named or counted in place results", () => {
  assert.deepStrictEqual(Object.keys(issues), ["TUR", "TWN"]);
  const net = buildOilNetwork(2019); assert.ok(net.routes.some((r) => r[1] === "TWN") && net.routes.some((r) => r[1] === "TUR"));
  const s = { ...net.settings, target: "USA" }, run = simulate(net, s), still = simulate(net, { ...s, switching: 0 });
  assert.strictEqual(measure(run, still).hardestHit, "TWN");                    // version 3 named Taiwan here
  const m = measure(run, still, net.excluded);
  assert.ok(!["TWN", "TUR"].includes(m.hardestHit)); assert.strictEqual(m.excludedPlaces, "TUR+TWN+CAN+OCEANIA");
  near(m.lostByOthersChecked + m.lostByExcluded, m.lostByOthers, "nothing is dropped from the total"); 
  // By hand: A stops, C moves to B, and D loses 5 in step 2 (and C loses 10, then 5, instead of 10, then 10).
  const a = simulate(FOUR, STOP), b = simulate(FOUR, { ...STOP, switching: 0 }), all = measure(a, b, []), noD = measure(a, b, ["D"]), noC = measure(a, b, ["C"]);
  near(all.passedOnChecked, 5, "D"); near(noD.passedOnChecked, 0, "without D"); near(noD.passedOn, 5, "the world figure keeps D"); near(noC.passedOnChecked, 5, "without C");
  near(noD.lostByExcluded, 5, "D"); near(noC.relievedChecked, 0, "C was the one relieved"); near(noD.relievedChecked, 5, "C");
  assert.deepStrictEqual([all.placesShortChecked, noD.placesShortChecked, noD.hardestHit, noC.hardestHit], [2, 1, "C", "D"]);
  // Lost output in FOUR: 10 a day x 1000 days x 3 steps = 30 million barrels.
  near(all.lostOutput, 30, "lost output"); near(all.passedOnPerLostBarrel, 5 / 30, "per barrel"); near(noD.passedOnPerLostBarrel, 0, "leaves D out");
  // The runner must pass the list on. Version 3 named Taiwan in exactly this run.
  const viaRunner = runOne({ year: 2019, target: "USA" }).result; assert.strictEqual(viaRunner.excludedPlaces, "TUR+TWN+CAN+OCEANIA"); assert.notStrictEqual(viaRunner.hardestHit, "TWN");
});

test("D4: all versions load, and an undisrupted run repeats the trade in each", () => {
  for (const data of DATA_VERSIONS) for (const year of YEARS) { const net = buildOilNetwork(year, { data }), f = simulate(net, { ...net.settings, severity: 0, steps: 6 }).frames.at(-1); near(f.totalShortage, 0, data + year, 1e-4); f.shipped.forEach((x, k) => near(x, net.routes[k][2], "flow")); }
  const old = require("../js/oil-data.js"), now = require("../js/oil-data-v4.js").corrected;
  const broken = (data) => YEARS.flatMap((y) => buildOilNetwork(y, { data }).impossible.map((x) => y + x.country));
  assert.deepStrictEqual(broken("reported"), ["2017CH", "2023AE", "2023LY", "2024AE"]); for (const d of ["corrected", "low_only", "low_and_missing"]) assert.deepStrictEqual(broken(d), []);
  for (const y of YEARS) { assert.deepStrictEqual(now[y].routes, old[y].routes); for (const id of Object.keys(old[y].nodes)) assert.deepStrictEqual({ ...now[y].nodes[id], grade: 0 }, { ...old[y].nodes[id], grade: 0 }); }
});

test("D5: no place with reported use or impossible trade is called 'no crude use'", () => {
  const now = require("../js/oil-data-v4.js"); assert.strictEqual(require("../js/oil-data.js")[2018].nodes.TUR.grade, "no crude use");
  for (const v of Object.keys(now)) { assert.strictEqual(now[v][2018].nodes.TUR.grade, "poor"); for (const y of YEARS) for (const n of Object.values(now[v][y].nodes)) assert.ok(n.grade !== "no crude use" || n.gap < 1); }
  const rows = fs.readFileSync(path.join(ROOT, "data/oil_v4/node_balances.csv"), "utf8").trim().split("\n").map((r) => r.split(",")), at = (k) => rows[0].indexOf(k);
  for (const r of rows.slice(1)) if (r[at("grade")] === "no crude use") assert.ok(!(Number(r[at("use_jodi_kbd")]) >= 20), r.slice(0, 3).join());
});

test("D6: unknown, misspelled and impossible settings are rejected everywhere", () => {
  const net = buildOilNetwork(2019);
  assert.throws(() => simulate(net, { ...net.settings, stokDays: 60 }), /Unknown setting stokDays/);
  assert.throws(() => buildOilNetwork(2019, { growth: 2 })); assert.throws(() => buildOilNetwork(2019, { routeGrowth: 0 })); assert.throws(() => buildOilNetwork(2019, { data: "best" }));
  for (const bad of [{ stokDays: 60 }, { switching: 1.2 }, { switching: "0.4" }, { target: "TAIWAN" }, { data: "best" }, { spareWhere: "saudi" }, { spareWhere: "saudi", spareShare: 0.03, spare: 0.03 }, { sellerStrength: 3 }, { sellerRule: "gradual", sellerStrength: 0 }, { targetSpare: 0.5 }, { spare: NaN }, { toString: 1 }]) {
    assert.strictEqual(problems({ year: 2019, target: "SAU", ...bad }).length > 0, true, JSON.stringify(bad)); assert.throws(() => runOne({ year: 2019, target: "SAU", ...bad })); }
  assert.deepStrictEqual(problems({ year: 2019, target: "SAU" }), []); assert.ok(problems({ target: "SAU" }).length, "year is needed"); assert.ok(problems({ year: 2019 }).length, "target is needed");
  const fine = { year: 2019, target: "SAU" };
  for (const bad of [{ sellerRule: "gradual" }, { sellerRule: "choice" }, { spareResidual: 0.1 }, { spareWhere: "saudi", spareShare: 0.03, spareResidual: 0.5 }, { shockPath: [0, 0.5], severity: 0.5 }, { steps: 8 }]) assert.ok(problems({ ...fine, ...bad }).length, JSON.stringify(bad));
  for (const s of [{ sellerRule: "x" }, { sellerStrength: NaN }, { targetSpare: 2 }, { spareAt: { XXX: 1 } }, { spareAt: { SAU: -1 } }]) assert.throws(() => simulate(net, { ...net.settings, ...s }), JSON.stringify(s));
});

test("D6 and D7: plans are checked before running, and every research plan waits for approval", () => {
  const good = { software_check: true, fixed: { year: 2019, target: "SAU" }, grid: { switching: [0.2, 0.4] }, output: "experiments/output/x.csv" };
  assert.deepStrictEqual(planProblems(good), []);
  for (const bad of [{ ...good, hypotesis: "" }, { ...good, grid: {} }, { ...good, grid: { switching: [0.2, 0.2] } }, { ...good, grid: { switching: 0.2 } }, { ...good, fixed: { ...good.fixed, switching: 0.1 } }, { ...good, output: "../x.csv" }, { ...good, grid: { swiching: [0.2] } },
    { ...good, skip: [{ switching: 0.9 }] }, { ...good, software_check: "yes" }, { ...good, fixed: { year: 2018, target: "SAU" } }, { ...good, grid: { switching: Array.from({ length: 51 }, (_, i) => i / 100) } }]) assert.ok(planProblems(bad).length, JSON.stringify(bad));
  for (const [name, runs] of [["main_v4", 864], ["sensitivity_v4", 416]]) {
    const plan = JSON.parse(fs.readFileSync(path.join(ROOT, "experiments", name + ".json"), "utf8")), list = runsOf(plan);
    assert.deepStrictEqual(planProblems(plan), []); assert.strictEqual(list.length, runs); assert.strictEqual(new Set(list.map((c) => JSON.stringify(c))).size, runs);
    assert.strictEqual(plan.approved, false, "only the student approves"); assert.ok(plan.hypothesis.trim()); assert.match(plan.hypothesis_status[0], /Drafted by an AI/); assert.ok(!plan.software_check);
    assert.ok(!plan.grid.switching.includes(0) && !plan.grid.year.includes(2019));
    assert.match(planProblems({ ...plan, grid: { ...plan.grid, target: ["TUR", "SAU"] } }).join(), /TUR cannot be the disrupted place/);
    const { targetSpare, ...rest } = plan.fixed, { vary, ...noVary } = plan; assert.match(planProblems({ ...noVary, fixed: rest }).join(), /must state targetSpare/);
    const refused = spawnSync("node", [path.join(ROOT, "simulation/tools/experiment.js"), path.join(ROOT, "experiments", name + ".json")], { encoding: "utf8" }); assert.strictEqual(refused.status, 1); assert.match(refused.stderr, /not approved/); assert.ok(!fs.existsSync(path.join(ROOT, plan.output)));
  }
  const main = JSON.parse(fs.readFileSync(path.join(ROOT, "experiments/main_v4.json"), "utf8")), side = JSON.parse(fs.readFileSync(path.join(ROOT, "experiments/sensitivity_v4.json"), "utf8"));
  assert.match(planProblems({ ...main, grid: { ...main.grid, year: [2023] } }).join(), /reported 2023 is impossible \(AE/); assert.match(planProblems({ ...main, grid: { ...main.grid, year: [2023] } }).join(), /SAU cannot be the disrupted place in 2023/);
  // "vary" changes exactly one setting in each run.
  for (const { varied, ...c } of runsOf(side)) for (const k of Object.keys(side.vary)) assert.strictEqual(c[k] !== side.fixed[k], k === varied);
  for (const vary of [{ stockDays: [0] }, { stockDays: [] }, { stockDays: [5, 5] }, { severity: [0.3] }, { stokDays: [5] }]) assert.ok(planProblems({ ...side, vary }).length, JSON.stringify(vary));
  const os = require("os"), folder = fs.mkdtempSync(path.join(os.tmpdir(), "plan-")), file = path.join(folder, "p.json"), tool = path.join(ROOT, "simulation/tools/experiment.js");
  const attempt = (plan) => { fs.writeFileSync(file, JSON.stringify(plan)); return spawnSync("node", [tool, file], { encoding: "utf8" }).stderr; };
  const research = { hypothesis: "text", output: "experiments/output/never-written.csv", fixed: { year: 2019, target: "SAU", data: "corrected", sellerRule: "gradual", sellerStrength: 3, spareWhere: "even", spareShare: 0.03, targetSpare: 0, stockDays: 0 }, grid: { switching: [0.2] } };
  assert.deepStrictEqual(planProblems(research), []);
  assert.match(attempt(research), /not approved/); assert.match(attempt({ ...research, approved: "yes" }), /not approved/); assert.match(attempt({ ...research, hypothesis: " ", approved: true }), /hypothesis/);
  assert.match(attempt(JSON.parse(fs.readFileSync(path.join(ROOT, "experiments/main.json"), "utf8"))), /version 3 plan/);
  assert.ok(!fs.existsSync(path.join(ROOT, "experiments/output/never-written.csv"))); fs.rmSync(folder, { recursive: true });
});

test("D6: a results file matches its manifest and can be repeated", () => {
  const plan = JSON.parse(fs.readFileSync(path.join(ROOT, "experiments/smoke_v4.json"), "utf8")), text = fs.readFileSync(path.join(ROOT, plan.output), "utf8").trim().split("\n"), keys = text[0].split(",");
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, plan.output.replace(".csv", ".manifest.json")), "utf8"));
  assert.strictEqual(m.results_sha256, require("crypto").createHash("sha256").update(fs.readFileSync(path.join(ROOT, plan.output))).digest("hex"));
  for (const key of ["git_commit", "node_version", "uncommitted_changes", "model_defaults"]) assert.ok(key in m, key);
  runsOf(plan).forEach((c, i) => { const r = runOne({ ...plan.fixed, ...c }).result, row = text[i + 1].split(","); near(r.lost, Number(row[keys.indexOf("lost")]), "row " + i, 1e-5); });
});
