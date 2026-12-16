# Who Got Corned?

A one-screen backyard cornhole game you can play instantly: five bags, thirty seconds, no signup and no lobby. Pure HTML, CSS and Canvas JavaScript with zero runtime dependencies.

Planned home: **whogotcorned.pages.dev**

## Run it

```bash
npm start
```

That serves the folder at <http://localhost:5173> with the tiny zero-dependency server in `tools/serve.mjs`. Any static server works too:

```bash
python -m http.server 5173
```

ES modules need `http://`, so opening `index.html` directly from disk will not work.

## Test it

```bash
npm test
```

The physics, country, presence and passport tests use only Node's built-in test dependencies (`node:assert`).

## How a match works

- **30 second hard timer.** The round ends at zero, or as soon as all five of your bags have come to rest.
- **Five bags per side.** Board = 1 point, hole = 3 points.
- **Drag and flick.** Pull back anywhere on the canvas, or flick forward, and release. The bag follows your pull and a power ring fills, with no landing preview. Touch, pen and mouse all use Pointer Events.
- **The stranger.** A country is picked from 192 countries (UN members minus North Korea; Antarctica is not a country), with a flag image derived from its ISO code. Their skill is re-rolled every match from four hidden temperaments, so they can win or lose on their own. There is a 10% chance they leave mid-match.
- **Hidden board.** Their bags are never drawn until the result screen. If you finish early, their remaining throws resolve at the same time.
- **Passport.** Every country you beat gets a stamp in your passport, saved in `localStorage`. The result card stamps it and `passport.html` keeps the collection.
- **Win streak.** Kept in `sessionStorage` for the tab, shown in the HUD and on the result screen.
- **Online count.** A decorative pill in the header, always an odd number between 22k and 98k, refreshed every few seconds.

## Structure

```
index.html            markup and result dialog
support.html          tip-jar / Buy Me a Coffee page
passport.html         collected country stamps
css/styles.css        mobile-first paper-and-ink layout
js/config.js          world size, board geometry, physics tuning
js/physics.js         bag flight, bounce, slide, hole capture, collisions, scoring
js/render.js          canvas drawing, scaling, mini result boards
js/game.js            match loop, throwing input, timer, result wiring
js/opponent.js        country/skill roll, hidden throw schedule, leaving
js/countries.js       192 country names + ISO codes, flag helpers
js/passport.js        stamp storage in localStorage
js/passport-page.js   renders the passport page
js/presence.js        odd online-count generator + formatter
js/ui.js              HUD, toast, result screen
js/main.js            boot, online counter, resize handling
tests/run-tests.mjs   physics, data, presence and passport checks
tools/serve.mjs       dependency-free local static server
```

## Physics notes

The view is top-down, with a real height axis behind it. Each bag has `x`, `y`, `z`, `vx`, `vy` and `vz`:

- A flick sets horizontal velocity and an upward `vz` proportional to power.
- Gravity pulls `z` down; the bag bounces with restitution, then slides with friction once it lands.
- The board is a raised surface: it has its own landing height, extra friction, and solid edges for bags on the floor.
- A bag whose centre is over the hole at board height drops in for 3 points, unless it is skidding too fast.
- Bags collide with each other and can knock a resting bag into the hole.

All the feel is in `js/config.js` (`PHYSICS`), so power, lift, bounce and friction can be tuned in one place.

## Flags and fonts

Flag emoji do not render on Windows, so the UI loads small PNG flags from `flagcdn.com` and falls back to the country code if the image cannot load. The country name is always shown next to the flag. Fonts come from Google Fonts (Bricolage Grotesque and Fraunces) with system fallbacks, so the game still works offline.

## Coffee page

The footer and result screen link to `support.html`. The tip button points at <https://buymeacoffee.com/leeonjohnwc>.

## Real-player pairing

There is no backend: a match starts immediately against the stranger, so the game never waits on a network. When a pairing service exists, it belongs in front of `startMatch()` in `js/game.js`: try the service with a two-second cap, and fall through to `createOpponent()` if it does not answer. The rest of the game already runs fully offline.

## Deploying

Everything is static. Drop the folder on any static host (GitHub Pages, Cloudflare Pages, Netlify, Vercel, S3) and point the domain at it. No build step, no environment variables, no server code.
