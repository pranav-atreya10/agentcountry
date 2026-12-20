/*
 * REAL CRUDE-OIL NETWORK. Turns oil-data.js into the same shape as the synthetic network in data.js.
 * Unit: thousand barrels a day. One step is one month.
 *
 * From data:   trade (CEPII BACI), production (U.S. EIA).
 * Worked out:  crude use = production + imports - exports.
 * ASSUMED:     everything in SETTINGS, and how far a route can grow (ROUTE_GROWTH).
 *              Trade is a yearly average, so every month of a year looks the same.
 */
(function (root) {
  const isNode = typeof module !== "undefined";
  const geography = isNode ? require("./geography.js") : root.GEOGRAPHY;
  const data = isNode ? require("./oil-data.js") : root.OIL_DATA;
  const versions = isNode ? require("./oil-data-v4.js") : root.OIL_DATA_V4;
  const issues = isNode ? require("./data-issues.js") : root.DATA_ISSUES;
  const ROUTE_GROWTH = 3;      // a route can carry up to 3 times its normal flow. No source: test other values
  const SETTINGS = {
    target: "SAU", severity: 0.5, switching: 0.4, spare: 0.03, homePriority: 0.5, stockDays: 0, exportHit: 0,
    startStep: 2, duration: 6, repair: 4, returnRate: 0.3, steps: 30, affectedAt: 0.02,
  };

  /*
   * QUANTITY VERSIONS. "baseline" is version 3's file. The others come from src/build_oil_versions.py.
   *   reported   quantities exactly as in BACI. Missing ones stay missing, and impossible ones stay in.
   *   corrected  the price rule replaces low, high and missing quantities (same numbers as baseline, labels fixed).
   *   low_only   replaces only quantities whose price is too low.
   *   low_and_missing  replaces low and missing ones, and keeps the reported quantity where the price is too high.
   * None of them is known to be right. "impossible" lists countries that export far more than they could have.
   */
  const DATA_VERSIONS = ["baseline", "reported", "corrected", "low_only", "low_and_missing"];

  /*
   * WHERE SPARE CAPACITY IS. Alternative ASSUMPTIONS, not historical facts. Each entry gives every place a weight.
   * The world total is the same in all of them: share x world production that year.
   * Producers outside the Middle East share a small RESIDUAL (10%) in both concentrated scenarios, by output. So those two
   * scenarios differ only in how much of the other 90% Saudi Arabia holds. The 70% and the 10% are round numbers with no source.
   */
  const RESIDUAL = 0.1, SAUDI_SHARE = 0.7;
  const SPARE_PLACEMENTS = ["even", "saudi", "middle_east"];

  /** Spare output for each place, in thousand barrels a day. */
  function placeSpare(network, where, share, residual = RESIDUAL) {
    if (!SPARE_PLACEMENTS.includes(where)) throw new Error("Unknown spare placement " + where);
    if (!(share >= 0 && share <= 1)) throw new Error("spareShare must be between 0 and 1");
    if (!(residual >= 0 && residual <= 1 - SAUDI_SHARE)) throw new Error("spareResidual must be between 0 and 0.3");
    const made = network.countries.map((c) => c.quality.produced), world = made.reduce((a, b) => a + b, 0);
    const at = (id) => made[network.countries.findIndex((c) => c.id === id)], region = at("SAU") + at("MEAST");
    const part = (id, output) => {
      if (where === "even") return output / world;
      if (id !== "SAU" && id !== "MEAST") return (residual * output) / (world - region);
      if (where === "middle_east") return ((1 - residual) * output) / region;
      return id === "SAU" ? SAUDI_SHARE : 1 - SAUDI_SHARE - residual;
    };
    return Object.fromEntries(network.countries.map((c, i) => [c.id, share * world * part(c.id, made[i])]));
  }

  /**
   * Places left out of conclusions about single places in this year: Turkey and Taiwan always, and any place graded "poor" that
   * year in ANY quantity version. The same list is used for every version, so results from different versions compare the same places.
   */
  function unreliableIn(year) {
    const out = Object.assign({}, issues);
    for (const { id } of geography.nodes) if (!out[id] && Object.values(versions).some((v) => v[year].nodes[id].grade === "poor"))
      out[id] = `Graded poor in ${year} in at least one version of the quantities: its crude use is more than 30% away from JODI, or its trade and production do not add up.`;
    return out;
  }

  function buildOilNetwork(year, options) {
    for (const key of Object.keys(options || {})) if (key !== "routeGrowth" && key !== "data") throw new Error("Unknown network option " + key);
    const version = (options && options.data) || "baseline";
    if (!DATA_VERSIONS.includes(version)) throw new Error("Unknown data version " + version);
    const growth = options && options.routeGrowth !== undefined ? options.routeGrowth : ROUTE_GROWTH, source = (version === "baseline" ? data : versions[version])[year];
    if (!source) throw new Error("No oil data for " + year);
    if (!(growth >= 1)) throw new Error("routeGrowth must be 1 or more");
    const unreliable = unreliableIn(year);
    const net = new Map(geography.nodes.map((n) => [n.id, 0]));        // imports minus exports
    for (const [from, to, flow] of source.routes) { net.set(from, net.get(from) - flow); net.set(to, net.get(to) + flow); }
    const countries = geography.nodes.slice().sort((a, b) => (a.name < b.name ? -1 : 1)).map((n) => {
      const d = source.nodes[n.id];
      return Object.assign({ demand: Math.max(0, d.produced + net.get(n.id)), quality: d }, n);
    });
    return {
      label: "Crude oil " + year, real: true, year, data: version, excluded: Object.keys(unreliable), issues: unreliable, impossible: source.impossible || [], unit: "thousand barrels a day", scale: 40,
      directShare: 0.01,       // "buys from it directly" = at least 1% of what the buyer uses
      settings: SETTINGS, countries, routes: source.routes.map(([from, to, flow]) => [from, to, flow, flow * growth]),
    };
  }

  const api = { buildOilNetwork, placeSpare, unreliableIn, RESIDUAL, SPARE_PLACEMENTS, DATA_VERSIONS, SETTINGS, ROUTE_GROWTH, YEARS: Object.keys(data).map(Number) };
  root.OilNetwork = api;
  if (isNode) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
