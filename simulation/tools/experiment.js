/*
 * Runs a grid of simulations on the real oil network and writes one row per run.
 *   node simulation/tools/experiment.js --check experiments/main_v4.json    checks the plan, runs nothing
 *   node simulation/tools/experiment.js experiments/smoke_v4.json           runs it
 * Every setting is checked before anything runs, so a typing mistake stops the experiment instead of being ignored.
 * A plan that needs a hypothesis runs only when it has one AND the student has set "approved": true.
 * Also used by src/oil_benchmark.py:  --scenario '{"year":2019,"target":"SAU"}'  prints one run as JSON.
 */
const fs = require("fs"), path = require("path"), crypto = require("crypto"), { execFileSync } = require("child_process");
const { simulate, DEFAULTS } = require("../js/model.js");
const { buildOilNetwork, placeSpare, YEARS, DATA_VERSIONS, SPARE_PLACEMENTS, SETTINGS } = require("../js/oil-network.js");
const { measure } = require("../js/metrics.js");
const geography = require("../js/geography.js"), issues = require("../js/data-issues.js");
const ROOT = path.join(__dirname, "..", "..");

const oneOf = (list) => [(v) => list.includes(v), "one of " + list.join(", ")];
const between = (low, high) => [(v) => typeof v === "number" && v >= low && v <= high, `a number from ${low} to ${high}`];
const whole = (low, high) => [(v) => Number.isInteger(v) && v >= low && v <= high, `a whole number from ${low} to ${high}`];
/** Every setting a plan may use, and its allowed values. */
const ALLOWED = {
  year: oneOf(YEARS), data: oneOf(DATA_VERSIONS), target: oneOf(geography.nodes.map((n) => n.id)), routeGrowth: between(1, 100),
  spareWhere: oneOf(SPARE_PLACEMENTS), spareShare: between(0, 1),
  sellerRule: oneOf(["cutoff", "gradual"]), sellerStrength: between(0.1, 1000), targetSpare: oneOf([0, 1]),
  severity: between(0, 1), switching: between(0, 1), homePriority: between(0, 1), returnRate: between(0, 1), exportHit: between(0, 1),
  spare: between(0, 1), stockDays: between(0, 365), affectedAt: between(0, 1), stepDays: between(0.01, 366),
  startStep: whole(0, 1000), duration: whole(0, 1000), repair: whole(0, 1000), steps: whole(1, 2000),
  shockPath: [(v) => Array.isArray(v) && v.length > 0 && v.every((x) => x >= 0 && x <= 1), "a list of numbers from 0 to 1"],
};

/** Problems with one set of settings. An empty list means it is fine. */
function problems(settings) {
  const bad = [];
  for (const [key, value] of Object.entries(settings)) {
    if (!Object.hasOwn(ALLOWED, key)) bad.push(`unknown setting "${key}"`);
    else if (!ALLOWED[key][0](value)) bad.push(`${key} = ${JSON.stringify(value)} is not ${ALLOWED[key][1]}`);
  }
  const has = (key) => settings[key] !== undefined;
  if (!has("year")) bad.push("year is missing");
  if (has("spareWhere") !== has("spareShare")) bad.push("spareWhere and spareShare must be given together");
  if (has("spareWhere") && has("spare")) bad.push("use spare (version 3 rule) or spareWhere with spareShare, not both");
  if (has("sellerStrength") && settings.sellerRule !== "gradual") bad.push('sellerStrength only works with sellerRule "gradual"');
  return bad;
}

function runOne(all) {
  const bad = problems(all);
  if (bad.length) throw new Error(bad.join("; "));
  const { year, data, routeGrowth, spareWhere, spareShare, ...settings } = all;
  const options = Object.fromEntries(Object.entries({ data, routeGrowth }).filter(([, v]) => v !== undefined));
  const net = buildOilNetwork(year, options);
  const full = { ...net.settings, ...settings };
  if (spareWhere) Object.assign(full, { spare: 0, spareAt: placeSpare(net, spareWhere, spareShare) });
  const run = simulate(net, full), still = simulate(net, { ...full, switching: 0 });
  const grade = (id) => (id ? net.countries.find((c) => c.id === id).quality.grade : "");
  const result = measure(run, still, net.excluded);
  return { net, run, still, result: { ...result, targetGrade: grade(full.target), hardestHitGrade: grade(result.hardestHit) } };
}

