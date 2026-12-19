/*
 * AUDIT ONLY. Loads the real model.js and, in memory, adds one extra input: spare capacity per place.
 * Reads the frozen baseline (version 3), which is what was audited. It is not changed. With no extra input the results are identical (checked below).
 * spareAt = { SAU: 1400, ... } in thousand barrels a day. It raises both the production and the export limit.
 */
const fs = require("fs"), path = require("path");
const JS = path.join(__dirname, "..", "archive", "simulator_v3_baseline", "simulation", "js");
const real = require(path.join(JS, "model.js"));
const { buildOilNetwork } = require(path.join(JS, "oil-network.js"));
const { measure, lossByNode } = require(path.join(JS, "metrics.js"));

let text = fs.readFileSync(path.join(JS, "model.js"), "utf8");
function swap(a, b) { if (text.split(a).length !== 2) throw new Error("model.js changed; update audit/lab.js: " + a); text = text.replace(a, b); }
swap("net.production[i] * (1 + s.spare) * working", "(net.production[i] * (1 + s.spare) + (s.spareAt ? s.spareAt[net.ids[i]] || 0 : 0)) * working");
swap("net.exportsOf[i] * (1 + s.spare) * (1 -", "(net.exportsOf[i] * (1 + s.spare) + (s.spareAt ? s.spareAt[net.ids[i]] || 0 : 0)) * (1 -");
const box = { exports: {} };
new Function("module", "window", text)(box, undefined);
const lab = box.exports;

function both(net, settings, engine = lab) {
  const s = { ...net.settings, ...settings };
  const run = engine.simulate(net, s), still = engine.simulate(net, { ...s, switching: 0 });
  return { run, still, m: measure(run, still), loss: lossByNode(run) };
}
module.exports = { real, lab, both, buildOilNetwork, measure, lossByNode };
if (require.main === module) {
  const net = buildOilNetwork(2019);
  for (const { id } of net.countries) require("assert").deepStrictEqual(both(net, { target: id }).run.frames, both(net, { target: id }, real).run.frames);
  console.log("With no extra input, the audit copy equals model.js for all 40 places.");
}
