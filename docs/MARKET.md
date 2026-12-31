# Market for Fansout

Seen on 2026-12-31 and 2027-01-01. "Our estimate" means nobody measured it. "Second-hand" means we read it in a list or a search result and not on the seller's own page. Check those before you quote them.

## Who buys
The owner or project manager of a US water damage restoration company with 2 to 30 technicians and several jobs drying at once.

No public code counts these firms alone. The closest is NAICS 562910, remediation services, which also has asbestos, lead and soil cleanup. From [County Business Patterns 2023, US Census Bureau](https://www.census.gov/programs-surveys/cbp.html):

| Staff | Establishments |
|---|---|
| Under 5 | 2,741 |
| 5 to 9 | 1,152 |
| 10 to 19 | 938 |
| 20 to 49 | 677 |
| 50 to 99 | 216 |
| 100 and over | 102 |
| **All** | **5,826** |

Many restoration firms are filed under carpet cleaning (561740, 6,673 establishments), other building services (561790, 18,069) or other trades (238990, 42,748). We don't know how many. If half of the 2,767 remediation places with 5 to 49 staff dry buildings, and the other codes add as many again, that is about 2,800 firms (our estimate). At 5% of them and $95 a month on average, that is 140 firms and about $160,000 a year.

## What they do now
A technician visits each job every day, puts a meter on the marked spots and writes the numbers down. When a room will be down is a guess from experience. The numbers go into a drying log, on paper or in one of the programs below, mainly so that the insurer pays for the machines.

## Rivals

| Product | Price a month | What it does | Source |
|---|---|---|---|
| Wave | $299, $399 or $599. Drying logs from $399 | Estimates with AI, documents, drying logs | [buildwithwave.com/pricing](https://www.buildwithwave.com/pricing) |
| Encircle | $285 for field documentation, up to 200 jobs a year, 12-month contract. $583 with estimates | Photos, floor plans, moisture and equipment logs, reports | [getencircle.com/pricing](https://www.getencircle.com/pricing) |
| DryWorksPro | $29 field, $49 office. The page has a yearly switch, so these may be the yearly prices | Drying logs, curves and reports, English and Spanish | [dryworkspro.com](https://dryworkspro.com/) |
| FloodEx | free while in beta | Drying logs and reports | [floodex.app](https://floodex.app/) |
| Clean Claims | no price seen | Field documents and drying logs | [cleanclaims.com](https://cleanclaims.com/) |
| Albi | $60 to $100 for each user, $6,000 a year at least | Runs the whole firm | second-hand |
| DASH | from about $100 | Runs the whole firm | second-hand |
| Restoration Manager (Verisk) | from $149 | Runs the whole firm | second-hand |
| magicplan, DryLINK, DryTrack, Dri-Plan, Moisture Mapper, Renovo | not checked | Floor plans or drying logs | search results |

**Where we are better, for one group.** Firms with several open jobs that ask each morning where to send the van:
1. A likely day and a range for each spot, room and job. The home pages of Wave, Clean Claims, FloodEx and DryWorksPro don't mention a forecast. We have not used these programs, so one may have it inside.
2. It learns from the firm's own finished rooms.
3. A spot that has nearly stopped is named, with the numbers.
4. The adjuster reads why each machine day was needed, and asks by link.
5. An open score: what we said, against the day it really read dry.

**Where they are better.** Photos, floor plans by phone camera, meters over Bluetooth, estimates, invoices, Spanish, and years of use with insurers. A firm that has no job system should buy one of those first. Any of them could add a forecast, and the large ones have the readings to do it well.

## Patents to show a lawyer
Two US patents that we read on Google Patents on 2026-12-31. There may be more, and we draw no conclusion.

| Number | Owner | Status shown | What we read |
|---|---|---|---|
| [US12146707B2](https://patents.google.com/patent/US12146707B2/en) | E3 Technologies LLC, from a search result | active, priority May 11, 2020 | Drying time of a chamber from an "enthalpy evaporation evaluation value", worked out from sensible and latent energy |
| [US12044473B2](https://patents.google.com/patent/US12044473B2/en) | to be checked | active, priority May 11, 2020 | Heat needed for open and closed heating systems, from temperature differences, chamber size, a water class factor and an enthalpy evaporation model. Some claims cover the time to a target and the number of heaters |

We use only moisture readings over time, the material, the hours when somebody marked the machines as off, and the firm's own past rooms. Temperature and humidity can be typed for the report. No forecast reads them.

## Price
![Our estimate of revenue at five prices](demand.svg)

| Price a month | Of 100 firms that paste a log, how many stay | Revenue a month | Why |
|---|---|---|---|
| $29 | 34 | $986 | The price that DryWorksPro shows for its field plan. Nobody thinks long, and support costs us the same |
| $49 | 29 | $1,421 | One hour of a technician. An owner with one van pays it by card |
| **$99** | 20 | $1,980 | A third of what Wave and Encircle start at, because it does one thing beside them |
| $199 | 8 | $1,592 | Only firms with several crews. Fine for them, too much for the rest |
| $299 | 4 | $1,196 | The price of a whole job system. Then the buyer expects one |

All of these shares are our estimate. Nothing here was measured with buyers.

**Chosen:** One van at $49 for 8 new jobs in 30 days, Crew at $99 for 30, Fleet at $199 for 120. Finished jobs from an old log are free, because they make the forecasts better. 30 days free, so that several jobs run from the first reading to the last.

## Cost to serve one firm (our estimate)
| | a month |
|---|---|
| Computing and storage | $0.20 |
| Email | $0.10 |
| Card fees on $99, at about 3% plus $0.30 (check Stripe's current price) | $3.27 |
| Support, 20 minutes at $40 an hour | $13.33 |
| **Together** | **about $17** |

The limit on supply is support and trust, not computing.

## The first 100 customers
**Where they gather:** the Restoration Industry Association, state restoration groups, the events and schools where technicians take their water damage course, distributors that sell and rent drying machines, and groups for restoration owners on Facebook. Read each group's rules on selling first.

**First 10:** firms with two to five vans near you. Ask for the drying logs of ten finished jobs without names. Hide the last days, forecast them, and show the owner our error beside "the last day's drop goes on". That is also the first real test of the method.

**Message to an owner, for you to send:**

> Hi, I made a small program that reads a drying log and says which day each room will probably be down, and which spot has stalled.
>
> Could you give me the moisture readings of ten finished jobs? Names and addresses can be left out. I'll hide the last days, forecast them from the first three, and send you the errors. If guessing from the last day's drop is just as good, I'll tell you that.

**Post for a group, for you to send:**

> How do you decide on day two which job gets the machines next? I made a tool that gives a likely day and a range for each room from the readings you already take. It has a sample firm that you can open without an account. I'd like to hear where the days look wrong to you.

**Then:** 10 firms from visits, 30 from owners' groups, 20 from schools and distributors, 40 from firms that adjusters and customers ask about the report link. These numbers are a plan, not a forecast.

## What the owner must supply
- Real drying logs from three or more firms. No forecast here has been tested on real drying yet.
- By hand, because the sites refuse programs: the file "Wood Moisture Dataset and Algorithms for Wood-drying prediction" ([doi 10.17632/v8pndgcjxd.1](https://doi.org/10.17632/v8pndgcjxd.1)), and the US Forest Service paper FPL-RP-698.
- A patent lawyer's reading of the two patents above.
- A lawyer's look at the privacy page, the terms and the wording of the report. They are drafts.
- A person from the trade who reads the sign-off step and the report.
- A trademark search for "Fansout".
- A domain, hosting with a disk and backups, and an email sender.
- A Stripe account, its keys and three prices.
