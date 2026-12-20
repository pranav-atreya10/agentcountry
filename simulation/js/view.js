/*
 * DRAWING ONLY. Takes results from model.js and shows them.
 * It never changes a number. Values between two steps are blended just to look smooth.
 */
(function (root) {
  const NS = "http://www.w3.org/2000/svg";
  const LABEL = { normal: "Normal", disrupted: "Disrupted", direct: "Short (direct)", indirect: "Short (indirect)" };
  const CHART = { left: 34, right: 890, top: 8, bottom: 100 };
  const off = (v) => `${Math.abs(Math.round(v * 100))}% ${v < 0 ? "below" : "above"}`;
  const GRADE = {
    good: (v) => `Good. Crude use is ${off(v)} what JODI reports.`,
    fair: (v) => `Fair. Crude use is ${off(v)} what JODI reports.`,
    poor: (v) => v === null ? "Poor. Its trade and production records do not add up." : `Poor. Crude use is ${off(v)} what JODI reports. Do not draw conclusions about this place.`,
    unchecked: () => "Unchecked. JODI covers too little of this place to compare.",
    "no crude use": () => "Almost no crude oil is used here.",
  };
  const percent = (x) => Math.round(x * 100) + "%";
  const blend = (a, b, t) => a + (b - a) * t;
  const $ = (id) => document.getElementById(id);

  function el(name, attributes, parent) {
    const node = document.createElementNS(NS, name);
    for (const key in attributes) node.setAttribute(key, attributes[key]);
    if (parent) parent.appendChild(node);
    return node;
  }

  // Map areas: [name, left, top, width] in map units. The height follows from the shape of the drawing.
  const WIDTH = 1000, HEIGHT = 486;
  const AREAS = [
    ["World", 75, 12, 925], ["Europe", 418, 78, 250], ["Africa and Middle East", 330, 175, 490],
    ["Americas", 40, 100, 670], ["Asia and Pacific", 450, 120, 590],
  ];

  function createView(network, geography, world, onDisrupt) {
    const svg = $("network"), land = $("land");
    const at = new Map(network.countries.map((c) => [c.id, c]));
    const spot = new Map(network.countries.map((c) => [c.id, geography.project(c.at)]));
    // Real flows are much larger numbers than synthetic ones, so line widths are scaled. Results are not.
    const scaleBy = network.scale || 1, real = Boolean(network.real), unreliable = new Intl.ListFormat("en").format((network.excluded || []).map((id) => geography.nodes.find((n) => n.id === id).name)), StepName = real ? "Month" : "Step", stepName = StepName.toLowerCase();
    const CHANGE = 1.5 * scaleBy;            // smaller changes in flow are drawn as normal
    const FAINT = real ? 100 : 0;            // smaller routes are drawn only when their place is selected
    const width = (flow) => flow * 0.075 / scaleBy;
    const metShare = (used, need) => (need > 1e-9 ? used / need : 1);
    const amount = (x, perStep) => real ? (x * perStep / 1000).toLocaleString("en-US", { maximumFractionDigits: x * perStep < 10000 ? 1 : 0 }) + " million barrels" : Math.round(x).toLocaleString("en-US") + " units";
    svg.setAttribute("viewBox", `0 0 ${WIDTH} ${HEIGHT}`);
    let focus = null, zone = AREAS[0], scale = 1, clockNow = 0;

    // ---- Land. One shape per node, so a click anywhere inside a region selects that region.
    const shapes = el("g", { transform: `scale(${world.unit})` }, land);
    el("path", { d: world.other, class: "other" }, shapes);
    const places = new Map(network.countries.map((c) => {
      const shape = el("path", { d: world.land[c.id], class: "place " + c.type, "fill-rule": "evenodd" }, shapes);
      el("title", {}, shape).textContent = c.name;
      shape.addEventListener("click", () => select(c.id));
      return [c.id, shape];
    }));
    el("path", { d: world.inner, class: "inner" }, shapes);

    // ---- Routes. wide gray line = normal flow, bright line = flow now, dots = direction
    const routeLayer = el("g", {}, svg);
    const routes = network.routes.map(([from, to, flow]) => {
      const g = el("g", {}, routeLayer);
      return { from, to, flow, g, unused: el("path", { class: "unused" }, g), ghost: el("path", { class: "ghost", "stroke-width": Math.max(1.5, width(flow)) }, g),
        line: el("path", { class: "flow" }, g), dots: el("path", { class: "dots", "stroke-dasharray": "0.1 16" }, g) };
    });

    // ---- Nodes. circle = one country, rounded square = region. The ring shows demand met.
    const nodeLayer = el("g", {}, svg);
    const nodes = network.countries.map((c) => {
      const g = el("g", { class: "node " + c.type, tabindex: 0, role: "button" }, nodeLayer);
      const pick = el("path", { class: "pick" }, g), body = el("path", { class: "body" }, g), track = el("path", { class: "track" }, g);
      const ring = el("path", { class: "ring normal", pathLength: 100, "stroke-dasharray": 100 }, g);
      const value = el("text", { class: "value" }, g);
      const cross = el("path", { class: "cross" }, g);
      const name = el("text", { class: "name" }, g);
      name.textContent = c.short;
      g.addEventListener("click", () => select(c.id));
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(c.id); }
      });
      return { c, g, pick, body, track, ring, value, cross, name };
    });

    /** Outline of a node, drawn clockwise from the top so the ring fills like a clock. */
    function outline(type, r) {
      if (type === "country") return `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${r} ${r} 0 0 1 0 ${-r}Z`;
      const q = r * 0.92, k = q * 0.35, s = 2 * (q - k);
      return `M0 ${-q}h${s / 2}q${k} 0 ${k} ${k}v${s}q0 ${k} ${-k} ${k}h${-s}q${-k} 0 ${-k} ${-k}v${-s}q0 ${-k} ${k} ${-k}Z`;
    }

    /** Place everything for the chosen map area. Only positions change, never results. */
    function layout() {
      const [, left, top, span] = zone;
      scale = WIDTH / span;
      land.setAttribute("viewBox", `${left} ${top} ${span} ${span * HEIGHT / WIDTH}`);
      const r = Math.min(15, 8 * Math.sqrt(scale)), ringWidth = r > 12 ? 4.5 : 3.4;
      const where = new Map([...spot].map(([id, [x, y]]) => [id, [(x - left) * scale, (y - top) * scale]]));
      for (const n of nodes) {
        const [x, y] = where.get(n.c.id), side = n.c.side;
        n.g.setAttribute("transform", `translate(${x} ${y})`);
        for (const part of [n.body, n.track, n.ring]) part.setAttribute("d", outline(n.c.type, r));
        n.pick.setAttribute("d", outline(n.c.type, r + 4.5));
        n.track.setAttribute("stroke-width", ringWidth); n.ring.setAttribute("stroke-width", ringWidth);
        n.cross.setAttribute("d", r > 12 ? "M-3 -10l6 6M3 -10l-6 6" : "M-3 -3l6 6M3 -3l-6 6");
        n.value.style.display = r > 12 ? "" : "none";
        n.name.setAttribute("text-anchor", side === "left" ? "end" : side === "right" ? "start" : "middle");
        n.name.setAttribute("x", side === "left" ? -r - 6 : side === "right" ? r + 6 : 0);
        n.name.setAttribute("y", side === "top" ? -r - 7 : side === "bottom" ? r + 16 : 4.5);
      }
      for (const route of routes) {
        const [ax, ay] = where.get(route.from), [bx, by] = where.get(route.to);
        const dx = bx - ax, dy = by - ay, length = Math.hypot(dx, dy), ux = dx / length, uy = dy / length;
        const bend = Math.min(length * 0.14, 60), gap = Math.min(r + 4, length * 0.35);
        const d = `M${ax + ux * gap} ${ay + uy * gap}Q${(ax + bx) / 2 - uy * bend} ${(ay + by) / 2 + ux * bend} ${bx - ux * gap} ${by - uy * gap}`;
        for (const part of [route.unused, route.ghost, route.line, route.dots]) part.setAttribute("d", d);
      }
    }

    for (const a of AREAS) {
      const button = document.createElement("button");
      button.textContent = a[0];
      button.addEventListener("click", () => {
        zone = a;
        for (const b of $("views").children) b.setAttribute("aria-pressed", b === button);
        layout(); draw(shown, clockNow); if (focus) placeCard();
      });
      button.setAttribute("aria-pressed", a === zone);
      $("views").append(button);
    }

    // ---- Details card
    function select(id) {
      focus = id;
      for (const [key, shape] of places) shape.classList.toggle("focus", key === id);
      for (const n of nodes) n.g.classList.toggle("focus", n.c.id === id);
      $("card").hidden = !id;
      if (id) { fillCard(); placeCard(); }
      draw(shown, clockNow);
    }
    $("card-close").addEventListener("click", () => select(null));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && focus) select(null); });
    $("card-disrupt").addEventListener("click", () => onDisrupt(focus));

    function placeCard() {
      const x = (spot.get(focus)[0] - zone[1]) * scale;
      $("card").className = x < WIDTH / 2 ? "right" : "left";
    }

    function fillCard() {
      const c = at.get(focus), names = (codes) => codes.map((k) => geography.NAMES[k]).sort((a, b) => a.localeCompare(b, "en")).join(", ");
      $("card-name").textContent = c.name;
      $("card-type").textContent = c.type === "country" ? "Single country" : c.countries.length ? `Region containing ${c.countries.length} countries` : "Region of territories";
      const box = $("card-members");
      box.textContent = "";
      const part = (title, text) => {
        if (!text) return;
        const h = document.createElement("h3"), p = document.createElement("p");
        h.textContent = title; p.textContent = text; box.append(h, p);
      };
      if (c.type === "region") part("Countries", names(c.countries));
      part("Territories included", names(c.territories));
      const list = (mine, other) => network.routes.filter((r) => r[mine] === focus && r[2] > 0).map((r) => at.get(r[other]).name).join(", ");
      if (!real) {
        part("Buys from (synthetic)", list(1, 0));
        part("Sells to (synthetic)", list(0, 1));
      } else {
        const kbd = (x) => Math.round(x).toLocaleString("en-US"), q = c.quality;
        const top = (mine, other) => {
          const all = network.routes.filter((r) => r[mine] === focus).sort((a, b) => b[2] - a[2]), total = all.reduce((t, r) => t + r[2], 0);
          const shown = all.slice(0, 5).map((r) => `${at.get(r[other]).name} ${Math.max(1, Math.round(100 * r[2] / total))}%`);
          return all.length ? `${kbd(total)} in total. ${shown.join(", ")}${all.length > 5 ? `, and ${all.length - 5} more` : ""}` : "None recorded";
        };
        part("Thousand barrels a day", `Produces ${kbd(q.produced)}. Uses ${kbd(c.demand)} (worked out, not measured).`);
        part("Imports", top(1, 0));
        part("Exports", top(0, 1));
        part("How far to trust this", network.issues[focus] ? `Do not draw conclusions about this place. ${network.issues[focus]}` : GRADE[q.grade](q.vsJodi));
        if (q.stockDays !== null) part("Reported stocks (JODI)", `About ${q.stockDays} days of use. Not all of it is usable.`);
      }
      cardState();
    }

    function cardState() {
      if (!focus) return;
      const i = run.net.index.get(focus), f = run.frames[Math.floor(shown)];
      $("card-state").textContent = `${LABEL[f.status[i]]}. ${percent(metShare(f.consumed[i], run.net.demand[i]))} of demand met in ${stepName} ${f.step}.`;
      const already = i === run.target;
      $("card-disrupt").disabled = already;
      $("card-disrupt").textContent = already ? "Selected for disruption" : "Disrupt this place";
    }

    const rows = network.countries.map((c) => {
      const tr = document.createElement("tr");
      tr.innerHTML = "<td></td><td><i></i><span></span></td><td></td>";
      tr.cells[0].textContent = c.name + (real && network.issues[c.id] ? " (unreliable data)" : "");
      $("rows").appendChild(tr);
      return { mark: tr.querySelector("i"), state: tr.querySelector("span"), met: tr.cells[2] };
    });

    // Chart of unmet demand
    const chart = $("chart");
    const grid = el("g", {}, chart), band = el("path", { class: "active" }, chart);
    const area = el("path", { class: "area" }, chart), series = el("path", { class: "series" }, chart);
    const head = el("line", { class: "head", y1: CHART.top, y2: CHART.bottom }, chart);
    const dot = el("circle", { class: "dot", r: 4.5 }, chart);
    let run = null, top = 0.1, shown = 0;
    const px = (step) => CHART.left + (CHART.right - CHART.left) * step / (run.frames.length - 1);
    const py = (share) => CHART.bottom - (CHART.bottom - CHART.top) * share / top;

    const describe = (f) => `${StepName} ${f.step}: ${(f.shortageShare * 100).toFixed(1)}% of demand not met`;
    chart.addEventListener("pointermove", (e) => {
      const box = chart.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width * 900;
      const step = Math.round((x - CHART.left) / (CHART.right - CHART.left) * (run.frames.length - 1));
      $("tip").textContent = describe(run.frames[Math.max(0, Math.min(Math.floor(shown), step))]);
    });
    chart.addEventListener("pointerleave", () => { $("tip").textContent = describe(run.frames[Math.floor(shown)]); });

    /** Called once for each new run. */
    function load(newRun, measures) {
      run = newRun;
      const perStep = run.settings.stepDays, scaled = (million) => real ? amount(million * 1000 / perStep, perStep) : amount(million * 1000 / perStep);
      $("passed").textContent = scaled(measures.passedOn);
      $("passed-note").textContent = `Extra shortage at places that do worse because others switch. Switching spares other places ${scaled(measures.relieved)}` +
        (real ? `. Without ${unreliable}, whose ${network.year} data are unreliable: ${scaled(measures.passedOnChecked)}` : "");
      const worst = Math.max(...run.frames.map((f) => f.shortageShare));
      top = [0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 1].find((v) => v >= worst * 1.05) || 1;
      grid.textContent = "";
      for (const v of [0, top / 2, top]) {
        el("line", { class: "grid", x1: CHART.left, x2: CHART.right, y1: py(v), y2: py(v) }, grid);
        el("text", { x: CHART.left - 6, y: py(v) + 4, "text-anchor": "end" }, grid).textContent = +(v * 100).toFixed(1) + "%";
      }
      for (let s = 0; s < run.frames.length; s += 10)
        el("text", { x: px(s), y: 116, "text-anchor": "middle" }, grid).textContent = s;
      const active = run.frames.filter((f) => f.shock > 1e-9).map((f) => f.step);
      band.setAttribute("d", active.length ? `M${px(active[0])} ${CHART.top}H${px(active.at(-1))}V${CHART.bottom}H${px(active[0])}Z` : "");
      nodes.forEach((n, i) => n.g.classList.toggle("target", i === run.target));
    }

    /** Draw one moment. position can fall between steps; clock moves the dots. */
    function draw(position, clock) {
      const last = run.frames.length - 1;
      const i0 = Math.min(last, Math.floor(position)), i1 = Math.min(last, i0 + 1), t = position - i0;
      const f = run.frames[i0], g = run.frames[i1], demand = run.net.demand;
      shown = position;

      clockNow = clock;
      routes.forEach((r, k) => {
        const flow = blend(f.shipped[k], g.shipped[k], t), mine = focus !== null && (r.from === focus || r.to === focus);
        const extra = flow > r.flow + CHANGE, less = flow < r.flow - CHANGE, on = flow > 0.15 * scaleBy || (mine && flow > 0.15);
        const notable = extra || less || mine;
        if (!notable && (r.flow === 0 || r.flow < FAINT)) { r.g.style.display = "none"; return; }
        r.g.style.display = "";
        r.g.setAttribute("class", focus !== null && !mine ? "away" : "");
        r.unused.style.display = mine && r.flow === 0 && !on ? "" : "none";
        r.ghost.style.display = r.flow > 0 && less ? "" : "none";
        r.line.style.display = on ? "" : "none";
        r.dots.style.display = on && notable ? "" : "none";
        if (!on) return;
        r.line.setAttribute("stroke-width", Math.max(0.8, width(flow)));
        r.line.setAttribute("class", "flow" + (extra ? " extra" : less ? " less" : mine ? " near" : ""));
        r.dots.setAttribute("stroke-width", Math.min(3.4, 1.6 + flow * 0.04 / scaleBy));
        r.dots.setAttribute("stroke-dashoffset", -(clock * 30) % 16.1);
      });

      nodes.forEach((n, i) => {
        const met = metShare(blend(f.consumed[i], g.consumed[i], t), demand[i]), state = f.status[i];
        n.ring.setAttribute("class", "ring " + state);
        n.ring.setAttribute("stroke-dashoffset", 100 * (1 - met));
        n.value.textContent = Math.round(met * 100);
        n.value.setAttribute("y", state === "disrupted" ? 8 : 4);
        n.g.classList.toggle("down", state === "disrupted");
        n.cross.style.display = state === "disrupted" ? "" : "none";
        n.g.setAttribute("aria-label", `${network.countries[i].name}: ${LABEL[state]}, ${percent(metShare(f.consumed[i], demand[i]))} of demand met. Select for details.`);
        rows[i].mark.className = state;
        rows[i].state.textContent = LABEL[state];
        rows[i].met.textContent = demand[i] > 1 || !real ? percent(metShare(f.consumed[i], demand[i])) : "no use";
      });

      const points = run.frames.slice(0, i0 + 1).map((q) => `${px(q.step)} ${py(q.shortageShare)}`);
      const y = py(blend(f.shortageShare, g.shortageShare, t)), x = px(position);
      points.push(`${x} ${y}`);
      series.setAttribute("d", "M" + points.join("L"));
      area.setAttribute("d", `M${points.join("L")}L${x} ${CHART.bottom}L${CHART.left} ${CHART.bottom}Z`);
      head.setAttribute("x1", x); head.setAttribute("x2", x);
      dot.setAttribute("cx", x); dot.setAttribute("cy", y);
    }

    /** Text that changes once per step. */
    function report(step) {
      const f = run.frames[step], name = network.countries[run.target].name;
      const normalSoFar = run.totalDemand * (step + 1);
      $("lost").textContent = amount(f.lostSoFar, run.settings.stepDays);
      $("lost-note").textContent = `${(100 * f.lostSoFar / normalSoFar).toFixed(1)}% of all demand up to this ${stepName}`;
      const indirect = f.status.filter((s) => s === "indirect").length;
      $("affected").textContent = `${f.affectedNow} of ${network.countries.length - 1}`;
      $("affected-note").textContent = `${indirect} ${real ? "buy little or nothing" : "do not buy"} from ${name}. ${f.affectedEver} affected at some point.${real ? ` ${unreliable} are counted if short, but their data are unreliable.` : ""}`;
      $("recovery").textContent = f.recovery === null ? "No shortage yet" : percent(f.recovery);
      $("recovery-bar").style.width = percent(f.recovery || 0);
      $("recovery-note").textContent = "How far the shortage has come down from its worst point";
      $("tip").textContent = describe(f);
      cardState();
      $("story").textContent = story(f, name, indirect, step);
    }

    function story(f, name, indirect, step) {
      const places = (n) => n + (n === 1 ? " other place is" : " other places are");
      if (run.settings.severity === 0) return `${StepName} ${step}. Severity is 0%, so trade stays normal.`;
      if (step < run.settings.startStep) return `${StepName} ${step}. Normal trade. The disruption in ${name} begins in ${stepName} ${run.settings.startStep}.`;
      const working = f.shock > 1e-9 ? `${name} is working at ${percent(1 - f.shock)}.` : `${name} is fully repaired.`;
      if (f.affectedNow === 0) {
        if (f.shortage[run.target] > 0.02 * run.net.demand[run.target]) return `${StepName} ${step}. ${working} Only ${name} itself is short so far.`;
        return `${StepName} ${step}. ${working} No country is short.`;
      }
      const spread = indirect ? ` ${indirect} of them ${indirect === 1 ? "does" : "do"} not normally buy from ${name}.` : f.affectedNow === 1 ? " It buys from there directly." : " All of them buy from there directly.";
      return `${StepName} ${step}. ${working} ${places(f.affectedNow)} short of supply.${spread}`;
    }

    layout();
    return { load, draw, report };
  }

  root.createCascadeView = createView;
})(window);
