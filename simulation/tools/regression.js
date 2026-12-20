/*
 * How much does each version 4 change move the results, compared with the frozen version 3 baseline?
 *   node simulation/tools/regression.js        writes regression/*.csv and regression/summary.md
 * 2019 only. This measures the software changes. It is NOT the research experiment, and no choice is ranked as best.
 */
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..", ".."), OLD = path.join(ROOT, "archive/simulator_v3_baseline/simulation/js"), OUT = path.join(ROOT, "regression");
const old = { ...require(OLD + "/model.js"), ...require(OLD + "/oil-network.js"), ...require(OLD + "/metrics.js") };
const { runOne } = require("./experiment.js"), { lossByNode } = require("../js/metrics.js");
const issues = require("../js/oil-network.js").unreliableIn(2019), out = Object.keys(issues).join(", ");
const TARGETS = ["SAU", "RUS", "USA", "NORDIC", "MEAST"], sum = (v) => v.reduce((a, b) => a + b, 0), r1 = (x) => Math.round(x * 10) / 10;

const baseline = Object.fromEntries(TARGETS.map((target) => { const net = old.buildOilNetwork(2019), s = { ...net.settings, target }, run = old.simulate(net, s); return [target, { run, result: old.measure(run, old.simulate(net, { ...s, switching: 0 })), loss: old.lossByNode(run) }]; }));
const RULES = [3, 30, 300], choice = (sellerStrength) => ({ sellerRule: "choice", sellerStrength }), gradual = (sellerStrength) => ({ sellerRule: "gradual", sellerStrength }), spare = (spareWhere, targetSpare = 0) => ({ spareWhere, spareShare: 0.03, targetSpare });
const steps = [
  ["Version 4 code, version 3 settings", "check", {}],
  ...RULES.map((k) => [`Choice rule, strength ${k}`, "D1", choice(k)]), ...RULES.map((k) => [`Earlier draft rule (gradual), strength ${k}`, "D1", gradual(k)]),
  ["No spare output for the disrupted place", "D2", { targetSpare: 0 }],
  ...["even", "saudi", "middle_east"].flatMap((w) => [[`Spare: ${w}`, "D2", spare(w)], [`Spare: ${w}, disrupted place may use its own`, "D2", spare(w, 1)]]),
  ...["saudi", "middle_east"].flatMap((w) => [0, 0.2].map((x) => [`Spare: ${w}, ${x * 100}% outside the region instead of 10%`, "D2", { ...spare(w), spareResidual: x }])),
  ["Quantities: as reported", "D4", { data: "reported" }], ["Quantities: corrected (new file)", "D4", { data: "corrected" }], ["Quantities: only low prices corrected", "D4", { data: "low_only" }], ["Quantities: low and missing corrected", "D4", { data: "low_and_missing" }],
];
const combos = RULES.flatMap((k) => ["even", "saudi", "middle_east"].flatMap((w) => [0, 1].flatMap((own) => ["reported", "low_only", "corrected"].map((data) => [`strength ${k}, ${w}, own spare ${own}, ${data}`, "all", { ...choice(k), ...spare(w, own), data }]))));

