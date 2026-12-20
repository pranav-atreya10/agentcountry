/*
 * CONTROLS. Connects the sliders and buttons to the model and the drawing.
 * The whole run is calculated at once, then played back. That is why you can
 * drag the timeline, and why the same settings always replay the same way.
 */
(function () {
  // ?data=2019 picks a year of real crude-oil trade. ?data=synthetic is the invented teaching network.
  const model = window.CascadeModel, oil = window.OilNetwork;
  const $ = (id) => document.getElementById(id);
  const asked = new URLSearchParams(location.search).get("data");
  // ?quantities=corrected picks one of the version 4 data files. Without it the page shows the version 3 baseline.
  const quantities = new URLSearchParams(location.search).get("quantities"), askedVersion = oil.DATA_VERSIONS.includes(quantities) ? quantities : "baseline";
  const chosen = asked === "synthetic" || oil.YEARS.includes(Number(asked)) ? asked : "2019";
  const network = chosen === "synthetic" ? window.SYNTHETIC_NETWORK : oil.buildOilNetwork(Number(chosen), { data: askedVersion });
  for (const year of oil.YEARS) $("data").append(new Option("Crude oil, " + year, year));
  $("data").append(new Option("Synthetic (invented)", "synthetic"));
  $("data").value = chosen;
  $("data").addEventListener("change", (e) => { location.search = "?data=" + e.target.value + (askedVersion === "baseline" ? "" : "&quantities=" + askedVersion); });
  const about = (strong, text) => { const b = document.createElement("strong"); b.textContent = strong; $("about").append(b, " " + text + " "); };
  if (network.real) about("Real trade, assumed behavior.", `Trade and production are ${network.year} data. How countries react is assumed. Not a forecast.`);
  if (network.impossible && network.impossible.length) about("Impossible quantities.", "In this year the reported trade has " + network.impossible.map((x) => `${window.GEOGRAPHY.NAMES[x.country]} exporting ${x.unexplained_kbd.toLocaleString("en-US")} thousand barrels a day more than it had`).join(" and ") + ". Do not use this view for results.");
  if (!network.real) about("Synthetic data.", "Real places, invented trade. Every node has identical numbers. Not a forecast.");
  const percent = (v) => Math.round(v * 100) + "%";
  const unit = network.real ? "month" : "step";
  const steps = (v) => v + " " + unit + (v === 1 ? "" : "s");
  const days = (v) => v + (v === 1 ? " day" : " days");
  const SLIDERS = [
    { key: "severity", box: "main-sliders", name: "Disruption severity", max: 1, step: 0.05, show: percent, note: network.real ? "Share of production lost" : "Share of output and exports lost" },
    { key: "switching", box: "main-sliders", name: "Ease of switching suppliers", max: 1, step: 0.05, show: percent, note: `Share of each unfilled order moved per ${unit}` },
    { key: "speed", box: "main-sliders", name: "Playback speed", min: 0.5, max: 6, step: 0.5, show: (v) => v + "/s", note: `${network.real ? "Months" : "Steps"} per second. Does not change results` },
    { key: "spare", box: "more-sliders", name: "Spare capacity", max: network.real ? 0.2 : 0.5, step: network.real ? 0.01 : 0.05, show: percent, note: "Extra output and exports above normal" },
    { key: "stockDays", box: "more-sliders", name: "Usable stocks", max: 90, step: 5, show: days, note: "Days of normal use, the same for every place" },
    { key: "homePriority", box: "more-sliders", name: "Home priority", max: 1, step: 0.1, show: percent, note: "0% cuts home and exports equally. 100% serves home first" },
    { key: "duration", box: "more-sliders", name: "Length of disruption", min: 1, max: 20, step: 1, show: steps, note: "Time at full severity" },
    { key: "repair", box: "more-sliders", name: "Repair time", max: 15, step: 1, show: steps, note: "Straight-line return to normal" },
    { key: "returnRate", box: "more-sliders", name: "Return to usual suppliers", max: 1, step: 0.05, show: percent, note: `Share of the gap closed per ${unit}` },
  ];
  const settings = Object.assign({}, model.DEFAULTS, network.settings, { speed: 1.5 });
  const original = Object.assign({}, settings);
  // Version 4 choices. The page opens on the version 3 baseline until the revised model is approved.
  const RULES = [["cutoff", "Version 3 cutoff (jumps, see audit)"], ["choice 3", "Prefer reliable sellers: weakly (3)"], ["choice 30", "Prefer reliable sellers: strongly (30)"], ["choice 300", "Prefer reliable sellers: almost only the best (300)"]];
  const PLACES = [["slider", "Version 3: same share everywhere"], ["even", "Even, by output"], ["saudi", "Mostly Saudi Arabia (70%), 10% outside the region"], ["middle_east", "Across the Middle East, 10% outside it"]];
  const QUANTITIES = [["baseline", "Version 3 baseline"], ["reported", "As reported"], ["corrected", "Corrected by price"], ["low_only", "Only low prices corrected"], ["low_and_missing", "Low and missing corrected"]];
  for (const [id, options] of [["seller-rule", RULES], ["spare-where", PLACES], ["quantities", QUANTITIES]]) for (const [value, text] of options) $(id).append(new Option(text, value));
  $("quantities").value = askedVersion;
  $("v4-choices").hidden = !network.real;
  $("seller-rule").addEventListener("change", () => rerun());
  $("spare-where").addEventListener("change", () => rerun());
  $("quantities").addEventListener("change", (e) => { location.search = "?data=" + chosen + "&quantities=" + e.target.value; });
  function withChoices(s) {
    const [rule, strength] = $("seller-rule").value.split(" "), where = $("spare-where").value;
    const out = Object.assign({}, s, { sellerRule: rule }, strength ? { sellerStrength: Number(strength) } : {});
    return !network.real || where === "slider" ? out : Object.assign(out, { spare: 0, spareAt: oil.placeSpare(network, where, s.spare), targetSpare: 0 });
  }
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let run, position = 0, playing = false, reported = -1, before = null, clock = 0;

  const view = window.createCascadeView(network, window.GEOGRAPHY, window.WORLD_MAP, (id) => { settings.target = id; rerun(); });

  for (const [type, label] of [["country", "Countries"], ["region", "Regions"]]) {
    const group = document.createElement("optgroup");
    group.label = label;
    for (const c of network.countries) if (c.type === type) group.append(new Option(c.name, c.id));
    $("target").append(group);
  }
  $("target").addEventListener("change", (e) => { settings.target = e.target.value; rerun(); });

  for (const s of SLIDERS) {
    const field = document.createElement("label");
    field.className = "field";
    field.innerHTML = `<span class="top"><span>${s.name}</span><output></output></span>
      <input type="range" min="${s.min || 0}" max="${s.max}" step="${s.step}"><small>${s.note}</small>`;
    s.input = field.querySelector("input");
    s.output = field.querySelector("output");
    s.input.addEventListener("input", () => {
      settings[s.key] = Number(s.input.value);
      if (s.key === "speed") showSettings(); else rerun();
    });
    $(s.box).appendChild(field);
  }

  function showSettings() {
    $("target").value = settings.target;
    for (const s of SLIDERS) { s.input.value = settings[s.key]; s.output.textContent = s.show(settings[s.key]); }
  }

  /** New settings: calculate a new run and go back to step 0. */
  function rerun() {
    const { speed, ...own } = settings, modelSettings = withChoices(own);
    run = model.simulate(network, modelSettings);
    $("scrub").max = run.frames.length - 1;
    const still = model.simulate(network, Object.assign({}, modelSettings, { switching: 0 }));
    view.load(run, window.CascadeMetrics.measure(run, still, network.excluded));
    showSettings();
    reported = -1;
    go(0);
    setPlaying(false);
  }

  function go(newPosition) {
    position = Math.max(0, Math.min(run.frames.length - 1, newPosition));
    view.draw(position, clock);
    const step = Math.floor(position);
    if (step !== reported) { reported = step; view.report(step); $("scrub").value = step; }
  }

  function setPlaying(on) {
    playing = on;
    const end = run.frames.length - 1;
    $("play").textContent = on ? "Pause" : position >= end ? "Replay" : position > 0 ? "Continue" : "Start";
  }

  $("play").addEventListener("click", () => {
    if (!playing && position >= run.frames.length - 1) go(0);
    setPlaying(!playing);
  });
  $("step").addEventListener("click", () => { go(Math.floor(position) + 1); setPlaying(false); });
  $("reset").addEventListener("click", () => { go(0); setPlaying(false); });
  $("defaults").addEventListener("click", () => { Object.assign(settings, original, { target: settings.target }); $("seller-rule").value = "cutoff"; $("spare-where").value = "slider"; rerun(); });
  $("scrub").addEventListener("input", (e) => { go(Number(e.target.value)); setPlaying(false); });

  function tick(now) {
    const seconds = before === null ? 0 : Math.min(0.1, (now - before) / 1000);
    before = now;
    if (playing) {
      if (!still) clock += seconds;
      go(position + seconds * settings.speed);
      if (position >= run.frames.length - 1) setPlaying(false);
    }
    requestAnimationFrame(tick);
  }

  rerun();
  requestAnimationFrame(tick);
})();
