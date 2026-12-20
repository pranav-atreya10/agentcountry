/*
 * Runs a grid of simulations on the real oil network and writes one row per run.
 *   node simulation/tools/experiment.js --check experiments/main_v4.json    checks the plan, runs nothing
 *   node simulation/tools/experiment.js experiments/smoke_v4.json           runs it
 * Every setting is checked before anything runs, so a typing mistake stops the experiment instead of being ignored.
 * EVERY plan needs a hypothesis and "approved": true, set by the student. The only exception is a plan marked
 * "software_check": true, which may use 2019 only and at most 50 runs.
 * Also used by src/oil_benchmark.py:  --scenario '{"year":2019,"target":"SAU"}'  prints one run as JSON.
 */
const fs = require("fs"), path = require("path"), crypto = require("crypto"), { execFileSync } = require("child_process");
const { simulate, DEFAULTS } = require("../js/model.js");
const { buildOilNetwork, placeSpare, unreliableIn, RESIDUAL, YEARS, DATA_VERSIONS, SPARE_PLACEMENTS, SETTINGS } = require("../js/oil-network.js");
const { measure } = require("../js/metrics.js");
const geography = require("../js/geography.js");
const ROOT = path.join(__dirname, "..", "..");

const oneOf = (list) => [(v) => list.includes(v), "one of " + list.join(", ")];
const between = (low, high) => [(v) => typeof v === "number" && v >= low && v <= high, `a number from ${low} to ${high}`];
const whole = (low, high) => [(v) => Number.isInteger(v) && v >= low && v <= high, `a whole number from ${low} to ${high}`];
/** Every setting a plan may use, and its allowed values. */
const ALLOWED = {
  year: oneOf(YEARS), data: oneOf(DATA_VERSIONS), target: oneOf(geography.nodes.map((n) => n.id)), routeGrowth: between(1, 100),
  spareWhere: oneOf(SPARE_PLACEMENTS), spareShare: between(0, 1), spareResidual: between(0, 0.3),
  sellerRule: oneOf(["cutoff", "gradual", "choice"]), sellerStrength: between(0.1, 1000), targetSpare: oneOf([0, 1]),
  severity: between(0, 1), switching: between(0, 1), homePriority: between(0, 1), returnRate: between(0, 1), exportHit: between(0, 1),
  spare: between(0, 1), stockDays: between(0, 365), affectedAt: between(0, 1), stepDays: between(0.01, 366),
  startStep: whole(0, 1000), duration: whole(0, 1000), repair: whole(0, 1000), steps: whole(1, 2000),
  shockPath: [(v) => Array.isArray(v) && v.length > 0 && v.every((x) => x >= 0 && x <= 1), "a list of numbers from 0 to 1"],
};

const cache = new Map();
function networkAt(year, data) { const key = data + year; if (!cache.has(key)) cache.set(key, buildOilNetwork(year, { data })); return cache.get(key); }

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
  if (has("spareResidual") && !has("spareWhere")) bad.push("spareResidual only works with spareWhere");
  if (has("spareWhere") && has("spare")) bad.push("use spare (version 3 rule) or spareWhere with spareShare, not both");
  if (!has("target")) bad.push("target is missing");
  const strong = ["gradual", "choice"].includes(settings.sellerRule);
  if (strong && !has("sellerStrength")) bad.push(`sellerRule "${settings.sellerRule}" needs a sellerStrength`);
  if (has("shockPath")) for (const key of ["severity", "startStep", "duration", "repair"]) if (has(key)) bad.push(`${key} is ignored when shockPath is given, so leave it out`);
  const full = { ...SETTINGS, ...settings };
  if (!has("shockPath") && full.steps < full.startStep + full.duration + full.repair + 3) bad.push("steps is too small: the run would end before recovery can be measured");
  if (has("sellerStrength") && !strong) bad.push('sellerStrength only works with sellerRule "gradual" or "choice"');
  return bad;
}

function runOne(all) {
  const bad = problems(all);
  if (bad.length) throw new Error(bad.join("; "));
  const { year, data, routeGrowth, spareWhere, spareShare, spareResidual, ...settings } = all;
  const options = Object.fromEntries(Object.entries({ data, routeGrowth }).filter(([, v]) => v !== undefined));
  const net = buildOilNetwork(year, options);
  const full = { ...net.settings, ...settings };
  if (spareWhere) Object.assign(full, { spare: 0, spareAt: placeSpare(net, spareWhere, spareShare, spareResidual) });
  const run = simulate(net, full), still = simulate(net, { ...full, switching: 0 });
  const grade = (id) => (id ? net.countries.find((c) => c.id === id).quality.grade : "");
  const result = measure(run, still, net.excluded);
  // Spare output that can be used while the disruption is at its worst
  const own = net.countries.map((c, i) => run.net.production[i] * run.settings.spare + ((run.settings.spareAt || {})[c.id] || 0)), hit = run.target;
  const usableSpare = own.reduce((t, x, i) => t + (i === hit ? x * run.settings.targetSpare * (1 - Math.max(...run.frames.map((f) => f.shock))) : x), 0);
  const lostAtWorst = run.net.production[hit] * Math.max(...run.frames.map((f) => f.shock)), spareCoverage = lostAtWorst > 0 ? usableSpare / lostAtWorst : 0;
  // Of the orders buyers tried to move, the share that ended up with a different seller
  const movedAwayShare = run.moved.wanted > 0 ? run.moved.away / run.moved.wanted : 0;
  return { net, run, still, result: { ...result, usableSpare, spareCoverage, movedAwayShare, targetGrade: grade(full.target), hardestHitGrade: grade(result.hardestHit) } };
}

