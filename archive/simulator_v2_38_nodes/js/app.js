/*
 * CONTROLS. Connects the sliders and buttons to the model and the drawing.
 * The whole run is calculated at once, then played back. That is why you can
 * drag the timeline, and why the same settings always replay the same way.
 */
(function () {
  const network = window.SYNTHETIC_NETWORK, model = window.CascadeModel;
  const $ = (id) => document.getElementById(id);
  const percent = (v) => Math.round(v * 100) + "%";
  const steps = (v) => v + (v === 1 ? " step" : " steps");
  const SLIDERS = [
    { key: "severity", box: "main-sliders", name: "Disruption severity", max: 1, step: 0.05, show: percent, note: "Share of output and exports lost" },
    { key: "switching", box: "main-sliders", name: "Ease of switching suppliers", max: 1, step: 0.05, show: percent, note: "Share of each unfilled order moved per step" },
    { key: "speed", box: "main-sliders", name: "Playback speed", min: 0.5, max: 6, step: 0.5, show: (v) => v + "/s", note: "Steps per second. Does not change results" },
    { key: "spare", box: "more-sliders", name: "Spare capacity", max: 0.5, step: 0.05, show: percent, note: "Extra output and exports above normal" },
    { key: "homePriority", box: "more-sliders", name: "Home priority", max: 1, step: 0.1, show: percent, note: "0% cuts home and exports equally. 100% serves home first" },
    { key: "duration", box: "more-sliders", name: "Length of disruption", min: 1, max: 20, step: 1, show: steps, note: "Time at full severity" },
    { key: "repair", box: "more-sliders", name: "Repair time", max: 15, step: 1, show: steps, note: "Straight-line return to normal" },
    { key: "returnRate", box: "more-sliders", name: "Return to usual suppliers", max: 1, step: 0.05, show: percent, note: "Share of the gap closed per step" },
  ];
  const settings = Object.assign({}, model.DEFAULTS, { speed: 1.5 });
  const original = Object.assign({}, settings);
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
    const { speed, ...modelSettings } = settings;
    run = model.simulate(network, modelSettings);
    $("scrub").max = run.frames.length - 1;
    view.load(run);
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
  $("defaults").addEventListener("click", () => { Object.assign(settings, original, { target: settings.target }); rerun(); });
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