/** Every combination of the listed values, in a fixed order. */
function combinations(grid) {
  return Object.entries(grid).reduce((all, [key, values]) => all.flatMap((c) => values.map((v) => ({ ...c, [key]: v }))), [{}]);
}

const PLAN_KEYS = ["purpose", "notes", "needs_hypothesis", "hypothesis", "approved", "fixed", "grid", "output"];
/** Problems with a whole plan, found without running it. */
function planProblems(plan) {
  const bad = Object.keys(plan).filter((k) => !PLAN_KEYS.includes(k)).map((k) => `unknown plan entry "${k}"`);
  const grid = plan.grid, fixed = plan.fixed || {};
  if (!grid || !Object.keys(grid).length) return [...bad, "the grid is missing"];
  if (typeof plan.output !== "string" || !/^experiments\/output\/[\w-]+\.csv$/.test(plan.output)) bad.push("output must look like experiments/output/name.csv");
  for (const [key, values] of Object.entries(grid)) {
    if (!Array.isArray(values) || !values.length) { bad.push(`${key} needs a list of values`); continue; }
    if (new Set(values.map((v) => JSON.stringify(v))).size !== values.length) bad.push(`${key} lists a value twice`);
    if (key in fixed) bad.push(`${key} is both fixed and in the grid`);
  }
  if (bad.length) return bad;
  const found = new Set();
  for (const c of combinations(grid)) for (const p of problems({ ...fixed, ...c })) found.add(p);
  return [...bad, ...found];
}

const hash = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
function git(...args) { try { return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return null; } }

/** What is needed to repeat a run: the plan, every file it used, the code version, and a fingerprint of the results. */
function manifest(plan, out, runs) {
  const used = ["js/model.js", "js/metrics.js", "js/oil-network.js", "js/oil-data.js", "js/oil-data-v4.js", "js/data-issues.js", "js/geography.js", "tools/experiment.js"].map((f) => path.join(__dirname, "..", f));
  return { plan, runs, model_defaults: DEFAULTS, network_defaults: SETTINGS, code: Object.fromEntries(used.map((f) => [path.relative(ROOT, f), hash(f)])),
    git_commit: git("rev-parse", "HEAD"), uncommitted_changes: git("status", "--porcelain", "--", "simulation", "experiments/*.json") !== "",
    node_version: process.version, results_sha256: hash(out), excluded_from_place_conclusions: issues };
}

function main(args) {
  const checkOnly = args.includes("--check"), name = args.find((a) => !a.startsWith("--"));
  const file = path.resolve(name), plan = JSON.parse(fs.readFileSync(file, "utf8")), stop = (text) => { console.error(text); process.exit(1); };
  const bad = planProblems(plan);
  if (bad.length) stop("This plan has problems, so nothing was run:\n  " + bad.join("\n  "));
  const list = combinations(plan.grid);
  if (checkOnly) return console.log(`The plan is valid: ${list.length} runs. Nothing was run.`);
  if (plan.needs_hypothesis && !(plan.hypothesis || "").trim()) stop("Write your hypothesis in " + path.relative(ROOT, file) + " first. That way nobody can say it was chosen after seeing the results.");
  if (plan.needs_hypothesis && plan.approved !== true) stop('This plan is not approved yet. When you accept the revised model, set "approved": true in ' + path.relative(ROOT, file) + ".");
  const rows = list.map((c) => ({ ...c, ...runOne({ ...plan.fixed, ...c }).result }));
  const keys = Object.keys(rows[0]), show = (v) => (typeof v === "number" ? +v.toFixed(6) : v);
  const out = path.join(ROOT, plan.output);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, [keys.join(","), ...rows.map((r) => keys.map((k) => show(r[k])).join(","))].join("\n") + "\n");
  fs.writeFileSync(out.replace(/\.csv$/, ".manifest.json"), JSON.stringify(manifest(plan, out, rows.length), null, 2) + "\n");
  console.log(`${rows.length} runs written to ${plan.output}`);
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
  } else main(process.argv.slice(2));
}
module.exports = { runOne, combinations, problems, planProblems, manifest };