/** Every combination of the listed values, in a fixed order. */
function combinations(grid) {
  return Object.entries(grid).reduce((all, [key, values]) => all.flatMap((c) => values.map((v) => ({ ...c, [key]: v }))), [{}]);
}

const PLAN_KEYS = ["purpose", "notes", "software_check", "hypothesis", "hypothesis_status", "analysis", "approved", "fixed", "grid", "vary", "skip", "output"];
const CHECK_LIMIT = 50;
/** Choices a research plan must state, so that none is made silently by a default. */
const MUST_STATE = ["year", "target", "data", "sellerRule", "spareWhere", "spareShare", "targetSpare", "stockDays", "switching"];

/**
 * The runs of a plan: every combination in the grid, minus the ones listed in "skip".
 * With "vary", the grid is repeated once for each listed value, changing that one setting and keeping the rest of "fixed".
 */
function runsOf(plan) {
  const skipped = (c) => (plan.skip || []).some((rule) => Object.entries(rule).every(([k, v]) => c[k] === v));
  const base = Object.fromEntries(Object.keys(plan.vary || {}).map((k) => [k, plan.fixed[k]]));
  const changes = plan.vary ? Object.entries(plan.vary).flatMap(([k, values]) => values.map((v) => ({ ...base, [k]: v, varied: k }))) : [{}];
  return changes.flatMap((change) => combinations(plan.grid).map((c) => ({ ...c, ...change }))).filter((c) => !skipped({ ...plan.fixed, ...c }));
}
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
  for (const [key, values] of Object.entries(plan.vary || {})) {
    if (!Array.isArray(values) || !values.length || new Set(values).size !== values.length) bad.push(`vary: ${key} needs a list of different values`);
    else if (!(key in fixed)) bad.push(`vary: ${key} must have its normal value in "fixed"`);
    else if (values.includes(fixed[key])) bad.push(`vary: ${key} repeats its normal value`);
  }
  if (bad.length) return bad;
  for (const rule of plan.skip || []) if (!Object.keys(rule).length || !Object.entries(rule).every(([k, v]) => (grid[k] || []).includes(v))) bad.push("a skip rule does not match the grid: " + JSON.stringify(rule));
  if (bad.length) return bad;
  const runs = runsOf(plan), found = new Set(), check = plan.software_check === true;
  if ("software_check" in plan && typeof plan.software_check !== "boolean") found.add("software_check must be true or false");
  for (const c of runs) {
    const { varied, ...all } = { ...fixed, ...c };
    problems(all).forEach((p) => found.add(p));
    if (check) { if (all.year !== 2019) found.add("a software check may use 2019 only"); continue; }
    for (const key of MUST_STATE) if (all[key] === undefined) found.add(`a research plan must state ${key}`);
    if (YEARS.includes(all.year) && Object.hasOwn(unreliableIn(all.year), all.target)) found.add(`${all.target} cannot be the disrupted place in ${all.year}: its data are unreliable`);
    const broken = DATA_VERSIONS.includes(all.data) && YEARS.includes(all.year) ? networkAt(all.year, all.data).impossible : [];
    if (broken.length) found.add(`${all.data} ${all.year} is impossible (${broken.map((x) => `${x.country} exports ${x.unexplained_kbd} too much`).join(", ")}): add it to "skip"`);
  }
  if (!runs.length) found.add("no runs are left");
  if (check && runs.length > CHECK_LIMIT) found.add(`a software check may have at most ${CHECK_LIMIT} runs`);
  return [...found];
}

const hash = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
function git(...args) { try { return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return null; } }

/** What is needed to repeat a run: the plan, every file it used, the code version, and a fingerprint of the results. */
function manifest(plan, out, runs) {
  const used = ["js/model.js", "js/metrics.js", "js/oil-network.js", "js/oil-data.js", "js/oil-data-v4.js", "js/data-issues.js", "js/geography.js", "tools/experiment.js"].map((f) => path.join(__dirname, "..", f));
  return { plan, runs, model_defaults: DEFAULTS, network_defaults: { ...SETTINGS, spareResidual: RESIDUAL }, code: Object.fromEntries(used.map((f) => [path.relative(ROOT, f), hash(f)])),
    git_commit: git("rev-parse", "HEAD"), uncommitted_changes: git("status", "--porcelain", "--", "simulation", "experiments/*.json") !== "",
    node_version: process.version, results_sha256: hash(out), excluded_from_place_conclusions: Object.fromEntries([...new Set(runsOf(plan).map((c) => c.year || plan.fixed.year))].map((y) => [y, unreliableIn(y)])) };
}

function main(args) {
  const checkOnly = args.includes("--check"), name = args.find((a) => !a.startsWith("--"));
  const file = path.resolve(name), plan = JSON.parse(fs.readFileSync(file, "utf8")), stop = (text) => { console.error(text); process.exit(1); };
  const bad = plan.needs_hypothesis !== undefined ? ["this is a version 3 plan. It is kept for the record and must not be run"] : planProblems(plan);
  if (bad.length) stop("This plan has problems, so nothing was run:\n  " + bad.join("\n  "));
  const list = runsOf(plan), research = plan.software_check !== true;
  if (checkOnly) return console.log(`The plan is valid: ${list.length} runs. Nothing was run.`);
  if (research && !(plan.hypothesis || "").trim()) stop("Write your hypothesis in " + path.relative(ROOT, file) + " first. That way nobody can say it was chosen after seeing the results.");
  if (research && plan.approved !== true) stop('This plan is not approved yet. When you accept the revised model, set "approved": true in ' + path.relative(ROOT, file) + ".");
  const rows = list.map((c) => { const { varied, ...settings } = c; return { ...c, ...runOne({ ...plan.fixed, ...settings }).result }; });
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
module.exports = { runOne, combinations, runsOf, problems, planProblems, manifest };
