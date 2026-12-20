/*
 * CASCADE MODEL. Pure calculation: no drawing, no page access, no random numbers.
 * The same network and settings always give exactly the same result.
 *
 * This is a prototype. Its rules are assumptions, not findings, and it has not
 * been tested against real trade.
 *
 * ONE STEP, in order:
 *   1. Output.    Each country can produce up to its normal production plus a
 *                 little spare. A disruption cuts production, and with exportHit also the most it can export.
 *   2. Supply.    Supply on hand = possible production + goods that arrived since
 *                 the last step. (Goods take one step to arrive, which is why
 *                 shortages spread in waves.)
 *   3. Sharing.   If supply cannot cover home needs plus export orders, the country
 *                 rations. "Home priority" decides who is cut first.
 *                 Stocks, if any, then fill a gap at home. They are never exported.
 *   4. Shipping.  Each buyer gets the same fraction of its order from that seller.
 *   5. Switching. Buyers move part of every UNFILLED order to their other suppliers,
 *                 up to each route's capacity. They cannot see that everyone else is
 *                 doing the same, so a healthy supplier can be swamped. Its usual
 *                 customers then go short too: that is the secondary shortage.
 *   6. Returning. When a usual supplier has room again, buyers drift back to it.
 *
 * VERSION 4 adds three optional settings. Left at their defaults, results equal version 3 exactly.
 *   sellerRule   "cutoff" (version 3): a seller that misses any part of an order counts as full.
 *                "gradual": room on a route = (capacity - order) x (share delivered) ^ sellerStrength.
 *                "choice": buyers move the same amount whatever sellerStrength is. Strength only decides WHICH sellers get it.
 *                See fillByChoice. This is the version 4 rule. "gradual" was an earlier draft, kept for comparison.
 *                A seller with no orders at all is judged by the part of its normal exports it could still deliver.
 *   spareAt      spare output for each place, in the network's unit. Raises output AND export limits by that amount.
 *   targetSpare  1 = the disrupted place can use its own spare output. 0 = not while it is disrupted.
 */
