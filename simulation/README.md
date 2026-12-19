# Crude-oil cascade simulator (prototype)

## Version 4 draft
Not approved yet, and off by default. Equations, scenarios and limits: `../docs/model-v4.md`. Check a plan with `node simulation/tools/experiment.js --check experiments/main_v4.json`. Rebuild the comparison with version 3 using `node simulation/tools/regression.js`.

## Version 3: what changed (19 December 2026)
The page now opens on **real crude-oil trade for 2019**. The invented network from version 2 is still there: choose "Synthetic (invented)". Everything below this section describes version 2's synthetic network, and its rules still apply except as listed here.

| | Real oil network | Synthetic network |
|---|---|---|
| Built by | `js/oil-network.js` from `js/oil-data.js` | `js/data.js` |
| Unit | Thousand barrels a day | Invented units |
| One step | One month | No real length |
| Size of places | From data | All equal |
| A disruption cuts | Production only (`exportHit` 0) | Production and export ability (`exportHit` 1) |

**New in the model**
- **Stocks** (`stockDays`): fill a gap at home, are never exported, and refill only from goods that arrive and are not needed. 0 by default.
- **`exportHit`**: version 2 lowered a disrupted seller's export limit and then rationed its smaller output as well, so a 30% loss could cut its exports by 40%. That can fit a closed port but not lost production, so it is off for oil.
- **Stricter input checks**, and places that use no oil are never counted as short.
- With these parts off, results equal version 2 exactly. A test checks this.

**Key measure: passed on by switching.** Each disruption is run twice, with and without switching. A place that loses more when everybody may switch has had a shortage passed on to it. Definitions are in `js/metrics.js`.

**Know before using it**
- Demand is fixed, so total shortage is simply the lost supply that spare output and stocks do not replace. The network mostly decides **who** is short.
- Each route can grow to 3 times its normal flow, and no new route can open. Both are assumptions.
- Spare capacity is the same share everywhere. In reality a few producers hold most of it.
- At exactly 100% switching, a buyer that has moved every order away from a failed seller tries it again. Use 80% or less in experiments.

---

# Version 2: the synthetic network

An interactive world map of how a supply failure in one place can spread through a trade network.

**The places are real. The trade is not.** All flows, capacities and routes are invented by a fixed rule, and every node has identical numbers. The model has not been checked against real trade, so it makes no predictions and supports no research finding yet. A result such as "Germany's disruption reaches France" only reflects who is near whom on the map.

## Run it

Double-click `index.html`, or in Terminal, from the project folder:

```
open simulation/index.html
```

No install, internet or server is needed. Check the model and the geography (needs Node.js, from the project folder, about 20 seconds):

```
node --test simulation/tests/*.test.js
```

## Try this

1. Press **Start** with Germany selected. Orange places normally buy from Germany. Purple places do not, and go short anyway.
2. Click any node, or any land, to see its full name, its countries and its synthetic trading partners. **Disrupt this place** starts a new run from there.
3. Use the **Europe** button to zoom in. Zoomed nodes show the percentage of demand met.
4. Set **Ease of switching suppliers** to 0% and replay. Compare total supply lost.
5. Drag the timeline to go back to any step.

Germany is the starting choice only because it has many close neighbors, so there is something to see.

## Geography

There are **40 nodes**: 19 countries on their own (circles) and 21 regions (rounded squares). Together they hold 197 countries, each in exactly one node, plus 46 territories. The full list is in [GEOGRAPHY.md](GEOGRAPHY.md).

**On their own:** Australia, Brazil, Canada, China, France, Germany, India, Indonesia, Japan, Mexico, North Korea, Russia, Saudi Arabia, South Africa, South Korea, Taiwan, Turkey, United Kingdom, United States.

| Area | Regions |
|---|---|
| Europe | Nordic Countries, Baltic States, Western Europe, Southern Europe, Eastern Europe (includes Poland), Balkans |
| Asia and Oceania | Middle East, Central Asia and Caucasus, South Asia, Southeast Asia, Other East Asia, Oceania |
| Africa | North Africa, West Africa, Central Africa, East Africa, Southern Africa |
| Americas | Central America, Caribbean and Guianas, Andean South America, Southern Cone |

**How places were assigned**
1. The base is the UN M49 standard, the UN's own geographic classification.
2. The 19 standalone countries are taken out and stand alone.
3. Some M49 groups were split or adjusted, for example to separate the Balkans. Every change is listed at the end of [GEOGRAPHY.md](GEOGRAPHY.md).
4. A territory goes with the region it is in. If that area has no region here (North America, and the islands around Britain), it goes with the country that administers it.

**What counts as a country:** the 193 UN members, the 2 UN observer states (Vatican City and Palestine), Taiwan and Kosovo. M49 does not list the last two separately. Grouping is for this model only and takes no political position.

