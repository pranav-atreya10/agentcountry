# Country-to-node mapping

Generated from `js/geography.js` by `tools/build.js --doc`. Do not edit by hand.

**40 nodes:** 19 standalone countries and 21 regions. They hold **197 countries** and 46 territories, each exactly once.

"Countries" means the 193 UN member states, the 2 UN observer states (Vatican City and Palestine), Taiwan and Kosovo. "Territories" are other inhabited places with their own ISO code. Grouping is for this model only and takes no position on any political status.

## Standalone countries

| Node | Territories that go with it |
|---|---|
| Australia | none |
| Brazil | none |
| Canada | none |
| China | none |
| France | Saint Pierre and Miquelon |
| Germany | none |
| India | none |
| Indonesia | none |
| Japan | none |
| Mexico | none |
| Russia | none |
| Saudi Arabia | none |
| South Africa | none |
| South Korea | none |
| North Korea | none |
| Taiwan | none |
| Turkey | none |
| United Kingdom | Bermuda, Guernsey, Isle of Man, Jersey |
| United States | none |

## Regions

| Node | Number of countries | Countries | Territories |
|---|---|---|---|
| **Nordic Countries** | 5 | Denmark, Finland, Iceland, Norway, Sweden | Åland Islands, Faroe Islands, Greenland, Svalbard and Jan Mayen |
| **Baltic States** | 3 | Estonia, Latvia, Lithuania | none |
| **Western Europe** | 8 | Austria, Belgium, Ireland, Liechtenstein, Luxembourg, Monaco, Netherlands, Switzerland | none |
| **Southern Europe** | 7 | Andorra, Italy, Malta, Portugal, San Marino, Spain, Vatican City (Holy See) | Gibraltar |
| **Eastern Europe** | 7 | Belarus, Czechia, Hungary, Moldova, Poland, Slovakia, Ukraine | none |
| **Balkans** | 11 | Albania, Bosnia and Herzegovina, Bulgaria, Croatia, Greece, Kosovo, Montenegro, North Macedonia, Romania, Serbia, Slovenia | none |
| **Central Asia and Caucasus** | 9 | Armenia, Azerbaijan, Georgia, Kazakhstan, Kyrgyzstan, Mongolia, Tajikistan, Turkmenistan, Uzbekistan | none |
| **Middle East** | 14 | Bahrain, Cyprus, Iran, Iraq, Israel, Jordan, Kuwait, Lebanon, Oman, Palestine, Qatar, Syria, United Arab Emirates, Yemen | none |
| **South Asia** | 7 | Afghanistan, Bangladesh, Bhutan, Maldives, Nepal, Pakistan, Sri Lanka | none |
| **Southeast Asia** | 10 | Brunei, Cambodia, Laos, Malaysia, Myanmar, Philippines, Singapore, Thailand, Timor-Leste, Vietnam | none |
| **Other East Asia** | 0 |  | Hong Kong, Macao |
| **Oceania** | 13 | Fiji, Kiribati, Marshall Islands, Micronesia, Nauru, New Zealand, Palau, Papua New Guinea, Samoa, Solomon Islands, Tonga, Tuvalu, Vanuatu | American Samoa, Christmas Island, Cocos (Keeling) Islands, Cook Islands, French Polynesia, Guam, New Caledonia, Niue, Norfolk Island, Northern Mariana Islands, Pitcairn, Tokelau, Wallis and Futuna |
| **North Africa** | 6 | Algeria, Egypt, Libya, Morocco, Sudan, Tunisia | Western Sahara |
| **West Africa** | 16 | Benin, Burkina Faso, Cabo Verde, Côte d'Ivoire, Gambia, Ghana, Guinea, Guinea-Bissau, Liberia, Mali, Mauritania, Niger, Nigeria, Senegal, Sierra Leone, Togo | Saint Helena, Ascension and Tristan da Cunha |
| **Central Africa** | 9 | Angola, Cameroon, Central African Republic, Chad, DR Congo, Equatorial Guinea, Gabon, Republic of the Congo, São Tomé and Príncipe | none |
| **East Africa** | 18 | Burundi, Comoros, Djibouti, Eritrea, Ethiopia, Kenya, Madagascar, Malawi, Mauritius, Mozambique, Rwanda, Seychelles, Somalia, South Sudan, Tanzania, Uganda, Zambia, Zimbabwe | Mayotte, Réunion |
| **Southern Africa** | 4 | Botswana, Eswatini, Lesotho, Namibia | none |
| **Central America** | 7 | Belize, Costa Rica, El Salvador, Guatemala, Honduras, Nicaragua, Panama | none |
| **Caribbean and Guianas** | 15 | Antigua and Barbuda, Bahamas, Barbados, Cuba, Dominica, Dominican Republic, Grenada, Guyana, Haiti, Jamaica, Saint Kitts and Nevis, Saint Lucia, Saint Vincent and the Grenadines, Suriname, Trinidad and Tobago | Anguilla, Aruba, British Virgin Islands, Caribbean Netherlands, Cayman Islands, Curaçao, French Guiana, Guadeloupe, Martinique, Montserrat, Puerto Rico, Saint Barthélemy, Saint Martin (French part), Sint Maarten (Dutch part), Turks and Caicos Islands, US Virgin Islands |
| **Andean South America** | 5 | Bolivia, Colombia, Ecuador, Peru, Venezuela | none |
| **Southern Cone** | 4 | Argentina, Chile, Paraguay, Uruguay | Falkland Islands (Malvinas) |

