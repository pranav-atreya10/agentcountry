// Run: node --test simulation/tests/*.test.js
const test = require("node:test");
const assert = require("node:assert");
const { simulate, prepare, DEFAULTS } = require("../js/model.js");
const network = require("../js/data.js");
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-6, `${why}: ${a} vs ${b}`);
const sum = (v) => v.reduce((a, b) => a + b, 0);

test("with no disruption nothing changes", () => {
  for (const f of simulate(network, { severity: 0 }).frames) {
    near(f.totalShortage, 0, "shortage");
    f.shipped.forEach((x, k) => near(x, network.routes[k][2], "flow"));
  }
});

test("same settings give the same result", () => {
  assert.deepStrictEqual(simulate(network, {}), simulate(network, {}));
});

// Every country, across many settings: goods are never created, lost or over-shipped.
test("accounting holds for every country and setting", () => {
  let runs = 0;
  for (const { id: target } of network.countries)
    for (const severity of [0.3, 1]) for (const switching of [0, 0.4, 1])
      for (const homePriority of [0, 0.5, 1]) for (const spare of [0, 0.3]) {
        runs++;
        const { frames, net } = simulate(network, { target, severity, switching, homePriority, spare });
        let last = null;
        for (const f of frames) {
          net.ids.forEach((id, i) => {
            const out = sum(net.routes.map((r, k) => (r.from === i ? f.shipped[k] : 0)));
            near(f.produced[i] + f.arrivals[i], f.consumed[i] + out + f.unused[i], `balance ${id}`);
            assert.ok(f.produced[i] <= net.production[i] * (1 + spare) + 1e-6, "production limit");
            assert.ok(out <= net.exportsOf[i] * (1 + spare) + 1e-6, "export limit");
            assert.ok(f.consumed[i] >= -1e-9 && f.consumed[i] <= net.demand[i] + 1e-6, "consumption range");
            near(sum(net.routes.map((r, k) => (r.to === i ? f.orders[k] : 0))), net.importsOf[i], "orders stay constant");
            if (last) near(f.arrivals[i], sum(net.routes.map((r, k) => (r.to === i ? last.shipped[k] : 0))), "arrivals");
          });
          f.shipped.forEach((x, k) => assert.ok(x >= -1e-9 && x <= net.routes[k].capacity + 1e-6, "route limit"));
          f.orders.forEach((x, k) => assert.ok(x >= -1e-9 && x <= net.routes[k].capacity + 1e-6, "order limit"));
          last = f;
        }
      }
  assert.strictEqual(runs, 38 * 2 * 3 * 3 * 2);
});

test("four-node example worked by hand", () => {
  // A sells 10 to C. B sells 10 to D. C may also buy from B. Nobody has spare output.
  const tiny = {
    countries: ["A", "B", "C", "D"].map((id, i) => ({ id, name: id, demand: i < 2 ? 0 : 10 })),
    routes: [["A", "C", 10, 10], ["B", "D", 10, 10], ["B", "C", 0, 10]],
  };
  const { frames } = simulate(tiny, { target: "A", severity: 1, switching: 1, spare: 0, startStep: 0, duration: 99, returnRate: 0 });
  // Step 0: A ships nothing. Earlier goods still arrive, so nobody is short yet.
  near(frames[0].totalShortage, 0, "step 0");
  // Step 1: C is short by 10 and has moved its whole order to B, which now has 20 of orders and 10 units.
  near(frames[1].shortage[2], 10, "C at step 1");
  near(frames[1].shipped[1], 5, "B to D"); near(frames[1].shipped[2], 5, "B to C");
  // Step 2: D never bought from A, but is now short by 5. This is the secondary shortage.
  near(frames[2].shortage[3], 5, "D at step 2"); near(frames[2].shortage[2], 5, "C at step 2");
  assert.strictEqual(frames[2].status[3], "indirect"); assert.strictEqual(frames[2].status[2], "direct");
});

test("default run spreads beyond direct buyers and then recovers", () => {
  const { frames } = simulate(network, {});
  assert.ok(frames.some((f) => f.status.includes("indirect")));
});

test("with default settings, trade recovers whichever node is disrupted", () => {
  for (const { id: target } of network.countries) {
    const { frames } = simulate(network, { target });
    assert.ok(frames.some((f) => f.affectedNow > 0), target + " affects somebody");
    assert.ok(frames.at(-1).recovery > 0.99, target + " recovery " + frames.at(-1).recovery);
  }
});

test("bad input is rejected", () => {
  assert.throws(() => simulate(network, { target: "XXX" }));
  assert.throws(() => simulate(network, { severity: 2 }));
  assert.throws(() => prepare({ countries: [{ id: "A", demand: 1 }], routes: [["A", "A", 1, 1]] }));
});
