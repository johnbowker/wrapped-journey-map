# Journey Map

Upload a year of flights and get an animated map: each route flies in order, countries (and US states) light up as you land, and a running tally counts the kilometres. Four styles, and a 1080p MP4 export for LinkedIn and the like.

Everything runs in the browser. Files people upload never leave their machine.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # static site in dist/, deploy anywhere (Netlify, Vercel, GitHub Pages, S3)
```

`vite.config.js` sets `base: './'`, so `dist/` works from any sub-path.

## What people can upload

| Source | How it's read |
| --- | --- |
| Any CSV | Finds the from and to columns by name (`From`, `Origin`, `Departure Airport`, `Dest`, `Arrival`…) and an optional date column. Values can be IATA codes (`AKL`), ICAO codes (`NZAA`), `Auckland (AKL)` or plain city names. |
| OpenFlights export | CSV with `Date,From,To,…`. Detected and labelled. |
| Flighty and similar flight logs | CSV with `From` and `To` columns. |
| Calendar files (.ics), such as a TripIt feed | One event per flight; the route is read from the title or description (`AKL to DXB`, `NZ1 Auckland (AKL) to London (LHR)`). Non-flight events are skipped. |
| A plain list | Lines like `Auckland to Dubai`, the fallback when a file has no recognisable columns. |

Rows are sorted by date when every row has one; otherwise file order is kept. Anything that doesn't match an airport is listed for the person to fix with a code.

The sample files in `samples/` cover each format. `samples/flighty_all_50_states_sample.csv` is a full Flighty-style export of 54 flights that lands in all 50 US states, a good test of the state highlights. The Flighty and TripIt samples follow the column names and event titles those apps commonly use; I couldn't check them against real exports, so test with a real file before launch and add column names to `FROM`, `TO` and `DATE` in `src/lib/parse.js` if needed.

## The styles

| Style | Look |
| --- | --- |
| Glass | Frosted, blurred panels over a soft moving colour field |
| Point & Click | A chunky pixel travel screen in the spirit of early-90s adventure games: rendered at quarter resolution, reduced to a 12-colour palette, the plane snaps to 16 headings |
| Golden Age | A mid-century airline poster map: cream paper grain, dashed routes, a four-engined prop liner, postmark ticks |
| Hypersonic | A neon flight-deck display: glowing routes, scanlines, a delta-wing jet with an afterburner |

All four are original designs: no other company's assets, logos or characters. Each style is one object in `src/themes/index.js`; copy one to add another.

## Video export

Uses WebCodecs to encode H.264 frame by frame into an MP4 (via `mp4-muxer`), so the video is always the right length and runs faster than real time on most machines (Chrome, Edge, Safari 16.4+, Firefox 130+). Older browsers fall back to recording the canvas in real time with MediaRecorder. Videos are silent.

## How it works

| File | Job |
| --- | --- |
| `src/lib/parse.js` | Reads CSV, .ics and plain lists into from/to/date rows |
| `src/lib/airports.js` | Matches codes, cities, nicknames ("San Fran", "NYC"), US states and countries to airports |
| `src/lib/journey.js` | Great-circle routes, where to cut the map (the meridian fewest routes cross), timing, trips (a trip ends back home), camera framing, which regions light up when |
| `src/lib/render.js` | Draws a frame at any time `t`: the wrapped world, regions, routes, pins, plane, countries list, flight card and tally |
| `src/themes/index.js` | The four styles |
| `src/lib/record.js` | MP4 export |

Every frame is a pure function of `t`, which is what makes scrubbing and exact video export work.

## Updating the airport data

`src/data/airports.json` holds the 4,000-odd airports with scheduled service from [OurAirports](https://ourairports.com/data/) (public domain). To refresh it:

```bash
npm run data      # downloads the latest airports.csv and rebuilds src/data/*.json
```

Map shapes are Natural Earth (public domain) via `world-atlas` and `us-atlas`. Fonts are from Fontsource (SIL Open Font License).

## Known limits

- Distances are great-circle, airport to airport; real flight paths run a few percent longer.
- Only US states get their own highlight; elsewhere it's the whole country.
- City names pick the largest airport in that city, with a nickname table for cities that have several (London picks LHR, New York picks JFK). People can type a code to override any match.
