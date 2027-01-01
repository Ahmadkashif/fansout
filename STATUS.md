# Status

Version 0.1, 2027-01-01. Each acceptance criterion in `docs/PRODUCT.md`, with its proof.

| # | What must be true | Proof |
|---|---|---|
| 1 | The sums are right | `tests/unit/engine.test.ts`: grains per pound and the last day's drop by hand. `tests/api/drying.test.ts`: machine days, and goals from the firm's own rule |
| 2 | It beats the simple guesses | **Not shown yet.** No real drying has been scored. The engine is frozen, and the plan and the scoring program are ready: `docs/results/FROZEN.txt`, `bench/curves.ts` |
| 3 | The range is honest | **Not shown yet,** for the same reason. The Score page counts it for a firm's own rooms |
| 4 | It never uses the future | `tests/api/drying.test.ts`, "what was said uses only what was known that day" |
| 5 | A stall is seen | `tests/unit/engine.test.ts`: a spot that stays wet is flagged and a slow one is not. `tests/api/drying.test.ts` checks the reason in numbers. A spot that levels off says so beside its day, and a sudden stop asks "Were the machines off?". How often it is right in real rooms is not known |
| 6 | On your own data | `tests/api/log.test.ts`: a row for each reading or a column for each day, and unreadable rows named. The browser journey pastes a log and types readings with the network off |
| 7 | Never a clearance | `tests/api/drying.test.ts`: a room is signed only when a person has measured every spot at its goal that day, and only then does a machine leave as "dry". The browser journey |
| 8 | The page for the adjuster | `tests/api/drying.test.ts` reads the words in the PDF; the browser journey asks and answers by link; `tests/api/share.test.ts` switches it off |
| 9 | The score is honest | Forecasts made at the time are kept apart from those worked out afterwards; `tests/api/drying.test.ts` and the browser journey |
| 10 | Works for a stranger | `tests/e2e/journey.spec.ts` at 360 px and 1280 px, with axe on every page |
| 11 | Private | `tests/api/isolation.test.ts`, every address with an id; `tests/api/share.test.ts` for the adjuster's link |

## Test results
Run on 2027-01-01 from a clean copy with a fresh install.

| Test | Result |
|---|---|
| Engine and API, `npm test` | 123 passed in 14 files |
| Browser, `npm run test:e2e` | 12 passed: 6 on a laptop, 6 on a 360 px phone |
| Accessibility, axe WCAG 2.1 AA | nothing found on any page |
| `npm audit` | 0 known problems |
| Lighthouse, phone, home page | performance 93, 98 and 97 in three runs on a busy computer, accessibility 100 |
| Lighthouse, phone, five other pages | performance 96 to 99, accessibility 100 |
| Home page weight | about 215 KB |
| Docker | image built from a clean copy and started with `docker compose up`: health check, sample, PDF, and the data still there after a restart |
| A firm with 300 jobs and 13,900 readings | list of jobs in 0.3 to 0.9 seconds, every other page in 0.6 or less, pasting 2,900 rows in about 8 |

`tests/api/drying.test.ts` goes through what a person can pick: every material, time zone, machine and reason.

## Limits

- **Not tested on real drying.** We have no readings from flooded rooms. The first planned data set is wood samples weighed in a laboratory dryer, which is not a wet room with machines running.
- No restoration firm has used it yet.
- A new firm's first forecasts start from our own rough guess for each material, so their ranges are wide.
- After something changes in a room, such as an opened wall, the day is off until a few more readings are in.
- It knows only the spots that are measured.
- The phone keeps readings without a signal only while the page stays open or was opened before. It can't open a new page without a signal.
- US only.
- Stripe and outgoing mail were tested with stand-ins, not with live accounts.
- After three readings it can hardly tell a spot with water behind it from a slow one. The warning gets better with four and five.
- A spot that dries very slowly often gets "or it may not get there" although it does get there in the end. We chose to send somebody to look too often rather than too seldom.
- Hours without machines count as no drying at all. A wall still dries a little then, so the day can come out slightly late.

## Before launch, for the owner

- [ ] Drying logs of finished jobs from three or more firms, and the open wood drying data, to run the first real test.
- [ ] A patent lawyer's reading of the two patents in `docs/MARKET.md`.
- [ ] Lawyer's review of `/privacy`, `/terms` and the wording of the report. All are drafts.
- [ ] A person from the trade who reads the sign-off step and the report.
- [ ] Trademark search for "Fansout". It is a working name.
- [ ] `AUTH_SECRET`, `APP_URL`, `CONTACT_EMAIL`, `SMTP_URL`, `MAIL_FROM`, and the Stripe keys and prices. Without the Stripe keys no money can be taken, and free trials don't end.
- [ ] A server with daily backups.
