"""A second copy of the cascade model, written from the rules in simulation/js/model.js but with different
code (numpy, matrices instead of route lists). If both give the same numbers, a coding slip is unlikely.
It says nothing about whether the RULES are realistic.

Run: .venv/bin/python audit/independent_model.py
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]


def run(demand, flow, cap, target, shock, switching, spare, home_priority, return_rate, stock_days, export_hit, step_days):
    """flow[a, b] = normal barrels from a to b. Returns shortage[step, place] and the world barrel balance."""
    n = len(demand)
    exports, imports = flow.sum(1), flow.sum(0)
    production = np.maximum(0, demand + exports - imports)
    full = demand * stock_days / step_days
    stock, orders, arriving = full.copy(), flow.copy(), imports.copy()
    shortages, made, eaten, wasted, start = [], 0, 0, 0, stock.sum() + arriving.sum()
    for cut in shock:
        working = np.ones(n); working[target] -= cut
        can_make = production * (1 + spare) * working
        can_export = exports * (1 + spare) * (1 - export_hit * (1 - working))
        supply, wanted = can_make + arriving, orders.sum(1)
        claim = np.minimum(wanted, can_export)
        ratio = np.where(demand + claim > 1e-9, np.minimum(1, supply / np.maximum(demand + claim, 1e-300)), 1)
        home = (1 - home_priority) * demand * ratio + home_priority * np.minimum(demand, supply)
        sent = np.minimum(claim, supply - home)
        shipped = orders * np.where(wanted > 1e-9, sent / np.maximum(wanted, 1e-300), 1)[:, None]
        used = home + sent
        surplus = np.maximum(0, arriving - used)
        draw = np.minimum(stock, demand - home)
        put = np.minimum(surplus, full - stock)
        made += np.maximum(0, used - arriving).sum(); eaten += (home + draw).sum(); wasted += (surplus - put).sum()
        stock = stock - draw + put
        shortages.append(np.maximum(0, demand - home - draw))
        room_left = np.maximum(0, np.minimum(can_export - sent, supply - used))
        # switching
        unfilled = orders - shipped
        room = np.where(unfilled > 1e-6 * (orders + 1), 0, cap - orders)
        want = unfilled * switching
        move = np.minimum(want.sum(0), room.sum(0))
        go = move > 1e-9
        nxt = orders.copy()
        nxt[:, go] += room[:, go] * (move / np.where(go, room.sum(0), 1))[go] - want[:, go] * (move / np.where(go, want.sum(0), 1))[go]
        # returning
        wish = np.maximum(0, flow - nxt) * return_rate
        ask = wish.sum(1)
        grant = wish * np.where(ask > 1e-9, np.minimum(1, room_left / np.maximum(ask, 1e-300)), 0)[:, None]
        extra = np.maximum(0, nxt - flow)
        back = np.minimum(grant.sum(0), extra.sum(0)); ok = back > 1e-9
        nxt[:, ok] += grant[:, ok] * (back / np.where(ok, grant.sum(0), 1))[ok] - extra[:, ok] * (back / np.where(ok, extra.sum(0), 1))[ok]
        orders, arriving = nxt, shipped.sum(0)
    world = start + made - eaten - wasted - stock.sum() - arriving.sum()
    return np.array(shortages), world


def compare(settings):
    js = """const {simulate}=require('./archive/simulator_v3_baseline/simulation/js/model.js'),{buildOilNetwork}=require('./archive/simulator_v3_baseline/simulation/js/oil-network.js');
    const all=JSON.parse(process.argv[1]);process.stdout.write(JSON.stringify(all.map(({year,...s})=>{const net=buildOilNetwork(year),r=simulate(net,{...net.settings,...s});
    return {s:r.settings,ids:r.net.ids,demand:r.net.demand,routes:r.net.routes,target:r.target,shock:r.frames.map(f=>f.shock),short:r.frames.map(f=>f.shortage)}})))"""
    runs = json.loads(subprocess.run(["node", "-e", js, json.dumps(settings)], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    worst = leak = 0.0
    for r in runs:
        n, s = len(r["ids"]), r["s"]
        flow, cap = np.zeros((n, n)), np.zeros((n, n))
        for q in r["routes"]: flow[q["from"], q["to"]], cap[q["from"], q["to"]] = q["flow"], q["capacity"]
        mine, world = run(np.array(r["demand"]), flow, cap, r["target"], r["shock"], s["switching"], s["spare"], s["homePriority"],
                          s["returnRate"], s["stockDays"], s["exportHit"], s["stepDays"])
        worst, leak = max(worst, np.abs(mine - np.array(r["short"])).max()), max(leak, abs(world))
    return len(runs), worst, leak


if __name__ == "__main__":
    ids = json.loads(subprocess.run(["node", "-p", "JSON.stringify(require('./archive/simulator_v3_baseline/simulation/js/geography.js').nodes.map(n=>n.id))"], cwd=ROOT, capture_output=True, text=True).stdout)
    cases = [dict(year=y, target=t, switching=w, stockDays=d, spare=p, severity=v, exportHit=e)
             for y in (2017, 2019, 2022, 2024) for t in ids for w, d, p, v, e in ((0, 0, .03, .5, 0), (.4, 15, .05, .5, 0), (1, 30, 0, 1, 1))]
    n, worst, leak = compare(cases)
    print(f"{n} runs. Largest difference in any place's shortage in any month: {worst:.2e} thousand barrels a day")
    print(f"Largest world barrel imbalance over a whole run: {leak:.2e} thousand barrels a day x months")
    sys.exit(int(worst > 1e-3 or leak > 1e-3))
