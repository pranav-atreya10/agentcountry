/*
 * OUTCOME MEASURES. Definitions only, no drawing. Amounts are million barrels for the oil network.
 *
 * The key one is passedOn. The same disruption is run twice, with and without supplier switching.
 * A place that loses MORE when everyone may switch has had a shortage passed on to it.
 */
(function (root) {
  const sum = (v) => v.reduce((a, b) => a + b, 0);

  /** Shortage of each node, added over the run, in units x steps. */
  function lossByNode(run) {
    return run.net.ids.map((_, i) => sum(run.frames.map((f) => f.shortage[i])));
  }

  /** run = with switching. still = the same settings with switching 0. */
  function measure(run, still) {
    const s = run.settings, loss = lossByNode(run), base = lossByNode(still), demand = run.net.demand;
    const volume = s.stepDays / 1000;                                // thousand barrels a day x steps -> million barrels
    const others = run.net.ids.map((_, i) => i).filter((i) => i !== run.target);
    const total = sum(loss), active = run.frames.filter((f) => f.shock > 1e-9).length;
    // Share of a node's normal use lost while the disruption lasts. Very small users are left out.
    const large = others.filter((i) => demand[i] >= 0.001 * run.totalDemand);
    const share = (i) => loss[i] / (demand[i] * Math.max(1, active));
    const hardest = large.reduce((best, i) => (best === null || share(i) > share(best) ? i : best), null);
    const end = s.startStep + s.duration + s.repair;
    const calm = run.frames.findIndex((f, t) => t >= end && run.frames.slice(t, t + 3).length === 3 &&
      run.frames.slice(t, t + 3).every((q) => q.shortageShare < 0.005));
    return {
      lost: total * volume,
      lostByOthers: sum(others.map((i) => loss[i])) * volume,
      passedOn: sum(others.map((i) => Math.max(0, loss[i] - base[i]))) * volume,
      relieved: sum(others.map((i) => Math.max(0, base[i] - loss[i]))) * volume,
      nonBuyerShare: total > 1e-9 ? sum(others.filter((i) => !run.directBuyers.has(i)).map((i) => loss[i])) / total : 0,
      placesShort: run.frames.at(-1).affectedEver,
      worstMonth: Math.max(...run.frames.map((f) => f.shortageShare)),
      hardestHit: total > 1e-9 && hardest !== null ? run.net.ids[hardest] : "",
      hardestShare: hardest === null ? 0 : share(hardest),
      recoverySteps: calm < 0 ? "" : calm - end,
    };
  }

  const api = { lossByNode, measure };
  root.CascadeMetrics = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
