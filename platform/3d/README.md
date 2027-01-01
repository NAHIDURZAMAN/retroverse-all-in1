# RetroVerse 3D engine

A small layer over three.js (r160, MIT, in `lib/`) for the 3D games. Everything
(textures, models, sounds) is made in code. No build step, plain scripts.
`neon-harbor/` is the reference game.

## A new game in two files

`platform/3d/<id>/index.html`:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
  <title>My Game — RetroVerse 3D</title>
  <link rel="stylesheet" href="../core.css">
</head>
<body>
  <script src="../lib/three.min.js"></script>
  <script src="../core.js"></script>
  <script src="game.js"></script>
</body>
</html>
```

`platform/3d/<id>/game.js`:

```js
'use strict';
(function () {
  const THREE = window.THREE, E3D = window.E3D;   // keeps eslint happy
  let hero, x = 0, z = 0;

  E3D.create({
    id: 'my-game',                       // save data: retroverse3d:my-game:*
    title: 'My Game',
    subtitle: 'One or two lines of story.',
    buttons: [{ id: 'jump', label: 'JUMP', keys: ['Space'] }],
    environment: { time: 10, dayLength: 600, fogFar: 500 },
    help: { keys: [['W A S D', 'Move']], touch: [['Left stick', 'Move']] },
    init(game) {                         // once, before the title screen: build the scene
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ map: E3D.textures.grass() }));
      ground.receiveShadow = true;
      hero = E3D.models.human({ shirt: 0xcc3344 });
      game.scene.add(ground, hero.group);
    },
    onStart(game) { x = z = 0; },        // every start / restart: reset state, read the save
    update(dt, game) {                   // the simulation (also run by tests, without drawing)
      const m = game.input.move;
      x -= m.x * 4 * dt;
      z += m.y * 4 * dt;
      hero.group.position.set(x, 0, z);
      hero.animate(dt, { mode: m.x || m.y ? 'run' : 'idle', speed: 4 });
      game.camera.position.set(x, 3, z - 6);   // set the camera here, not in frame()
      game.camera.lookAt(x, 1.4, z);
      game.focus.set(x, 0, z);                 // shadows follow this point
      game.hud.objective('Walk around');
    },
    selfTest(game) {                     // [{name, ok}]
      game.input.virtualMove = { x: 0, y: 1 };
      game.step(1);
      game.input.virtualMove = null;
      return [{ name: 'hero moves', ok: z > 2 }];
    },
  });
})();
```

Then add one line to `platform/3d/list.js`.

## `E3D.create(config)` → `game`

Config (only `id`, `title` are required): `subtitle`, `help {keys, touch}` (rows of
`[control, meaning]`), `buttons`, `environment`, `backHref`, `init(game)`,
`onStart(game)`, `onReset(game)` (erase your save; called by "New game"/"Restart",
followed by `onStart`), `hasSave(game)` (title shows "Continue"), `update(dt, game)`,
`frame(dt, game)` (only when drawing, e.g. minimap), `attract(seconds, game)` (camera
behind the title screen), `pauseItems(game)` → `[{label, action}]`, `selfTest(game)`.

`game`: `scene`, `camera`, `renderer`, `focus` (Vector3), `touch`, `portrait`, `time`,
`started`, `paused`, `ui`, `input`, `hud`, `audio`, `environment`, `store`, `debug`
(yours), `start()`, `newGame()`, `togglePause()`, `step(seconds)`, `setQuality('auto'|2|1|0)`.

The engine draws the title, pause (Esc / P / ⏸), restart, mute, graphics setting and
"‹ Games" link itself. `game.store.get(key, fallback)`, `.set(key, value)`, `.remove(key)`
use localStorage with the prefix `retroverse3d:<id>:`.

## Input (`game.input`)

- `move` → `{x, y}` in -1..1 (x right, y forward): WASD/arrows or the touch stick.
  Tests set `virtualMove = {x, y}` (and back to `null`).
- `buttons: [{id, label, keys: ['KeyE'], touch: false?}]`. `down(id)` is held,
  `pressed(id)` is true for one update. `press(id)` / `hold(id, true|false)` for tests.
  On touch screens every button (unless `touch: false`) appears bottom right; call
  `show([ids])` to choose which and in what order (bottom-right first). Keep it to 9 or fewer.
- `takeLook()` → pixel movement from mouse/touch drag (or pointer lock, which you may
  request yourself). `takeZoom()` wheel steps. `takeClick()` a short mouse click.
  `mouseHeld`, `mouseAim` (right button). `key(code)` raw key state.
- Keys `Escape` and `P` are reserved for pause.

## HUD (`game.hud`)

Call these as often as you like (the DOM only changes when the value does); `null` hides.
`health(v, max)`, `money(n)`, `info(text)`, `wanted(0..5, flashing)`, `clock(text)`,
`objective(text)`, `timer(text)`, `stats(text)` (ammo, speed), `prompt(text)`,
`message(text, seconds)`, `crosshair('dot'|'scope'|null)`, `flash(cssColour)`.
The crosshair marks the camera's forward line (on portrait touch screens the picture is
lifted 7%, and the crosshair moves with it). In third person, aim rays should start at the
camera, not at the character.

`menu({title, text, canvas, items: [{label, note, disabled, keep, action}], onClose, close})`
opens a panel and pauses the simulation. An item closes it first unless `keep: true`.
`closeMenu()`, `menuOpen`. In tests, click `.e3d-menu .e3d-item` elements.

`drawMinimap({base, bounds: {x0, z0, size}, x, z, heading, range, blips: [{x, z, color,
r, edge}], route: [{x, z}]})`: `base` is a canvas picture of your whole world (canvas right
= +x, down = +z). `hud.map` is the canvas element (add a click listener for a big map).

## Environment (`game.environment`)

Sky with sun, moon, stars and clouds; day/night; fog; rain; reflections; soft shadows
around `game.focus`. Fields: `time` (hours), `day`, `dayLength` (real seconds),
`night` (0..1), `rainAmount`, `fogAmount`. Options: `time`, `dayLength`, `fogFar`,
`shadowRadius`. `setWeather('clear'|'rain'|'fog')`, `clock()` → `"17:05"`.
`nightMaterial(mat, nightValue, dayValue)`: fades `emissiveIntensity` (or `opacity` for
`MeshBasicMaterial` / `mat.userData.fade`). `wetMaterial(mat)`: turns glossy in rain.
After changing `time` outside `update`, call `apply()`.

## Audio (`game.audio`)

Starts on the first tap; every call is safe before that. `shot('pistol'|'shotgun'|
'rifle'|'sniper'|'silenced', volume)`, `reload()`, `empty()`, `step(run)`, `jump()`,
`pickup()`, `cash()`, `hit()`, `crash(0..1)`, `horn()`, `door()`, `success()`, `fail()`,
continuous: `engine(on, rpm0to1, 'bike'|'sports'|…)`, `siren(0..1)`, `rain(0..1)`,
`quiet()`. `tone(freq, sec, wave, vol, slideTo)`, `burst(sec, filterHz, vol, type)`.

## Models (`E3D.models`)

All face **+z** at rotation 0; heading `h` means forward = `(sin h, cos h)`. Origin on the ground.
Add `.group` to the scene.

- `car({type: 'sedan'|'sports'|'suv'|'van'|'truck'|'taxi'|'police', color})` →
  `{group, body, length, width, height, wheelRadius, setColor(hex), getColor(), spin(metres),
  steer(radians), brake(on), siren(time, on) (police only), beam (headlight pool), dispose()}`
- `bike({color})`: same interface.
- `human({skin, shirt, pants, shoes, hair, hairStyle: 'short'|'long'|'bun'|'bald', hat, height})`
  → `{group, rig, head, setColors({...}), hold('pistol'|'shotgun'|'rifle'|'sniper'|null),
  animate(dt, {mode, speed, aim, pitch, reload: 0..1, recoil})}` with mode `idle`, `walk`,
  `run`, `crouch`, `jump`, `sit`, `ride`, `down`, `punch`. `setColors` cannot add or remove a
  hat or change the hair style: make a new figure for that.
- `weapon(kind)` → mesh.

## World helpers

- `new E3D.Colliders(cellSize)`: `box(x0, z0, x1, z1, height, tag)`, `circle(x, z, r, height)`,
  `remove(shape)`, `pushOut(pos, radius, feetY)` (moves `pos`, returns `{nx, nz, shape}` or
  `null`), `ray(origin, unitDir, max)` → distance. Tag `'rail'` blocks movement but not rays.
- `new E3D.Batch(chunkMetres)`: collect static geometry, then `build(scene)` (one mesh per
  material per chunk). `ground(mat, x0, z0, x1, z1, y, tileMetres)`, `box(mat, x, baseY, z,
  w, h, d, {tile: [u, v], top})`, `quad(mat, 4 points, normal, 4 uvs)`, `add(mat, geometry, x, z)`.
- `E3D.instances(scene, geometry, material, [{x, y, z, ry, s, color}], {noCast})`.
- `E3D.textures`: `facade(style, seed)` → `{map, glow, rough, metal}` (styles `glass teal
  bronze dark office brick stucco pastel slum metal shop`; one tile ≈ 12 × 12.8 m),
  `asphalt(lanes)`, `crosswalk()`, `pavement(colour)`, `grass()`, `sand()`, `concrete()`,
  `ground(base, [flecks], seed)`, `waterNormal()`, `glow(colour)`, `sign(text, bg, fg)`.
  `E3D.canvasTex(w, h, draw)` for your own.
- `E3D.mergeGeometries(list)`, `E3D.paint(geometry, colour)` (vertex colours), `E3D.rng(seed)`,
  `clamp`, `lerp`, `smooth`, `angleDiff`.

For flat layers above the ground use `polygonOffset` to avoid flicker.

## Testing

The engine sets `window.GAME3D = {started, start(), step(seconds), debug, game, selfTest()}`.
`step` runs `update` at 60 Hz without drawing and stops while paused or a menu is open.

```
node tools/test/three.js [id] [--shots folder] [--verbose]
```

It loads every game in `list.js` on a phone and a desktop screen, checks for page errors,
a non-blank canvas and no sideways overflow, and runs `selfTest()`.
