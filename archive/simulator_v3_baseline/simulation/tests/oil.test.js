const test = require("node:test");
const assert = require("node:assert");
const { simulate } = require("../js/model.js");
const { buildOilNetwork, YEARS } = require("../js/oil-network.js");
const { measure } = require("../js/metrics.js");
const geography = require("../js/geography.js");
const near = (a, b, why, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, `${why}: ${a} vs ${b}`);
const sum = (v) => v.reduce((a, b) => a + b, 0);

test("every year has all 40 nodes, and Taiwan buys oil", () => {
  assert.deepStrictEqual(YEARS, [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024]);
  for (const year of YEARS) {
    const net = buildOilNetwork(year);
    assert.deepStrictEqual(net.countries.map((c) => c.id).sort(), geography.nodes.map((n) => n.id).sort());
    assert.ok(sum(net.routes.filter((r) => r[1] === "TWN").map((r) => r[2])) > 500, "Taiwan " + year);
    assert.ok(net.routes.every((r) => r[0] !== r[1] && r[2] >= 1));
  }
});

test("with no disruption the real network stays exactly as observed, in every year", () => {
  for (const year of YEARS) {
    const net = buildOilNetwork(year);
    for (const f of simulate(net, { ...net.settings, severity: 0 }).frames) {
      near(f.totalShortage, 0, "shortage " + year);
      f.shipped.forEach((x, k) => near(x, net.routes[k][2], "flow"));
    }
  }
});

// Nothing is created or lost, for every place and every year, with and without stocks.
for (const year of YEARS) test("accounting holds on the real network, " + year, () => {
  const net = buildOilNetwork(year);
  for (const { id: target } of net.countries) for (const switching of [0, 1]) for (const stockDays of [0, 30]) {
    const run = simulate(net, { ...net.settings, target, severity: 1, switching, stockDays });
    for (const f of run.frames) {
      const out = run.net.ids.map(() => 0);
      run.net.routes.forEach((r, k) => { out[r.from] += f.shipped[k]; assert.ok(f.shipped[k] <= r.capacity + 1e-6); });
      out.forEach((x, i) => {
        near(f.produced[i] + f.arrivals[i] + f.drawn[i], f.consumed[i] + x + f.unused[i] + f.stored[i], run.net.ids[i]);
        assert.ok(f.produced[i] <= run.net.production[i] * (1 + net.settings.spare) * (i === run.target ? 1 - f.shock : 1) + 1e-6, "production limit");
      });
    }
  }
});

test("measures: switching off passes nothing on, and the hand example passes 5 from C to D", () => {
  const net = buildOilNetwork(2019), still = simulate(net, { ...net.settings, switching: 0 });
  assert.strictEqual(measure(still, still).passedOn, 0);
  const tiny = { countries: ["A", "B", "C", "D"].map((id, i) => ({ id, demand: i < 2 ? 0 : 10 })),
    routes: [["A", "C", 10, 10], ["B", "D", 10, 10], ["B", "C", 0, 10]] };
  const s = { target: "A", severity: 1, spare: 0, startStep: 0, duration: 99, returnRate: 0, stepDays: 1000, steps: 3 };
  const m = measure(simulate(tiny, { ...s, switching: 1 }), simulate(tiny, { ...s, switching: 0 }));
  // Steps 0, 1, 2. Without switching C loses 0, 10, 10. With it, C loses 0, 10, 5 and D loses 0, 0, 5.
  near(m.lost, 20, "total"); near(m.passedOn, 5, "passed on"); near(m.relieved, 5, "relieved"); near(m.nonBuyerShare, 0.25, "non-buyers");
});

test("a shock path replaces the shock settings, and bad ones are rejected", () => {
  const net = buildOilNetwork(2019), path = [0, 0.1, 0.4, 0];
  assert.deepStrictEqual(simulate(net, { ...net.settings, shockPath: path, steps: 5 }).frames.map((f) => f.shock), [0, 0.1, 0.4, 0, 0]);
  assert.throws(() => simulate(net, { ...net.settings, shockPath: [2] }));
});
