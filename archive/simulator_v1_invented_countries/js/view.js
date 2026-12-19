/*
 * DRAWING ONLY. Takes results from model.js and shows them.
 * It never changes a number. Values between two steps are blended just to look smooth.
 */
(function (root) {
  const NS = "http://www.w3.org/2000/svg";
  const LABEL = { normal: "Normal", disrupted: "Disrupted", direct: "Short (direct)", indirect: "Short (indirect)" };
  const CHART = { left: 34, right: 890, top: 8, bottom: 100 };
  const percent = (x) => Math.round(x * 100) + "%";
  const blend = (a, b, t) => a + (b - a) * t;
  const $ = (id) => document.getElementById(id);

  function el(name, attributes, parent) {
    const node = document.createElementNS(NS, name);
    for (const key in attributes) node.setAttribute(key, attributes[key]);
    if (parent) parent.appendChild(node);
    return node;
  }

  function createView(network, onPick) {
    const svg = $("network");
    const at = new Map(network.countries.map((c) => [c.id, c]));
    const radius = (c) => 15 + Math.sqrt(c.demand) * 1.7;
    const width = (flow) => flow * 0.42;

    // Routes: wide dark line = normal flow, bright line = flow now, dots = direction
    const routeLayer = el("g", {}, svg);
    const routes = network.routes.map(([from, to, flow]) => {
      const a = at.get(from), b = at.get(to);
      const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
      const ux = dx / length, uy = dy / length, bend = length * 0.1;
      const ra = radius(a) + 5, rb = radius(b) + 7;
      const d = `M${a.x + ux * ra} ${a.y + uy * ra}Q${(a.x + b.x) / 2 - uy * bend} ${(a.y + b.y) / 2 + ux * bend} ${b.x - ux * rb} ${b.y - uy * rb}`;
      el("path", flow > 0 ? { d, class: "ghost", "stroke-width": Math.max(2, width(flow)) } : { d, class: "unused" }, routeLayer);
      return { flow, line: el("path", { d, class: "flow" }, routeLayer), dots: el("path", { d, class: "dots", "stroke-dasharray": "0.1 22" }, routeLayer) };
    });

    const nodeLayer = el("g", {}, svg);
    const nodes = network.countries.map((c) => {
      const r = radius(c), around = 2 * Math.PI * r;
      const g = el("g", { class: "node", transform: `translate(${c.x} ${c.y})`, tabindex: 0, role: "button" }, nodeLayer);
      el("circle", { r: r + 8, class: "pick" }, g);
      el("circle", { r, class: "body" }, g);
      el("circle", { r, class: "track", "stroke-width": 6 }, g);
      const ring = el("circle", { r, class: "ring normal", transform: "rotate(-90)", "stroke-dasharray": around }, g);
      const value = el("text", { y: 5 }, g);
      const cross = el("path", { d: "M-5 -18l6 6M1 -18l-6 6", class: "cross", transform: "translate(2 2)" }, g);
      el("text", { y: r + 22, class: "name" }, g).textContent = c.name;
      g.addEventListener("click", () => onPick(c.id));
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(c.id); }
      });
      return { g, ring, value, cross, around };
    });

    const rows = network.countries.map((c) => {
      const tr = document.createElement("tr");
      tr.innerHTML = "<td></td><td><i></i><span></span></td><td></td>";
      tr.cells[0].textContent = c.name;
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

    const describe = (f) => `Step ${f.step}: ${(f.shortageShare * 100).toFixed(1)}% of demand not met`;
    chart.addEventListener("pointermove", (e) => {
      const box = chart.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width * 900;
      const step = Math.round((x - CHART.left) / (CHART.right - CHART.left) * (run.frames.length - 1));
      $("tip").textContent = describe(run.frames[Math.max(0, Math.min(Math.floor(shown), step))]);
    });
    chart.addEventListener("pointerleave", () => { $("tip").textContent = describe(run.frames[Math.floor(shown)]); });

    /** Called once for each new run. */
    function load(newRun) {
      run = newRun;
      const worst = Math.max(...run.frames.map((f) => f.shortageShare));
      top = [0.05, 0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 1].find((v) => v >= worst * 1.05) || 1;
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

      routes.forEach((r, k) => {
        const flow = blend(f.shipped[k], g.shipped[k], t), visible = flow > 0.15;
        r.line.style.display = r.dots.style.display = visible ? "" : "none";
        if (!visible) return;
        r.line.setAttribute("stroke-width", Math.max(1, width(flow)));
        r.line.classList.toggle("extra", flow > r.flow * 1.02 + 0.1);
        r.dots.setAttribute("stroke-width", Math.min(5, 1.8 + flow * 0.09));
        r.dots.setAttribute("stroke-dashoffset", -(clock * 40) % 22.1);
      });

      nodes.forEach((n, i) => {
        const met = blend(f.consumed[i], g.consumed[i], t) / demand[i], state = f.status[i];
        n.ring.setAttribute("class", "ring " + state);
        n.ring.setAttribute("stroke-dashoffset", n.around * (1 - met));
        n.value.textContent = percent(met);
        n.value.setAttribute("y", state === "disrupted" ? 11 : 5);
        n.g.classList.toggle("down", state === "disrupted");
        n.cross.style.display = state === "disrupted" ? "" : "none";
        n.g.setAttribute("aria-label", `${network.countries[i].name}: ${LABEL[state]}, ${percent(f.consumed[i] / demand[i])} of demand met. Select to disrupt.`);
        rows[i].mark.className = state;
        rows[i].state.textContent = LABEL[state];
        rows[i].met.textContent = percent(f.consumed[i] / demand[i]);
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
      $("lost").textContent = Math.round(f.lostSoFar).toLocaleString("en-US") + " units";
      $("lost-note").textContent = `${(100 * f.lostSoFar / normalSoFar).toFixed(1)}% of all demand up to this step`;
      const indirect = f.status.filter((s) => s === "indirect").length;
      $("affected").textContent = `${f.affectedNow} of ${network.countries.length - 1}`;
      $("affected-note").textContent = `${indirect} never bought from ${name}. ${f.affectedEver} affected at some point.`;
      $("recovery").textContent = f.recovery === null ? "No shortage yet" : percent(f.recovery);
      $("recovery-bar").style.width = percent(f.recovery || 0);
      $("recovery-note").textContent = "How far the shortage has come down from its worst point";
      $("tip").textContent = describe(f);
      $("story").textContent = story(f, name, indirect, step);
    }

    function story(f, name, indirect, step) {
      const countries = (n) => n + (n === 1 ? " country is" : " countries are");
      if (run.settings.severity === 0) return `Step ${step}. Severity is 0%, so trade stays normal.`;
      if (step < run.settings.startStep) return `Step ${step}. Normal trade. The disruption in ${name} begins at step ${run.settings.startStep}.`;
      const working = f.shock > 1e-9 ? `${name} is working at ${percent(1 - f.shock)}.` : `${name} is fully repaired.`;
      if (f.affectedNow === 0) {
        if (f.shortage[run.target] > 0.02 * run.net.demand[run.target]) return `Step ${step}. ${working} Only ${name} itself is short so far.`;
        return `Step ${step}. ${working} No country is short.`;
      }
      const spread = indirect ? ` ${indirect} of them never bought from ${name}.` : " All of them buy from it directly.";
      return `Step ${step}. ${working} ${countries(f.affectedNow)} short of supply.${spread}`;
    }

    return { load, draw, report };
  }

  root.createCascadeView = createView;
})(window);