const rows = [], places = [];
for (const [name, change, settings] of [...steps, ...combos]) for (const target of TARGETS) {
  const { run, result: m } = runOne({ year: 2019, target, ...settings }), b = baseline[target], loss = lossByNode(run), volume = run.settings.stepDays / 1000;
  const moved = volume * sum(run.net.ids.map((id, i) => Math.abs(loss[i] - b.loss[b.run.net.index.get(id)]))) / 2;
  rows.push({ change, setting: name, target, lost: m.lost, lost_baseline: b.result.lost, passed_on: m.passedOn, passed_on_baseline: b.result.passedOn, passed_on_checked: m.passedOnChecked, passed_on_excluded_places: m.passedOn - m.passedOnChecked,
    usable_spare_kbd: m.usableSpare, moved_to_another_seller: m.movedAwayShare, hardest_hit: m.hardestHit, hardest_hit_grade: m.hardestHitGrade, hardest_hit_baseline: b.result.hardestHit, hardest_hit_baseline_excluded: b.result.hardestHit in issues, half_of_differences_by_place: moved });
  if (change !== "check") run.net.ids.forEach((id, i) => { if (loss[i] * volume >= 0.05) places.push({ change, setting: name, target, place: id, lost: loss[i] * volume, lost_baseline: b.loss[b.run.net.index.get(id)] * volume, in_place_conclusions: id in issues ? "no: " + issues[id].replace(/,/g, ";") : "yes" }); });
}
/** How rough is "passed on" as one setting moves? Rise while spare rises, and changes of direction as switching rises. */
const rough = [];
for (const [name, rule] of [["cutoff (version 3)", {}], ...RULES.map((k) => [`choice ${k}`, choice(k)]), ...RULES.map((k) => [`gradual ${k}`, gradual(k)])]) for (const target of TARGETS) {
  const line = (key, values) => values.map((v) => runOne({ year: 2019, target, ...rule, [key]: v }).result.passedOn);
  const a = line("spare", Array.from({ length: 21 }, (_, i) => i * 0.005)), w = line("switching", Array.from({ length: 15 }, (_, i) => 0.1 + i * 0.05));
  const turns = w.slice(2).filter((x, i) => Math.abs(x - w[i + 1]) > 0.5 && Math.abs(w[i + 1] - w[i]) > 0.5 && (x - w[i + 1]) * (w[i + 1] - w[i]) < 0).length;
  rough.push({ rule: name, target, rise_as_spare_rises: sum(a.slice(1).map((x, i) => Math.max(0, x - a[i]))), turns_as_switching_rises: turns });
}
const csv = (name, list) => fs.writeFileSync(path.join(OUT, name), [Object.keys(list[0]).join(","), ...list.map((r) => Object.values(r).map((v) => (typeof v === "number" ? +v.toFixed(4) : /[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(","))].join("\n") + "\n");
fs.mkdirSync(OUT, { recursive: true }); csv("changes_2019.csv", rows); csv("by_place_2019.csv", places); csv("roughness_2019.csv", rough);

const cell = (name, f) => TARGETS.map((t) => f(rows.find((r) => r.setting === name && r.target === t))).join(" | "), head = (first) => `| ${first} | ${TARGETS.join(" | ")} |\n|---|${TARGETS.map(() => "--:|").join("")}`;
const table = (first, list, f) => [head(first), ...list.map(([name]) => `| ${name} | ${cell(name, f)} |`)].join("\n");
const span = (key) => TARGETS.map((t) => { const v = rows.filter((r) => r.change === "all" && r.target === t).map((r) => r[key]); return `${r1(Math.min(...v))} to ${r1(Math.max(...v))}`; }).join(" | ");
fs.writeFileSync(path.join(OUT, "summary.md"), `# Version 4 against the version 3 baseline

GENERATED by \`node simulation/tools/regression.js\`. 2019 only, 50% loss for 6 months. Million barrels. These are software comparisons, not findings, and no choice is ranked as best.

## Passed on by switching, one change at a time
${table("Change", steps, (r) => r1(r.passed_on))}

## The same, without places whose 2019 data are unreliable (D3): ${out}
${table("Change", steps, (r) => r1(r.passed_on_checked))}

## Total lost
${table("Change", steps, (r) => r1(r.lost))}

## Difference by place: all gains and losses against the baseline, added up and halved (includes any change in the total)
${table("Change", steps, (r) => r1(r.half_of_differences_by_place))}

## Hardest-hit place (those places can no longer be named)
${head("Change").replace(/--:/g, "---")}
| Version 3, as published | ${TARGETS.map((t) => baseline[t].result.hardestHit).join(" | ")} |
${steps.map(([name]) => `| ${name} | ${cell(name, (r) => `${r.hardest_hit} (${r.hardest_hit_grade})`)} |`).join("\n")}

## Spare output that can be used while the disruption lasts (thousand barrels a day)
${table("Change", steps.filter(([, c]) => c === "D2"), (r) => Math.round(r.usable_spare_kbd))}

## Share of the orders buyers tried to move that reached a different seller (%)
The rest goes back to a seller that had just delivered too little. So "40% switching" never means that 40% really moves.
${table("Change", steps.filter(([, c]) => c === "D1" || c === "check"), (r) => Math.round(100 * r.moved_to_another_seller))}

## All changes together: range over 54 combinations of strength (3, 30, 300), spare placement, own spare and quantities
${head("Measure")}
| Version 3: passed on | ${TARGETS.map((t) => r1(baseline[t].result.passedOn)).join(" | ")} |
| Version 4: passed on | ${span("passed_on")} |
| Version 4: passed on, without unreliable places | ${span("passed_on_checked")} |
| Version 3: lost | ${TARGETS.map((t) => r1(baseline[t].result.lost)).join(" | ")} |
| Version 4: lost | ${span("lost")} |

## How jumpy is "passed on"?
"Rise" adds up every increase while spare goes from 0% to 10% (it should be near 0). "Turns" counts changes of direction while switching goes from 10% to 80%.

| Rule | ${TARGETS.map((t) => t + " rise / turns").join(" | ")} |
|---|${TARGETS.map(() => "--:|").join("")}
${[...new Set(rough.map((r) => r.rule))].map((n) => `| ${n} | ${rough.filter((r) => r.rule === n).map((r) => `${r1(r.rise_as_spare_rises)} / ${r.turns_as_switching_rises}`).join(" | ")} |`).join("\n")}
`);
console.log(rows.length + " comparisons written to regression/");
