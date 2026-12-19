/*
 * SYNTHETIC TRADE. The places are real. Every number and every route is NOT.
 * Nothing here was measured, estimated or adjusted to look like real trade.
 *
 * To avoid suggesting anything about real economies, every node gets identical
 * numbers, and routes come from a fixed rule that knows only positions and names:
 *
 *   Each node needs 100 units per step and imports 90 of them:
 *     45 from its nearest neighbor on the map
 *     27 from its second nearest
 *     18 from one distant seller: the node half the alphabetical list further on
 *   It also has two unused backup routes, to its third and fourth nearest neighbors.
 *
 * So the United States and the Baltic States are the same size here, on purpose.
 * The 90% import share is deliberately extreme. With low import shares or a lot of
 * spare capacity the shock is absorbed and there is no cascade to look at.
 *
 * route: [seller, buyer, normal flow, capacity]. Flow 0 = exists but unused.
 * Normal production is worked out by the model: demand + exports - imports.
 */
(function (root) {
  const geography = typeof module !== "undefined" ? require("./geography.js") : root.GEOGRAPHY;
  const RULE = { demand: 100, flows: [45, 27], distantFlow: 18, capacityFactor: 1.5, backups: 2, backupCapacity: 30 };

  /** Great-circle distance as an angle. Only used to rank neighbors. */
  function distance(a, b) {
    const rad = Math.PI / 180, [lon1, lat1] = a.at, [lon2, lat2] = b.at;
    const c = Math.sin(lat1 * rad) * Math.sin(lat2 * rad) +
      Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.cos((lon1 - lon2) * rad);
    return Math.acos(Math.max(-1, Math.min(1, c)));
  }

  function buildNetwork(nodes, rule) {
    const sorted = nodes.slice().sort((a, b) => (a.name < b.name ? -1 : 1));
    const jump = Math.floor(sorted.length / 2);
    const routes = [];
    sorted.forEach((buyer, i) => {
      const distant = sorted[(i + jump) % sorted.length];
      const near = sorted.filter((n) => n !== buyer && n !== distant)
        .sort((a, b) => distance(buyer, a) - distance(buyer, b) || (a.name < b.name ? -1 : 1));
      const add = (seller, flow, capacity) => routes.push([seller.id, buyer.id, flow, capacity]);
      rule.flows.forEach((flow, k) => add(near[k], flow, flow * rule.capacityFactor));
      add(distant, rule.distantFlow, rule.distantFlow * rule.capacityFactor);
      for (let k = 0; k < rule.backups; k++) add(near[rule.flows.length + k], 0, rule.backupCapacity);
    });
    return { label: "Synthetic network v2", countries: sorted.map((n) => Object.assign({ demand: rule.demand }, n)), routes };
  }

  const network = buildNetwork(geography.nodes, RULE);
  root.SYNTHETIC_NETWORK = network;
  if (typeof module !== "undefined") module.exports = Object.assign(network, { buildNetwork, RULE });
})(typeof window !== "undefined" ? window : globalThis);
