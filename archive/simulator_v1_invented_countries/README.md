# Trade cascade simulator (prototype)

An interactive picture of how one country's supply failure can spread through a trade network.

**All data is synthetic.** The countries, flows and capacities are invented. The model has not been checked against real trade, so it makes no predictions and supports no research finding yet.

## Run it

Double-click `index.html`, or in Terminal:

```
open /Users/pranav/Documents/agentcountry/simulation/index.html
```

No install, internet or server is needed. Check the model (needs Node.js, from the project folder):

```
node --test simulation/tests/model.test.js
```

## Try this

1. Press **Start** with Arden selected. Orange countries buy from Arden. Purple countries never did, and go short anyway.
2. Set **Ease of switching suppliers** to 0% and replay. Compare total supply lost and which countries are hit.
3. Drag the timeline to go back to any step. Click any country to disrupt it instead.

## How the model works

There is one product. Before the disruption, every country's needs are exactly met. Then each step:

1. **Output.** Each country can produce and export a little above normal (spare capacity). The disrupted country loses the chosen share of both.
2. **Supply.** A country has what it can produce plus what arrived since the last step. Goods take one step to arrive, so shortages spread in waves.
3. **Sharing.** If that is not enough, the country rations between its own people and its export orders.
4. **Shipping.** Every buyer gets the same fraction of what it ordered from that seller.
5. **Switching.** Buyers move part of each unfilled order to sellers that did deliver. They cannot see that others are doing the same, so a healthy seller can be swamped and its usual customers go short. This is the secondary shortage.
6. **Returning.** When a usual supplier has room again, buyers drift back.

Nothing is random: the same settings always give the same run.

### Worked example
A sells 10 to C. B sells 10 to D. A fails completely, and C moves its whole order to B. B now has orders for 20 but only 10 units, so it fills half of each. C gets 5 and **D gets 5, although D never bought from A**. This exact case is one of the tests.

## Results panel

| Number | Meaning |
|---|---|
| Total supply lost | Demand not met, added over all countries and steps so far, including the disrupted country |
| Countries affected now | Other countries short by at least 2% of demand |
| Recovery progress | How far the current shortage is below the worst shortage **so far**. It can rise while the disruption is still active, because buyers adapt |

## Assumptions

Adjustable on the page: severity, switching, spare capacity (15%), home priority (50%), length (12 steps), repair time (8 steps), return rate (30%). The starting values are placeholders chosen to show the mechanism. They are **not** estimates from data. All are in `DEFAULTS` in `js/model.js`.

Built into the rules:
- One product, no prices, no stockpiles, and demand never drops.
- Every country behaves the same way and reacts with the same delay.
- Each buyer keeps its total orders constant and only changes sellers.
- Buyers cannot open a route that is not in the data file.
- A step has no real length (not a week or a month).

## Files

| File | Job |
|---|---|
| `js/data.js` | The synthetic network. Edit this to change countries or routes |
| `js/model.js` | The model. No drawing |
| `js/view.js` | The drawing. No model rules |
| `js/app.js` | Buttons, sliders and playback |
| `tests/model.test.js` | Checks, including that goods are never created or lost |

## Scientific decisions to make next

1. **The question.** What will the simulation test? For example, does easier switching always reduce total loss, or can it move the shortage to other countries?
2. **Outcome measure.** Total loss, worst-hit country, number of countries hit, or recovery time? Choose before running experiments.
3. **The product and the step.** Real data and real delays need a specific product and a time unit.
4. **Synthetic or real network.** Real flows could come from the BACI data already in this project. Phase 1 found that exporter and importer records often disagree, so that needs a plan.
5. **Parameter values.** Which of spare capacity, switching speed and home priority can be based on published sources? The rest need a sensitivity test.
6. **Missing behavior.** Prices, stockpiles and falling demand could each change the results. Which must be included?
7. **Comparison.** What simpler rule must the model beat, such as "loss = share bought from the failed supplier"?
8. **Validation.** Which real disruption will it be compared with, and what result would show the model is wrong?