**Map details:** positions are approximate. A region's marker sits in one representative spot, not at its exact center. The projection (Miller) makes places far from the equator look larger than they are. Natural Earth draws Crimea with Russia; here it is drawn with Ukraine, to match the UN.

Taiwan and North Korea stand alone and Mongolia is in Central Asia since version 3. The 38-node version is in `../archive/simulator_v2_38_nodes/`.

To add one, move its code out of its region in `js/geography.js` and give it its own line. Routes rebuild themselves. Then run the two commands at the top of that file, rebuild `js/map.js` (see `tools/build.js`), and rebuild the oil data (`src/build_oil_network.py`).

**Sources** (accessed 2026-12-13)
- UN Statistics Division, M49 standard: https://unstats.un.org/unsd/methodology/m49/overview/
- United Nations, Member States: https://www.un.org/en/about-us/member-states
- Map shapes: Natural Earth 1:50m map units, public domain: https://github.com/nvkelso/natural-earth-vector
- G20 member list (for the suggestion above): https://en.wikipedia.org/wiki/G20. This is a secondary source, because the official G20 site blocked the check. Confirm it before you cite it.

## The synthetic network

The rule is in `js/data.js`. It knows only positions and names, nothing about real economies.
- Every node needs 100 units per step and imports 90: 45 from its nearest neighbor, 27 from its second nearest, and 18 from one distant node picked by alphabetical order.
- Every node also has two unused backup routes, to its third and fourth nearest neighbors.
- So the United States and the Baltic States are the same size here, on purpose.
- Importing 90% is deliberately extreme. With low imports or a lot of spare capacity, the shock is absorbed and there is no cascade to look at. **That means the size of the cascade comes from these choices. It is not a finding.**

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

## Map lines
Faint gray is normal trade. White over gray means a route is carrying less than normal, and blue means more. Changes under 1.5 units are drawn as normal. Dashed lines are unused backup routes of the selected place.

## Results panel

| Number | Meaning |
|---|---|
| Total supply lost | Demand not met, added over all nodes and steps so far, including the disrupted one |
| Countries and regions affected now | Other nodes short by at least 2% of demand |
| Recovery progress | How far the current shortage is below the worst shortage **so far**. It can rise while the disruption is still active, because buyers adapt |

## Assumptions

Adjustable on the page: severity, switching, spare capacity (5%), home priority (50%), length (12 steps), repair time (8 steps), return rate (30%). The starting values are placeholders chosen to show the mechanism. Spare capacity was 15% in version 1; with 38 equal nodes that absorbed every shock before it could spread, so it is now 5%. They are **not** estimates from data. All are in `DEFAULTS` in `js/model.js`.

Built into the rules:
- One product, no prices, no stockpiles, and demand never drops.
- Every node behaves the same way and reacts with the same delay. A region acts like one country, so trade and shortages inside a region are invisible.
- Each buyer keeps its total orders constant and only changes sellers.
- Buyers cannot open a route that is not in the data file.
- A step has no real length (not a week or a month).

## Files

| File | Job |
|---|---|
| `js/geography.js` | Which country is in which node, marker positions, names. Edit this to change the grouping |
| `js/data.js` | The rule that builds the synthetic trade |
| `js/map.js` | World map shapes (generated) |
| `js/model.js` | The model. No drawing |
| `js/view.js` | The drawing. No model rules |
| `js/app.js` | Buttons, sliders and playback |
| `GEOGRAPHY.md` | Full country-to-node table (generated) |
| `tools/build.js` | Rebuilds `map.js` and `GEOGRAPHY.md` |
| `tests/model.test.js` | Checks, including that goods are never created or lost |
| `tests/geography.test.js`, `tests/un-m49.json` | Checks the grouping against the UN lists |

Version 1, with 14 invented countries, is kept in `../archive/simulator_v1_invented_countries/`.

## Scientific decisions to make next

1. **The question.** What will the simulation test? For example, does easier switching always reduce total loss, or can it move the shortage to other countries?
2. **Outcome measure.** Total loss, worst-hit country, number of countries hit, or recovery time? Choose before running experiments.
3. **The product and the step.** Real data and real delays need a specific product and a time unit.
4. **Synthetic or real network.** Nodes are equal in size now. Real sizes and flows would change every result. They could come from the BACI data already in this project. Phase 1 found that exporter and importer records often disagree, so that needs a plan.
5. **Parameter values.** Which of spare capacity, switching speed and home priority can be based on published sources? The rest need a sensitivity test.
6. **Missing behavior.** Prices, stockpiles and falling demand could each change the results. Which must be included?
7. **Comparison.** What simpler rule must the model beat, such as "loss = share bought from the failed supplier"?
8. **Validation.** Which real disruption will it be compared with, and what result would show the model is wrong?
