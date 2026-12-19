/*
 * GEOGRAPHY. Which country belongs to which node, and where the node sits on the map.
 * This is the ONLY place the grouping is defined. To change it, edit this file, then run
 *   node simulation/tools/build.js --doc     (rewrites GEOGRAPHY.md)
 *   node --test simulation/tests/*.test.js   (checks that nobody is missing or counted twice)
 *
 * The base is the UN M49 standard. Every difference from M49 is listed in DIFFERENCES.
 * Codes are ISO 3166-1 alpha-2. XK (Kosovo) is a commonly used code, not an official one.
 *
 * countries   = UN members, the two UN observer states, Taiwan and Kosovo (197 in total)
 * territories = other places with their own ISO code (Puerto Rico, Hong Kong, ...)
 * at          = [longitude, latitude] of the marker. side = where its label goes.
 */
(function (root) {
  const country = (id, code, name, at, side, territories) =>
    ({ id, name, short: name, type: "country", at, side, countries: [code], territories: list(territories) });
  const region = (id, name, short, at, side, countries, territories) =>
    ({ id, name, short, type: "region", at, side, countries: list(countries), territories: list(territories) });
  const list = (text) => (text ? text.split(" ") : []);

  const nodes = [
    // ---- Standalone countries ----
    country("AUS", "AU", "Australia", [134, -25], "bottom"),
    country("BRA", "BR", "Brazil", [-51, -11], "right"),
    country("CAN", "CA", "Canada", [-104, 58], "bottom"),
    country("CHN", "CN", "China", [104, 34], "bottom"),
    country("FRA", "FR", "France", [1.5, 46.3], "left", "PM"),
    country("DEU", "DE", "Germany", [11.5, 51.8], "top"),
    country("IND", "IN", "India", [80, 19.5], "bottom"),
    country("IDN", "ID", "Indonesia", [114, -2], "bottom"),
    country("JPN", "JP", "Japan", [138.5, 36.5], "right"),
    country("MEX", "MX", "Mexico", [-103, 24], "left"),
    country("RUS", "RU", "Russia", [96, 62], "bottom"),
    country("SAU", "SA", "Saudi Arabia", [45, 23], "bottom"),
    country("ZAF", "ZA", "South Africa", [24, -31], "bottom"),
    country("KOR", "KR", "South Korea", [127.5, 36.5], "bottom"),
    country("PRK", "KP", "North Korea", [126.5, 40.3], "top"),
    country("TWN", "TW", "Taiwan", [121, 23.7], "right"),
    country("TUR", "TR", "Turkey", [34, 39], "bottom"),
    country("GBR", "GB", "United Kingdom", [-2.5, 54.5], "left", "BM GG IM JE"),
    country("USA", "US", "United States", [-98, 39.5], "bottom"),

    // ---- Regions: Europe ----
    region("NORDIC", "Nordic Countries", "Nordic", [16, 64], "top", "DK FI IS NO SE", "AX FO GL SJ"),
    region("BALTIC", "Baltic States", "Baltic", [26, 57.5], "right", "EE LV LT"),
    region("WEUR", "Western Europe", "W. Europe", [4.5, 50.8], "left", "AT BE IE LI LU MC NL CH"),
    region("SEUR", "Southern Europe", "S. Europe", [-4, 40], "left", "AD IT MT PT SM ES VA", "GI"),
    region("EEUR", "Eastern Europe", "E. Europe", [25, 50.3], "right", "BY CZ HU MD PL SK UA"),
    region("BALKAN", "Balkans", "Balkans", [21.5, 43.3], "right", "AL BA BG HR GR XK ME MK RO RS SI"),

    // ---- Regions: Asia and Oceania ----
    region("CASIA", "Central Asia and Caucasus", "C. Asia & Caucasus", [68, 46], "top", "AM AZ GE KZ KG MN TJ TM UZ"),
    region("MEAST", "Middle East", "Middle East", [50, 32.5], "top", "BH CY IR IQ IL JO KW LB OM PS QA SY AE YE"),
    region("SASIA", "South Asia", "South Asia", [69, 29], "right", "AF BD BT MV NP PK LK"),
    region("SEASIA", "Southeast Asia", "Southeast Asia", [102, 15], "bottom", "BN KH LA MY MM PH SG TH TL VN"),
    region("EASIA", "Other East Asia", "Other East Asia", [114, 22.5], "left", "", "HK MO"),
    region("OCEANIA", "Oceania", "Oceania", [164, -12], "bottom", "FJ KI MH FM NR NZ PW PG WS SB TO TV VU", "AS CC CK CX GU MP NC NF NU PF PN TK WF"),

    // ---- Regions: Africa ----
    region("NAFR", "North Africa", "North Africa", [12, 27], "bottom", "DZ EG LY MA SD TN", "EH"),
    region("WAFR", "West Africa", "West Africa", [-3, 12.5], "bottom", "BJ BF CV CI GM GH GN GW LR ML MR NE NG SN SL TG", "SH"),
    region("CAFR", "Central Africa", "Central Africa", [18, 2], "bottom", "AO CM CF TD CG CD GQ GA ST"),
    region("EAFR", "East Africa", "East Africa", [38, 1], "right", "BI KM DJ ER ET KE MG MW MU MZ RW SC SO SS UG TZ ZM ZW", "RE YT"),
    region("SAFR", "Southern Africa", "Southern Africa", [20, -21], "left", "BW LS NA SZ"),

    // ---- Regions: Americas ----
    region("CAMER", "Central America", "Central America", [-86, 13.5], "left", "BZ CR SV GT HN NI PA"),
    region("CARIB", "Caribbean and Guianas", "Caribbean & Guianas", [-70, 18.7], "right", "AG BS BB CU DM DO GD GY HT JM KN LC SR VC TT", "AI AW BL BQ CW GF GP KY MF MQ MS PR SX TC VG VI"),
    region("ANDEAN", "Andean South America", "Andean", [-74, -5], "left", "BO CO EC PE VE"),
    region("SCONE", "Southern Cone", "Southern Cone", [-65, -33], "left", "AR CL PY UY", "FK"),
  ];

  // In the ISO list but in no node, because nobody lives there permanently.
  const excluded = list("AQ BV GS HM IO TF UM");

  const DIFFERENCES = [
    ["Standalone countries", "The 19 standalone countries are taken out of their M49 groups."],
    ["Western Europe", "Adds Ireland (M49: Northern Europe), because the Nordic and Baltic groups are separate here."],
    ["Nordic Countries, Baltic States", "M49 Northern Europe is split into these two groups, Ireland and the United Kingdom."],
    ["Balkans", "Custom group. Takes Bulgaria and Romania from M49 Eastern Europe, and Albania, Bosnia and Herzegovina, Croatia, Greece, Montenegro, North Macedonia, Serbia and Slovenia from M49 Southern Europe. Adds Kosovo."],
    ["Middle East", "M49 Western Asia without Turkey, Saudi Arabia, Armenia, Azerbaijan and Georgia, plus Iran (M49: Southern Asia). Cyprus stays here because M49 puts it in Western Asia, although it is an EU member."],
    ["Central Asia and Caucasus", "M49 Central Asia plus Armenia, Azerbaijan and Georgia (M49: Western Asia) and Mongolia (M49: Eastern Asia). Custom choice, to avoid very small separate nodes."],
    ["Central America", "M49 group without Mexico."],
    ["Caribbean and Guianas", "M49 Caribbean plus Guyana, Suriname and French Guiana (M49: South America)."],
    ["Andean South America, Southern Cone", "M49 South America is split into these two groups, Brazil and the Guianas. Venezuela is in the Andean group."],
    ["Oceania", "All M49 Oceania except Australia."],
    ["Taiwan", "Not listed separately by M49. Stands alone here, because trade data usually reports it separately."],
    ["Other East Asia", "What is left of M49 Eastern Asia after China, Japan, North Korea, South Korea, Taiwan and Mongolia: only Hong Kong and Macao."],
    ["Kosovo", "Not listed separately by M49. Placed in the Balkans."],
    ["Bermuda, Greenland, Saint Pierre and Miquelon", "M49 puts them in Northern America, which has no group here. They go with the country that administers them: United Kingdom, Nordic Countries (Denmark) and France."],
    ["Guernsey, Jersey, Isle of Man", "M49 puts them in Northern Europe. They go with the United Kingdom."],
  ];

  const NAMES = {};
  (`AD Andorra|AE United Arab Emirates|AF Afghanistan|AG Antigua and Barbuda|AI Anguilla|AL Albania|AM Armenia|AO Angola|AQ Antarctica|AR Argentina|AS American Samoa|AT Austria|AU Australia|AW Aruba|AX Åland Islands|AZ Azerbaijan|` +
   `BA Bosnia and Herzegovina|BB Barbados|BD Bangladesh|BE Belgium|BF Burkina Faso|BG Bulgaria|BH Bahrain|BI Burundi|BJ Benin|BL Saint Barthélemy|BM Bermuda|BN Brunei|BO Bolivia|BQ Caribbean Netherlands|BR Brazil|BS Bahamas|BT Bhutan|BV Bouvet Island|BW Botswana|BY Belarus|BZ Belize|` +
   `CA Canada|CC Cocos (Keeling) Islands|CD DR Congo|CF Central African Republic|CG Republic of the Congo|CH Switzerland|CI Côte d'Ivoire|CK Cook Islands|CL Chile|CM Cameroon|CN China|CO Colombia|CR Costa Rica|CU Cuba|CV Cabo Verde|CW Curaçao|CX Christmas Island|CY Cyprus|CZ Czechia|` +
   `DE Germany|DJ Djibouti|DK Denmark|DM Dominica|DO Dominican Republic|DZ Algeria|EC Ecuador|EE Estonia|EG Egypt|EH Western Sahara|ER Eritrea|ES Spain|ET Ethiopia|FI Finland|FJ Fiji|FK Falkland Islands (Malvinas)|FM Micronesia|FO Faroe Islands|FR France|` +
   `GA Gabon|GB United Kingdom|GD Grenada|GE Georgia|GF French Guiana|GG Guernsey|GH Ghana|GI Gibraltar|GL Greenland|GM Gambia|GN Guinea|GP Guadeloupe|GQ Equatorial Guinea|GR Greece|GS South Georgia and the South Sandwich Islands|GT Guatemala|GU Guam|GW Guinea-Bissau|GY Guyana|` +
   `HK Hong Kong|HM Heard Island and McDonald Islands|HN Honduras|HR Croatia|HT Haiti|HU Hungary|ID Indonesia|IE Ireland|IL Israel|IM Isle of Man|IN India|IO British Indian Ocean Territory|IQ Iraq|IR Iran|IS Iceland|IT Italy|JE Jersey|JM Jamaica|JO Jordan|JP Japan|` +
   `KE Kenya|KG Kyrgyzstan|KH Cambodia|KI Kiribati|KM Comoros|KN Saint Kitts and Nevis|KP North Korea|KR South Korea|KW Kuwait|KY Cayman Islands|KZ Kazakhstan|LA Laos|LB Lebanon|LC Saint Lucia|LI Liechtenstein|LK Sri Lanka|LR Liberia|LS Lesotho|LT Lithuania|LU Luxembourg|LV Latvia|LY Libya|` +
   `MA Morocco|MC Monaco|MD Moldova|ME Montenegro|MF Saint Martin (French part)|MG Madagascar|MH Marshall Islands|MK North Macedonia|ML Mali|MM Myanmar|MN Mongolia|MO Macao|MP Northern Mariana Islands|MQ Martinique|MR Mauritania|MS Montserrat|MT Malta|MU Mauritius|MV Maldives|MW Malawi|MX Mexico|MY Malaysia|MZ Mozambique|` +
   `NA Namibia|NC New Caledonia|NE Niger|NF Norfolk Island|NG Nigeria|NI Nicaragua|NL Netherlands|NO Norway|NP Nepal|NR Nauru|NU Niue|NZ New Zealand|OM Oman|PA Panama|PE Peru|PF French Polynesia|PG Papua New Guinea|PH Philippines|PK Pakistan|PL Poland|PM Saint Pierre and Miquelon|PN Pitcairn|PR Puerto Rico|PS Palestine|PT Portugal|PW Palau|PY Paraguay|QA Qatar|` +
   `RE Réunion|RO Romania|RS Serbia|RU Russia|RW Rwanda|SA Saudi Arabia|SB Solomon Islands|SC Seychelles|SD Sudan|SE Sweden|SG Singapore|SH Saint Helena, Ascension and Tristan da Cunha|SI Slovenia|SJ Svalbard and Jan Mayen|SK Slovakia|SL Sierra Leone|SM San Marino|SN Senegal|SO Somalia|SR Suriname|SS South Sudan|ST São Tomé and Príncipe|SV El Salvador|SX Sint Maarten (Dutch part)|SY Syria|SZ Eswatini|` +
   `TC Turks and Caicos Islands|TD Chad|TF French Southern Territories|TG Togo|TH Thailand|TJ Tajikistan|TK Tokelau|TL Timor-Leste|TM Turkmenistan|TN Tunisia|TO Tonga|TR Turkey|TT Trinidad and Tobago|TV Tuvalu|TW Taiwan|TZ Tanzania|UA Ukraine|UG Uganda|UM US Minor Outlying Islands|US United States|UY Uruguay|UZ Uzbekistan|VA Vatican City (Holy See)|VC Saint Vincent and the Grenadines|VE Venezuela|VG British Virgin Islands|VI US Virgin Islands|VN Vietnam|VU Vanuatu|WF Wallis and Futuna|WS Samoa|XK Kosovo|YE Yemen|YT Mayotte|ZA South Africa|ZM Zambia|ZW Zimbabwe`)
    .split("|").forEach((entry) => { NAMES[entry.slice(0, 2)] = entry.slice(3); });

  /** Miller projection: the whole world is 1000 units wide. Used for the map shapes and the markers. */
  function project([lon, lat]) {
    const R = 1000 / (2 * Math.PI), rad = Math.PI / 180;
    return [(lon + 180) * rad * R, 290 - 1.25 * R * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * rad))];
  }

  const api = { nodes, excluded, DIFFERENCES, NAMES, project };
  root.GEOGRAPHY = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
