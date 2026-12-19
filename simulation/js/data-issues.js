/*
 * PLACES WITH UNRESOLVED DATA PROBLEMS. They stay in the network, because removing them would unbalance trade.
 * No conclusion about the place itself may be drawn until its problem is solved. Evidence: docs/DATA_MODEL_AUDIT.md, B3.
 */
(function (root) {
  const api = {
    TUR: "59% to 91% of its crude imports are missing from the trade data in every year, compared with JODI.",
    TWN: "Its imports are 37% to 108% above JODI from 2020 on in the corrected quantities. In the quantities as reported, 2020 agrees with JODI but 2021 to 2024 do not. The trade code used for it may contain other trade.",
  };
  root.DATA_ISSUES = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
