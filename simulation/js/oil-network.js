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
  const ROUTE_GROWTH = 3;      // a route can carry up to 3 times its normal flow. No source: test other values
  const SETTINGS = {
    target: "SAU", severity: 0.5, switching: 0.4, spare: 0.03, homePriority: 0.5, stockDays: 0, exportHit: 0,
    startStep: 2, duration: 6, repair: 4, returnRate: 0.3, steps: 30, affectedAt: 0.02,
  };

  function buildOilNetwork(year, options) {
    const growth = (options && options.routeGrowth) || ROUTE_GROWTH, source = data[year];
    if (!source) throw new Error("No oil data for " + year);
    if (!(growth >= 1)) throw new Error("routeGrowth must be 1 or more");
    const net = new Map(geography.nodes.map((n) => [n.id, 0]));        // imports minus exports
    for (const [from, to, flow] of source.routes) { net.set(from, net.get(from) - flow); net.set(to, net.get(to) + flow); }
    const countries = geography.nodes.slice().sort((a, b) => (a.name < b.name ? -1 : 1)).map((n) => {
      const d = source.nodes[n.id];
      return Object.assign({ demand: Math.max(0, d.produced + net.get(n.id)), quality: d }, n);
    });
    return {
      label: "Crude oil " + year, real: true, year, unit: "thousand barrels a day", scale: 40,
      directShare: 0.01,       // "buys from it directly" = at least 1% of what the buyer uses
      settings: SETTINGS, countries, routes: source.routes.map(([from, to, flow]) => [from, to, flow, flow * growth]),
    };
  }

  const api = { buildOilNetwork, SETTINGS, ROUTE_GROWTH, YEARS: Object.keys(data).map(Number) };
  root.OilNetwork = api;
  if (isNode) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
