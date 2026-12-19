"""How small could the total shortage be if every country coordinated perfectly?

This is a comparison line, not a forecast. One planner sees the whole disruption in advance and
controls all production, shipments and stocks, under the SAME physical limits as the simulator:
production and export limits, route limits, stocks used only at home, and one step of shipping time.

Two numbers are reported, because only these two are unique:
  1. the smallest possible total shortage
  2. the smallest possible worst monthly share short, for any node, at that total
WHO goes short in the planner's solution is not unique, so it is never reported.

Run: .venv/bin/python src/oil_benchmark.py '{"year": 2019, "target": "MEX"}'
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.optimize import linprog
from scipy.sparse import coo_matrix

ROOT = Path(__file__).resolve().parents[1]


def load_scenario(settings: dict) -> dict:
    command = ["node", "simulation/tools/experiment.js", "--scenario", json.dumps(settings)]
    return json.loads(subprocess.run(command, cwd=ROOT, capture_output=True, text=True, check=True).stdout)


def benchmark(sc: dict) -> dict:
    s, n, routes, T = sc["settings"], len(sc["ids"]), sc["routes"], len(sc["shock"])
    demand, m = np.array(sc["demand"]), len(routes)
    stock0 = demand * s["stockDays"] / s["stepDays"]
    # Variables for each step: used at home c, produced p, stock at the end I, wasted w (per node), shipped x (per route).
    # One more variable at the very end: the worst share short.
    width = 4 * n + m
    size = T * width + 1
    var = lambda t, kind, i: t * width + {"c": 0, "p": n, "I": 2 * n, "w": 3 * n, "x": 4 * n}[kind] + i
    lower, upper = np.zeros(size), np.full(size, np.inf)
    rows, cols, values, right = [], [], [], []        # equalities
    ub_rows, ub_cols, ub_values, ub_right = [], [], [], []

    def equal(terms, b):
        for col, value in terms:
            rows.append(len(right)); cols.append(col); values.append(value)
        right.append(b)

    def at_most(terms, b):
        for col, value in terms:
            ub_rows.append(len(ub_right)); ub_cols.append(col); ub_values.append(value)
        ub_right.append(b)

    out_of = [[k for k, r in enumerate(routes) if r["from"] == i] for i in range(n)]
    into = [[k for k, r in enumerate(routes) if r["to"] == i] for i in range(n)]
    for t in range(T):
        for k, r in enumerate(routes):
            upper[var(t, "x", k)] = r["capacity"]
        for i in range(n):
            working = 1 - sc["shock"][t] if i == sc["target"] else 1
            upper[var(t, "c", i)] = demand[i]
            usable = s.get("targetSpare", 1) if i == sc["target"] and sc["shock"][t] > 1e-9 else 1
            extra = (s.get("spareAt") or {}).get(sc["ids"][i], 0) * usable
            upper[var(t, "p", i)] = (sc["production"][i] * (1 + s["spare"] * usable) + extra) * working
            upper[var(t, "I", i)] = stock0[i]
            shipped = [(var(t, "x", k), 1.0) for k in out_of[i]]
            arriving = [(var(t - 1, "x", k), 1.0) for k in into[i]] if t else []
            at_most(shipped, (sc["exportsOf"][i] * (1 + s["spare"] * usable) + extra) * (1 - s["exportHit"] * (1 - working)))
            # produced + arrived + stock before = used + shipped + stock after + wasted
            before = [(var(t - 1, "I", i), 1.0)] if t else []
            known = 0.0 if t else sc["importsOf"][i] + stock0[i]
            equal([(var(t, "p", i), 1.0), *arriving, *before, (var(t, "c", i), -1.0), *[(c, -v) for c, v in shipped],
                   (var(t, "I", i), -1.0), (var(t, "w", i), -1.0)], -known)
            # exports cannot come out of stocks
            at_most([*shipped, (var(t, "p", i), -1.0), *[(c, -v) for c, v in arriving]], 0.0 if t else sc["importsOf"][i])
            if demand[i] > 1:
                at_most([(var(t, "c", i), -1.0 / demand[i]), (size - 1, -1.0)], -1.0)
    A_eq = coo_matrix((values, (rows, cols)), shape=(len(right), size)).tocsr()
    A_ub = coo_matrix((ub_values, (ub_rows, ub_cols)), shape=(len(ub_right), size)).tocsr()
    used = np.zeros(size)
    used[[var(t, "c", i) for t in range(T) for i in range(n)]] = -1
    bounds = np.column_stack([lower, upper])
    first = linprog(used, A_ub=A_ub, b_ub=ub_right, A_eq=A_eq, b_eq=right, bounds=bounds, method="highs")
    if first.status != 0:
        raise RuntimeError(first.message)
    total = demand.sum() * T + first.fun
    worst = np.zeros(size); worst[-1] = 1
    keep = coo_matrix(used.reshape(1, -1)).tocsr()
    from scipy.sparse import vstack
    second = linprog(worst, A_ub=vstack([A_ub, keep]), b_ub=[*ub_right, first.fun + 1e-4], A_eq=A_eq, b_eq=right, bounds=bounds, method="highs")
    if second.status != 0:
        raise RuntimeError(second.message)
    volume = s["stepDays"] / 1000
    return {"lost_million_barrels": max(0.0, total) * volume, "worst_monthly_share": float(second.fun)}


def compare(settings: dict) -> dict:
    sc = load_scenario(settings)
    best = benchmark(sc)
    return {"scenario": settings, "simulated_lost": sc["result"]["lost"], "best_possible_lost": best["lost_million_barrels"],
            "extra_from_no_coordination": sc["result"]["lost"] - best["lost_million_barrels"],
            "simulated_worst_share": sc["worstMonthlyShare"], "best_possible_worst_share": best["worst_monthly_share"]}


if __name__ == "__main__":
    print(json.dumps(compare(json.loads(sys.argv[1])), indent=2))
