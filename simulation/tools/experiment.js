/*
 * Runs a grid of simulations on the real oil network and writes one row per run.
 *   node simulation/tools/experiment.js experiments/smoke.json
 * The grid file lists the values to combine. Output goes to the path in "output".
 * Also used by src/oil_benchmark.py:  --scenario '{"year":2019,"target":"SAU"}'  prints one run as JSON.
 */
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { simulate } = require("../js/model.js");
const { buildOilNetwork } = require("../js/oil-network.js");
const { measure } = require("../js/metrics.js");
const ROOT = path.join(__dirname, "..", "..");

function runOne({ year, routeGrowth, ...settings }) {
  const net = buildOilNetwork(year, { routeGrowth });
  const run = simulate(net, { ...net.settings, ...settings });
  const still = simulate(net, { ...net.settings, ...settings, switching: 0 });
  return { run, result: measure(run, still) };
}

/** Every combination of the listed values, in a fixed order. */
function combinations(grid) {
  return Object.entries(grid).reduce((all, [key, values]) => all.flatMap((c) => values.map((v) => ({ ...c, [key]: v }))), [{}]);
}

if (require.main === module) {
  const at = process.argv.indexOf("--scenario");
  if (at > 0) {
    const { run, result } = runOne(JSON.parse(process.argv[at + 1]));
    process.stdout.write(JSON.stringify({
      result, settings: run.settings, ids: run.net.ids, demand: run.net.demand, production: run.net.production,
      exportsOf: run.net.exportsOf, importsOf: run.net.importsOf, routes: run.net.routes, target: run.target,
      shock: run.frames.map((f) => f.shock), arrivals: run.frames.map((f) => f.arrivals), worstMonthlyShare: Math.max(...run.frames.map((f) => Math.max(...f.shortage.map((x, i) => (run.net.demand[i] > 1 ? x / run.net.demand[i] : 0))))),
    }));
  } else {
    const file = path.resolve(process.argv[2]), plan = JSON.parse(fs.readFileSync(file, "utf8"));
    if (plan.needs_hypothesis && !(plan.hypothesis || "").trim()) {
      console.error("Write your hypothesis in " + path.relative(ROOT, file) + " first. That way nobody can say it was chosen after seeing the results.");
      process.exit(1);
    }
    const rows = combinations(plan.grid).map((c) => ({ ...c, ...runOne({ ...plan.fixed, ...c }).result }));
    const keys = Object.keys(rows[0]), show = (v) => (typeof v === "number" ? +v.toFixed(6) : v);
    const out = path.join(ROOT, plan.output);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, [keys.join(","), ...rows.map((r) => keys.map((k) => show(r[k])).join(","))].join("\n") + "\n");
    const hash = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
    const used = ["model.js", "metrics.js", "oil-network.js", "oil-data.js", "geography.js"].map((f) => path.join(__dirname, "../js", f));
    fs.writeFileSync(out.replace(/\.csv$/, ".manifest.json"), JSON.stringify({ plan, runs: rows.length, code: Object.fromEntries(used.map((f) => [path.relative(ROOT, f), hash(f)])) }, null, 2) + "\n");
    console.log(`${rows.length} runs written to ${plan.output}`);
  }
}
module.exports = { runOne, combinations };