## Not in any node

No permanent population: Antarctica, Bouvet Island, British Indian Ocean Territory, French Southern Territories, Heard Island and McDonald Islands, South Georgia and the South Sandwich Islands, US Minor Outlying Islands.

## Where this differs from UN M49

- **Standalone countries.** The 19 standalone countries are taken out of their M49 groups.
- **Western Europe.** Adds Ireland (M49: Northern Europe), because the Nordic and Baltic groups are separate here.
- **Nordic Countries, Baltic States.** M49 Northern Europe is split into these two groups, Ireland and the United Kingdom.
- **Balkans.** Custom group. Takes Bulgaria and Romania from M49 Eastern Europe, and Albania, Bosnia and Herzegovina, Croatia, Greece, Montenegro, North Macedonia, Serbia and Slovenia from M49 Southern Europe. Adds Kosovo.
- **Middle East.** M49 Western Asia without Turkey, Saudi Arabia, Armenia, Azerbaijan and Georgia, plus Iran (M49: Southern Asia). Cyprus stays here because M49 puts it in Western Asia, although it is an EU member.
- **Central Asia and Caucasus.** M49 Central Asia plus Armenia, Azerbaijan and Georgia (M49: Western Asia) and Mongolia (M49: Eastern Asia). Custom choice, to avoid very small separate nodes.
- **Central America.** M49 group without Mexico.
- **Caribbean and Guianas.** M49 Caribbean plus Guyana, Suriname and French Guiana (M49: South America).
- **Andean South America, Southern Cone.** M49 South America is split into these two groups, Brazil and the Guianas. Venezuela is in the Andean group.
- **Oceania.** All M49 Oceania except Australia.
- **Taiwan.** Not listed separately by M49. Stands alone here, because trade data usually reports it separately.
- **Other East Asia.** What is left of M49 Eastern Asia after China, Japan, North Korea, South Korea, Taiwan and Mongolia: only Hong Kong and Macao.
- **Kosovo.** Not listed separately by M49. Placed in the Balkans.
- **Bermuda, Greenland, Saint Pierre and Miquelon.** M49 puts them in Northern America, which has no group here. They go with the country that administers them: United Kingdom, Nordic Countries (Denmark) and France.
- **Guernsey, Jersey, Isle of Man.** M49 puts them in Northern Europe. They go with the United Kingdom.
