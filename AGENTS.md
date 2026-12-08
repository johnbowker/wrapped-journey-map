# AGENTS.md

Journey Map turns a list of flights into an animated map. It is a Vue 3 single-page app built with Vite. It runs entirely in the browser, with no backend. See `README.md` for what the app does and which file handles what.

## Setup

- Node.js 20 or later (the data script uses `import ... with { type: 'json' }` and global `fetch`).
- Install dependencies once: `npm install`

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the Vite dev server with hot reload at http://localhost:5173 |
| `npm run build` | Builds the static site into `dist/` |
| `npm run preview` | Serves `dist/` at http://localhost:4173. Run `npm run build` first |
| `npm run data` | Downloads the latest OurAirports CSV and rebuilds `src/data/airports.json` and `src/data/countries.json`. Needs network access. To use a local file instead, run `node scripts/build-data.mjs path/to/airports.csv` |

The same commands are VS Code tasks in `.vscode/tasks.json` (**Tasks: Run Task**). `build` is the default build task (⇧⌘B).

## Building

1. `npm install`
2. `npm run build`
3. Deploy the contents of `dist/` to any static host.

`vite.config.js` sets `base: './'`, so `dist/` works from any sub-path. It also raises `chunkSizeWarningLimit` to 2500 kB because the airport and map data make the main bundle about 2 MB.

## Checking a change

There is no test suite or linter. To check a change:

1. `npm run build` must finish without errors.
2. Run `npm run dev` and load the files in `samples/` (CSV, OpenFlights, plain list, .ics) to check parsing. `public/samples/sample-flights.csv` is the built-in demo.
3. For rendering changes, scrub the timeline in each of the four styles. For export changes, export an MP4.

## Conventions

- Every frame is a pure function of time `t` (`src/lib/render.js`). Keep it that way: scrubbing and video export depend on it.
- User files must never leave the browser. Don't add network calls that send user data.
- `src/data/*.json` is generated. Change `scripts/build-data.mjs` and rerun `npm run data`; don't edit the JSON by hand.
- Styles live in `src/themes/index.js`, one object per style. They must stay original designs, with no other company's assets, logos or characters.
- New CSV column names for from, to and date go in the `FROM`, `TO` and `DATE` lists in `src/lib/parse.js`.