(function (root) {
  const DEFAULTS = {
    target: "DEU",        // node to disrupt (a country or a region)
    severity: 0.8,        // 0..1, share of production and export ability lost
    switching: 0.4,       // 0..1, share of each unfilled order moved per step
    spare: 0.05,          // extra production and export ability above normal
    homePriority: 0.5,    // 0 = home and export cut equally, 1 = home needs first
    startStep: 2,         // disruption begins here, so normal trade is visible first
    duration: 12,         // steps at full severity
    repair: 8,            // steps to return to normal in a straight line
    returnRate: 0.3,      // share of the gap back to usual suppliers closed per step
    steps: 50,            // length of the run
    exportHit: 1,         // 1 = the disruption also damages export ability (ports). 0 = only production falls
    stockDays: 0,         // usable stocks at the start, in days of normal use
    shockPath: null,      // optional: the share lost at every step, used instead of the five shock settings
    stepDays: 30.4,       // length of one step, only used to turn stock days into amounts
    sellerRule: "cutoff", // "cutoff", "gradual" or "choice". See the top of this file
    sellerStrength: 10,   // used by "gradual" and "choice". Higher = buyers avoid an unreliable seller more strongly
    spareAt: null,        // optional: { SAU: 1000, ... }, added to "spare"
    targetSpare: 1,       // 1 or 0
    affectedAt: 0.02,     // "affected" = short by at least this share of demand
  };
  const EPS = 1e-9;

  /** Turn the data file into arrays, and work out normal production. */
  function prepare(network) {
    const ids = network.countries.map((c) => c.id);
    const index = new Map(ids.map((id, i) => [id, i]));
    if (index.size !== ids.length) throw new Error("Two countries share an id");
    const seen = new Set();
    const routes = network.routes.map(([from, to, flow, capacity]) => {
      const key = from + ">" + to;
      if (!index.has(from) || !index.has(to) || from === to) throw new Error("Bad route " + key);
      if (seen.has(key)) throw new Error("Route listed twice: " + key);
      if (!(flow >= 0 && capacity >= flow)) throw new Error("Flow is above capacity on " + key);
      seen.add(key);
      return { from: index.get(from), to: index.get(to), flow, capacity };
    });
    const demand = network.countries.map((c) => c.demand);
    const exportsOf = ids.map((_, i) => sum(routes.filter((r) => r.from === i).map((r) => r.flow)));
    const importsOf = ids.map((_, i) => sum(routes.filter((r) => r.to === i).map((r) => r.flow)));
    const production = ids.map((id, i) => {
      const p = demand[i] + exportsOf[i] - importsOf[i];
      if (p < -EPS) throw new Error(id + " imports more than it uses and sells");
      return Math.max(0, p);
    });
    return { ids, index, routes, demand, exportsOf, importsOf, production, directShare: network.directShare || 0 };
  }

  /** How much of the disruption is active at this step (0 to severity). */
  function shockAt(step, s) {
    if (s.shockPath) return s.shockPath[step] || 0;
    const t = step - s.startStep;
    if (t < 0) return 0;
    if (t < s.duration) return s.severity;
    const repaired = s.repair > 0 ? (t - s.duration + 1) / (s.repair + 1) : 1;
    return s.severity * Math.max(0, 1 - repaired);
  }

  /** Run the whole simulation. Returns one frame per step. */
  function simulate(network, userSettings) {
    for (const key of Object.keys(userSettings || {})) if (!(key in DEFAULTS)) throw new Error("Unknown setting " + key);
    const s = Object.assign({}, DEFAULTS, userSettings);
    const net = prepare(network);
    const { routes, demand } = net;
    const n = net.ids.length;
    const target = net.index.get(s.target);
    if (target === undefined) throw new Error("Unknown country " + s.target);
    for (const key of ["severity", "switching", "homePriority", "returnRate", "exportHit"])
      if (!(s[key] >= 0 && s[key] <= 1)) throw new Error(key + " must be between 0 and 1");
    for (const key of ["spare", "stockDays", "startStep", "duration", "repair", "affectedAt"])
      if (!(s[key] >= 0 && s[key] < Infinity)) throw new Error(key + " must be 0 or more");
    if (!(Number.isInteger(s.steps) && s.steps > 0)) throw new Error("steps must be a whole number above 0");
    if (s.shockPath && !s.shockPath.every((x) => x >= 0 && x <= 1)) throw new Error("shockPath values must be between 0 and 1");
    if (!["cutoff", "gradual", "choice"].includes(s.sellerRule)) throw new Error("sellerRule must be cutoff, gradual or choice");
    if (!(s.sellerStrength > 0 && s.sellerStrength < Infinity)) throw new Error("sellerStrength must be above 0");
    if (s.targetSpare !== 0 && s.targetSpare !== 1) throw new Error("targetSpare must be 0 or 1");
    for (const [id, x] of Object.entries(s.spareAt || {})) if (!net.index.has(id) || !(x >= 0 && x < Infinity)) throw new Error("Bad spareAt for " + id);
    const extra = net.ids.map((id) => (s.spareAt && s.spareAt[id]) || 0);
    if (!(s.stepDays > 0)) throw new Error("stepDays must be above 0");

    const directBuyers = new Set(routes.filter((r) => r.from === target && r.flow > net.directShare * demand[r.to]).map((r) => r.to));
    const totalDemand = sum(demand);
    let orders = routes.map((r) => r.flow);
    let arrivals = net.importsOf.slice();     // goods on the way in before step 0
    const fullStock = demand.map((d) => d * s.stockDays / s.stepDays);
    let stock = fullStock.slice();
    const everAffected = new Set();
    const moved = { wanted: 0, away: 0 };    // orders buyers tried to move, and the part that reached a different seller
    const frames = [];
    let lostSoFar = 0, worst = 0;

    for (let step = 0; step < s.steps; step++) {
      const shock = shockAt(step, s);
      const shipped = routes.map(() => 0);
      const home = new Array(n).fill(0);
      const produced = new Array(n).fill(0);
      const unused = new Array(n).fill(0);
      const exportRoom = new Array(n).fill(0);
      const offered = new Array(n).fill(0);  // share of its orders each seller delivered
      const drawn = new Array(n).fill(0), stored = new Array(n).fill(0);

      for (let i = 0; i < n; i++) {
        const working = i === target ? 1 - shock : 1;
        // 1. Output
        const usable = i === target && shock > EPS ? s.targetSpare : 1;
        const canProduce = (net.production[i] * (1 + s.spare * usable) + extra[i] * usable) * working;
        const canExport = (net.exportsOf[i] * (1 + s.spare * usable) + extra[i] * usable) * (1 - s.exportHit * (1 - working));
        // 2. Supply on hand
        const supply = canProduce + arrivals[i];
        // 3. Sharing
        let wanted = 0;
        routes.forEach((r, k) => { if (r.from === i) wanted += orders[k]; });
        const exportClaim = Math.min(wanted, canExport);
        const claims = demand[i] + exportClaim;
        const share = claims > EPS ? Math.min(1, supply / claims) : 1;
        const equalShare = demand[i] * share;
        const homeFirst = Math.min(demand[i], supply);
        home[i] = equalShare + s.homePriority * (homeFirst - equalShare);
        const exported = Math.min(exportClaim, supply - home[i]);
        // 4. Shipping
        const filled = wanted > EPS ? exported / wanted : 1;
        routes.forEach((r, k) => { if (r.from === i) shipped[k] = orders[k] * filled; });
        // Imports are used before anything is produced, so spare output is never wasted.
        const used = home[i] + exported;
        produced[i] = Math.max(0, used - arrivals[i]);
        const left = Math.max(0, arrivals[i] - used);
        // Stocks: fill the gap at home. Only goods that arrive and are not needed refill them.
        drawn[i] = Math.min(stock[i], Math.max(0, demand[i] - home[i]));
        home[i] += drawn[i];
        stored[i] = Math.min(left, fullStock[i] - stock[i]);
        unused[i] = left - stored[i];
        exportRoom[i] = Math.max(0, Math.min(canExport - exported, supply - used));
        offered[i] = wanted > EPS ? filled : net.exportsOf[i] > EPS ? Math.min(1, exportRoom[i] / net.exportsOf[i]) : exportRoom[i] > EPS ? 1 : 0;
      }

      // Results of this step
      const shortage = demand.map((d, i) => Math.max(0, d - home[i]));
      const status = shortage.map((x, i) => {
        if (i === target && shock > EPS) return "disrupted";
        if (demand[i] <= EPS || x < s.affectedAt * demand[i]) return "normal";
        return i === target || directBuyers.has(i) ? "direct" : "indirect";
      });
      status.forEach((v, i) => { if (i !== target && v !== "normal") everAffected.add(i); });
      const short = sum(shortage);
      lostSoFar += short;
      worst = Math.max(worst, short);
      stock = stock.map((x, i) => x - drawn[i] + stored[i]);
      frames.push({
        step, shock, orders: orders.slice(), shipped, arrivals: arrivals.slice(), produced, unused,
        drawn, stored, stock,
        consumed: home, shortage, status, totalShortage: short, shortageShare: short / totalDemand,
        lostSoFar, worstSoFar: worst,
        affectedNow: status.filter((v, i) => i !== target && v !== "normal").length,
        affectedEver: everAffected.size,
        // Recovery: how much of the worst shortage so far has gone away. null = no shortage yet.
        recovery: worst > s.affectedAt * 0.1 * totalDemand ? 1 - short / worst : null,
      });

      // 5 and 6. Orders for the next step
      orders = nextOrders(routes, orders, shipped, exportRoom, s, n, offered, moved);
      arrivals = new Array(n).fill(0);
      routes.forEach((r, k) => { arrivals[r.to] += shipped[k]; });
    }

    return { settings: s, net, target, directBuyers, totalDemand, frames, moved };
  }

  /**
   * The "choice" rule. Share an amount among sellers in proportion to room x reliability ^ strength, never above a seller's room.
   * When a seller is full, the rest goes to the next best ones. So the total placed is min(amount, all room), whatever the strength.
   * Sellers that deliver nothing are never chosen.
   */
  function fillByChoice(amount, room, reliability, strength) {
    const given = room.map(() => 0);
    let open = room.map((_, a) => a).filter((a) => room[a] > EPS && reliability[a] > EPS);
    let left = Math.min(amount, sum(open.map((a) => room[a])));
    while (open.length && left > 0) {
      const best = Math.max(...open.map((a) => Math.log(reliability[a])));      // dividing by the best keeps tiny powers from becoming 0
      const weight = open.map((a) => room[a] * Math.exp(strength * (Math.log(reliability[a]) - best))), each = left / sum(weight);
      const full = open.filter((a, j) => weight[j] * each >= room[a]);
      if (!full.length) { open.forEach((a, j) => { given[a] = weight[j] * each; }); break; }
      for (const a of full) { given[a] = room[a]; left -= room[a]; }
      open = open.filter((a) => !full.includes(a));
    }
    return given;
  }

  /** Each buyer keeps its total orders constant. Only the choice of seller changes. */
  function nextOrders(routes, orders, shipped, exportRoom, s, n, offered, moved) {
    const next = orders.slice();
    for (let buyer = 0; buyer < n; buyer++) {
      const mine = [];
      routes.forEach((r, k) => { if (r.to === buyer) mine.push(k); });

      // 5. Switching: move part of each unfilled order to sellers with room. How room is judged depends on sellerRule.
      const unfilled = mine.map((k) => orders[k] - shipped[k]);
      if (s.sellerRule === "choice") {
        const wantMove = unfilled.map((u) => u * s.switching), wanted = sum(wantMove);
        moved.wanted += wanted;
        if (wanted <= EPS) continue;
        const given = fillByChoice(wanted, mine.map((k) => routes[k].capacity - orders[k]), mine.map((k) => offered[routes[k].from]), s.sellerStrength), out = sum(given) / wanted;
        mine.forEach((k, a) => { const change = given[a] - wantMove[a] * out; next[k] += change; moved.away += Math.max(0, change); });
        continue;
      }
      const room = s.sellerRule === "gradual"
        ? mine.map((k) => (routes[k].capacity - orders[k]) * Math.pow(offered[routes[k].from], s.sellerStrength))
        : mine.map((k, a) => (unfilled[a] > 1e-6 * (orders[k] + 1) ? 0 : routes[k].capacity - orders[k]));
      const wantMove = unfilled.map((u) => u * s.switching);
      const totalMove = Math.min(sum(wantMove), sum(room));
      moved.wanted += sum(wantMove);
      if (totalMove > EPS) {
        const out = totalMove / sum(wantMove), into = totalMove / sum(room);
        mine.forEach((k, a) => { const change = room[a] * into - wantMove[a] * out; next[k] += change; moved.away += Math.max(0, change); });
      }
    }

    // 6. Returning: go back towards usual orders, but only into room the seller really has.
    const wish = routes.map((r, k) => Math.max(0, r.flow - next[k]) * s.returnRate);
    const perSeller = new Array(n).fill(0);
    routes.forEach((r, k) => { perSeller[r.from] += wish[k]; });
    const granted = routes.map((r, k) => wish[k] * Math.min(1, perSeller[r.from] > EPS ? exportRoom[r.from] / perSeller[r.from] : 0));
    for (let buyer = 0; buyer < n; buyer++) {
      let back = 0, extra = 0;
      routes.forEach((r, k) => {
        if (r.to !== buyer) return;
        back += granted[k];
        extra += Math.max(0, next[k] - r.flow);
      });
      const moved = Math.min(back, extra);
      if (moved <= EPS) continue;
      routes.forEach((r, k) => {
        if (r.to !== buyer) return;
        next[k] += granted[k] * (moved / back) - Math.max(0, next[k] - r.flow) * (moved / extra);
      });
    }
    return next;
  }

  function sum(values) {
    let total = 0;
    for (const v of values) total += v;
    return total;
  }

  const api = { DEFAULTS, prepare, shockAt, simulate, fillByChoice };
  root.CascadeModel = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
