# Dead Man's Split

A Wild West bluffing game for one player against four outlaw bots. Open `index.html` in any browser; there's no build step.

Each heist: secretly load a live round or a blank, aim at a rival, then hold your nerve or hit the floor. Survivors split the loot. Richest outlaw alive after 7 heists wins. Full rules are on the page.

## 3D version

`3d.html` is the same game in first person: a lamp-lit saloon table built in Three.js, your revolver in hand, outlaws who physically aim at each other, and loot you grab off the table. Drag to look; put the crosshair on an outlaw to get the "Aim?" prompt.

## Camera version (prototype)

`ar.html` opens the phone's camera and draws a 3D gloved hand holding a revolver over the live view, first-person style. Load, fire (flash, recoil, sound), duck, and grab floating 3D loot. The gun's lighting follows the room's colours. Video stays on the device. No game rules or multiplayer yet.

The hand and revolver are sculpted by `tools/sculpt.py` (needs numpy, scikit-image, fast-simplification), which writes `viewmodel.js`; the loot comes from the same script and goes to `loot.js`. Edit the shapes there and rerun it (`python3 tools/sculpt.py loot` for loot only); don't edit the generated files by hand.
