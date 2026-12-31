# Data and licences

No data set is in the repository or in the product.

| What | Where | Terms | Used for |
|---|---|---|---|
| Wood Moisture Dataset and Algorithms for Wood-drying prediction, Mendeley Data | https://doi.org/10.17632/v8pndgcjxd.1 | CC BY 4.0, as its page states | Planned for the first real test, `bench/curves.ts`. **Not downloaded and not used yet** |
| County Business Patterns 2023, US Census Bureau | https://www.census.gov/programs-surveys/cbp.html | Public domain | Firm counts in `docs/MARKET.md` |

The rooms in `bench/rooms.ts` are made up by that program. The starting speeds for each material in `src/engine/dry.ts` are our own guess, and a firm's own rooms replace them.

The formula for grains per pound uses the Magnus formula for water vapor and the pressure at sea level.

## Shipped with the product
| What | Licence |
|---|---|
| Gabarito typeface | SIL Open Font License 1.1, `public/fonts/OFL.txt` |
| Packages | See `package-lock.json` |

The sample firm, its jobs, people and readings are made up in `src/product/seed.ts`. Drawings and logo were made for this product.
