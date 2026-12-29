# Dead Man's Split

A Wild West bluffing game for one player against four outlaw bots. Open `index.html` in any browser; there's no build step.

Each heist: secretly load a live round or a blank, aim at a rival, then hold your nerve or hit the floor. Survivors split the loot. Richest outlaw alive after 7 heists wins. Full rules are on the page.

## 3D version

`3d.html` is the same game in first person: a lamp-lit saloon table built in Three.js, your revolver in hand, outlaws who physically aim at each other, and loot you grab off the table. Drag to look; put the crosshair on an outlaw to get the "Aim?" prompt.

## Camera version (prototype)

`ar.html` opens the phone's camera and draws a 3D gloved hand holding a revolver over the live view, first-person style. Load, fire (flash, recoil, sound), duck, and grab floating 3D loot. The gun's lighting follows the room's colours. Video stays on the device. No game rules or multiplayer yet.

The hand and revolver are sculpted by `tools/sculpt.py` (needs numpy, scikit-image, fast-simplification), which writes `viewmodel.js`; the loot comes from the same script and goes to `loot.js`. Edit the shapes there and rerun it (`python3 tools/sculpt.py loot` for loot only); don't edit the generated files by hand.

## Playing with friends (multiplayer)

`ar.html` opened by itself is a practice range. Served by `server.js` it becomes the real game: 2 to 8 people in one room, each on their own phone.

### Run it from a laptop

Needs [Node.js](https://nodejs.org) 18 or newer and an internet connection.

```
npm install
npm run play
```

It prints a QR code and an `https` link that works while the window is open. The game runs on the laptop; the link is a free Cloudflare quick tunnel, because phones only allow the camera and compass on `https://` pages. The link is new each time and anyone who has it can open the game. `npm start` runs the server alone on http://localhost:7860, and `npm test` runs the tests.

### The iPad in the middle

Open the game's link on an iPad and tap "This is the iPad in the middle" (or go to `/marker`, or show `marker.png` full screen; it never changes). Lay it flat in the middle with the brightness up. At the start of a game everyone aims at it once. Any tablet or an A4 print works too, and without one you can play by tapping names.

### Run it on GitHub Codespaces (free, no card)

On the repository's page choose Code, Codespaces, Create codespace. In its terminal run `npm run online`, then in the Ports tab right-click port 7860 and set Port Visibility to Public. The terminal shows the link and a QR code. Stop the codespace afterwards to save free hours.

### Host it

The `Dockerfile` runs on any host that takes a container and allows WebSockets. Run one instance only: tables live in memory, so a restart ends games in progress.

`render.yaml` sets it up on Render's free plan: in Render choose New, Blueprint, then this repository and branch. A free service sleeps when idle and takes about a minute to wake.

- `rules.js`: the rules, with no networking or timers.
- `server.js`: tables, 4-letter codes, QR codes, the phase clock, reconnecting. Each phone is sent only what its player may know, so loads, targets and ducks can't be read early.
- `marker.js`: finds the table marker (`marker.png`) in the camera picture, on the phone.
- `sense.js`: turns the marker's shape into the player's seat, then uses the gyro to keep loot and names fixed in the room and to know who a phone is pointing at. No compass and no faces. `node test/scene.js 1.4 .45` measures it on simulated pictures (metres away, metres above the table).
- `play.js`: the phone screens, added on top of `ar.html` by the server.

The camera picture never leaves the phone. The server only receives a name, where each player sits around the marker and the player's choices.
