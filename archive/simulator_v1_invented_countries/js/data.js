/*
 * SYNTHETIC DATA. Every country, number and route here is invented.
 * Nothing in this file describes a real country or real trade.
 *
 * One product, measured in "units per step". A step has no real-world length yet.
 *
 * country: demand = units its own people need each step
 *          x, y   = position on the drawing only (the model ignores them)
 * route:   [seller, buyer, normal flow, capacity]
 *          normal flow 0 means a route that exists but is not used in normal times
 *
 * Normal production is not listed. The model works it out so that everything
 * balances before a disruption:  production = demand + exports - imports.
 */
(function (root) {
  const network = {
    label: "Synthetic network v1",
    countries: [
      { id: "ARD", name: "Arden", demand: 30, x: 250, y: 300 },
      { id: "COR", name: "Corvia", demand: 25, x: 560, y: 90 },
      { id: "KES", name: "Kestria", demand: 22, x: 800, y: 400 },
      { id: "NOR", name: "Norreth", demand: 12, x: 420, y: 560 },
      { id: "EST", name: "Estara", demand: 15, x: 470, y: 285 },
      { id: "LUM", name: "Lumora", demand: 18, x: 720, y: 235 },
      { id: "BEL", name: "Belmora", demand: 34, x: 170, y: 500 },
      { id: "DRE", name: "Drenholm", demand: 30, x: 250, y: 110 },
      { id: "FEN", name: "Fenwick", demand: 36, x: 410, y: 185 },
      { id: "GAL", name: "Galdor", demand: 32, x: 610, y: 365 },
      { id: "HAL", name: "Halvia", demand: 40, x: 790, y: 85 },
      { id: "IST", name: "Istrane", demand: 31, x: 660, y: 490 },
      { id: "JOR", name: "Jorvia", demand: 32, x: 930, y: 270 },
      { id: "MIR", name: "Mirova", demand: 32, x: 800, y: 575 },
    ],
    routes: [
      // Arden: the largest seller
      ["ARD", "BEL", 20, 30], ["ARD", "DRE", 18, 27], ["ARD", "EST", 35, 50],
      ["ARD", "FEN", 12, 18], ["ARD", "GAL", 10, 15],
      // Corvia
      ["COR", "FEN", 14, 24], ["COR", "HAL", 22, 33], ["COR", "DRE", 8, 18], ["COR", "LUM", 20, 30],
      // Kestria
      ["KES", "IST", 18, 27], ["KES", "JOR", 16, 24], ["KES", "LUM", 18, 27], ["KES", "GAL", 8, 18],
      // Norreth: a small seller
      ["NOR", "MIR", 12, 18], ["NOR", "BEL", 8, 18], ["NOR", "IST", 6, 12],
      // Estara and Lumora are hubs: they import, use some, and sell the rest on
      ["EST", "HAL", 10, 15], ["EST", "MIR", 14, 21], ["EST", "IST", 2, 10],
      ["LUM", "GAL", 14, 21], ["LUM", "MIR", 6, 14], ["LUM", "JOR", 8, 16],
      // Routes that exist but are unused in normal times
      ["COR", "EST", 0, 15], ["KES", "EST", 0, 12], ["NOR", "EST", 0, 10],
      ["NOR", "GAL", 0, 8], ["KES", "MIR", 0, 12], ["LUM", "HAL", 0, 10],
      ["LUM", "FEN", 0, 8], ["ARD", "LUM", 0, 15],
    ],
  };
  root.SYNTHETIC_NETWORK = network;
  if (typeof module !== "undefined") module.exports = network;
})(typeof window !== "undefined" ? window : globalThis);
