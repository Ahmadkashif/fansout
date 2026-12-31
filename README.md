# Fansout

Fansout turns the moisture readings that a crew takes every day into a likely day, with a range, for each wet room. It is a web app for US water damage restoration companies.

1. Paste an old drying log. Finished rooms teach Fansout how fast each material dries for your crew.
2. Start a job: rooms, the spots you measure, dry standards and machines.
3. Type the readings on a phone. They stay on the phone when there is no signal and are sent later.
4. See which day each room will probably be down, which spot has stalled, and where to drive tomorrow.
5. When a room reads dry, a person who measured it signs. Only then can its machines leave as "dry".
6. Send the adjuster a report as a link or a PDF: readings, curves, and why machines were there each day. They ask questions without an account.

**A forecast is a range and never a clearance.** Somebody measures every spot on the last day, because a wall that is closed while wet grows mold. Fansout doesn't say that a building is safe or free of mold.

![Open jobs with a likely day and a range for each room](docs/screenshots/jobs.png)

## Run it
With Docker: `docker compose up --build`, then open http://127.0.0.1:5242.

Without Docker, on Node 24:

```sh
npm ci
npm run build
npm start          # http://127.0.0.1:5242
```

Press "Open a sample firm" for a made-up firm with rooms in every state. `npm run seed` makes a sample account and prints how to sign in. Settings are in `.env.example`, and none is needed on your own computer.

- **Usage data:** none is sent. The scripts switch off the web framework's own reporting.
- **Health check:** `GET /api/health`.
- **Database:** one SQLite file in `DATA_DIR`. Migrations run at start, or with `npm run migrate`.
- **Email:** without `SMTP_URL`, messages wait in the outbox. Read them with `npm run outbox`.
- **Payment:** without the Stripe settings no money can be taken, and free trials don't end.

### Backup and restore
`npm run backup` writes a copy of the database while the app runs. To restore, stop the app, put the copy's contents in an empty `DATA_DIR`, and start it again. Keep copies on another machine, and try a restore before you need one.

## Tests
```sh
npm test                                # engine and API
npx playwright install chromium         # once
npm run test:e2e                        # full journey, laptop and phone, with axe
```
`PW_CHANNEL=chrome npm run test:e2e` uses an installed Chrome instead.

## How well does it work?
**We don't know yet. It has not been tested on real drying.** We found no open set of readings from flooded rooms. We built the method on made-up rooms, and results on made-up rooms say nothing about real ones, so we give no figure here.

What is ready:
- The engine is frozen. `docs/results/FROZEN.txt` has its checksum and the plan for the test, written before anyone opened the data.
- `node bench/curves.ts <file.csv>` scores it once on real drying curves. It refuses to run if the engine has changed. It compares Fansout with three simple guesses: the last drop continues, the average time of the other samples, and one curve through the sample's own readings.
- The first data for it is a set of 142 curves of wood samples, weighed in a laboratory dryer. That is real drying, but **not a wet room with machines running**.
- Inside the app, the Score page sets what was said against the day each spot really read dry, for your own rooms and beside the simple guesses. Trust that page more than any figure from us.

`node bench/rooms.ts dev` makes the rooms that we built it on. `node bench/never.ts dev` makes spots that never dry and power cuts, to set the limits for the two warnings.

## How it forecasts
Each spot follows a falling curve with an unknown speed, bend and end. The program weighs thousands of such curves by how well they explain the readings so far. The start comes from the firm's own finished spots of the same material and from other spots on the same job. The day is the middle of what is left, and around it is the likely range. How often that range holds in real rooms has not been tested. When more than about one in seven of the curves level off over the goal, the app writes "or it may not get there: look behind it" beside the day. We set that limit on made-up spots. When most of those curves don't reach the goal within three weeks, the spot is called stalled.

Hours when the machines were off don't count as drying time. Somebody marks them on the room, or answers the question that the app asks when a spot suddenly stops falling. The report lists them.

It uses only moisture readings over time, the material, the hours when the machines were marked as off, and the firm's past rooms. Temperature and humidity can be typed for the report. No forecast reads them.

## What it doesn't do
US only. No meters over Bluetooth, sensors, photos, floor plans by camera, estimates or invoices, mold work, or sizing of machines. It suggests no dry standard and quotes no industry standard: your firm types what it works to.

## How it is built
- `src/engine/`: plain TypeScript with no web code. The forecast, what it learns from other rooms, and when a spot has stalled.
- `src/product/`: jobs, rooms, the pasted log, the round, score, reports and PDFs.
- `src/server/`: accounts, workspaces, billing and mail.
- `src/app/`, `src/client/`, `src/ui/`: website and app screens.

Data and licences are in `DATA_LICENSES.md`.

## Licence

Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
