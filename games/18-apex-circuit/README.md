# 18 · Apex Circuit

> **Level:** ⭐⭐⭐ Advanced · **Genre:** 3D circuit racing · **Status:** ✅ Complete

Race computer drivers on a 1.7 km circuit in rolling green hills, by day or by night: a **10-event Championship** with stars, or a **Quick Race** of 3 laps against three rivals. This is the collection's first **3D** game. It's built with **Three.js**, and every car, tree, building, texture and sound is made in code: there are no image or model files. The cars use real driving physics, so braking points, throttle control and drifting all matter.

![Apex Circuit gameplay](../../assets/screenshots/18-apex-circuit.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No internet needed: Three.js (the 3D library) and the two fonts are included in `lib/` and `fonts/`. You need a browser with **WebGL** (any current Chrome, Edge, Firefox or Safari).

If the game is slow on an older laptop, open **Settings → Graphics → Low** (no shadows, lower resolution). On phones and tablets, touch buttons appear during a race.

## 🎮 How to play

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Throttle | `W` or `↑` | RT | ▲ |
| Brake (hold when stopped to reverse) | `S` or `↓` | LT | ▼ |
| Steer | `A` `D` or `←` `→` | Left stick | ◀ ▶ |
| Handbrake (drift) | `Space` | A | ⊘ |
| Switch camera (chase / hood / TV) | `C` | | 🎥 |
| Put the car back on the track | `R` | | |
| Pause | `P` or `Esc` | | ❚❚ |

The game pauses by itself when you switch tabs.

The gearbox is automatic.

- Wait for the **3-2-1-GO** start lights, then race 3 laps.
- The track has **8 checkpoints**. At each one you see a **split time** against your best lap: green means faster, red means slower.
- Stay on the tarmac. **Curbs, dirt and grass** have less grip and slow you down (the Rally Hatch copes best off-road).
- Brake in a straight line *before* a corner, then get back on the throttle at the exit.
- If you spin round, a **WRONG WAY** warning appears. `R` puts you back on the track.

## 🏆 Championship

| # | Event | Type | Laps | What's special |
|---|---|---|---|---|
| 1 | First Laps | Time trial | 2 | Learn the circuit alone |
| 2 | Club Race | Race | 2 | Your first race |
| 3 | Rally Day | Race | 2 | Everyone drives the Rally Hatch |
| 4 | Night Practice | Time trial | 2 | In the dark |
| 5 | Muscle Duel | Duel | 2 | One rival, both in Bulldog V8s |
| 6 | Back of the Grid | Race | 3 | Quicker rivals, you start last |
| 7 | Night Race | Race | 3 | Racing under the street lamps |
| 8 | Hot Lap | Time trial | 1 | One lap from a standing start |
| 9 | Pro Series | Race | 3 | Drivers who hardly make mistakes |
| 10 | Grand Prix | Race | 5 | The final |

**Stars:** ★ for finishing, then:
- **Time trial:** ★ best lap under the silver time · ★ under the gold time
- **Race:** ★ podium (top 3) · ★ win
- **Duel:** ★ beat your rival · ★ win with a lap under the gold time

Every event was balanced with a robot driver (the game's own AI at full skill): it can earn all 3 stars in every event. A human who drives clean laps of about 55 s can too.

You start each race from the grid slot shown on the event card. The rivals use the same AI: they pass on the side with the most room, follow when every line is blocked, brake earlier when they're off the racing line, and get put back on the track if they make no progress for 3 seconds.

## 🏎️ Cars

| Car | Type | What it's like |
|---|---|---|
| Vortex GT | Sports, rear-wheel drive | Balanced: sharp turn-in, predictable at the limit, quick everywhere |
| Bulldog V8 | Muscle, rear-wheel drive | Heavy, loud and very strong. The rear steps out easily: great for drifting (its rear grip was raised so it is no longer much slower than the others) |
| Rally Hatch | Hot hatch, four-wheel drive | Light, less power, but keeps its grip on grass and dirt |

Each car comes in 8 colours (**Car Select** on the menu).

**Settings:** graphics quality (high / low), time of day (day / night), speed units (km/h / mph), sound volume.

## ✨ Features

- **World:** a smooth circuit built from a spline, with curbs, run-off, guard rails and a start/finish gantry with working start lights; hills, mountains, about 1,100 trees, a city block, a grandstand with a crowd, advertising boards and street lamps
- **Day and night:** by day a sun with real-time shadows; by night a moon, stars, car headlights, glowing street lamps and lit office windows
- **Driving physics:** engine torque curves, a 5-speed automatic gearbox, weight transfer, tyre grip with slip angles, understeer and oversteer, handbrake drifts, ABS and traction control, hills that slow you down
- **AI drivers** that follow a racing line, brake for corners, overtake, avoid each other and recover if they get stuck
- **Cameras:** chase cam, hood cam and a TV-style trackside camera; the view widens and shakes a little at high speed
- **Effects:** tyre smoke and dust, skid marks that stay on the track, speed lines
- **Sound (all synthesized):** an engine whose pitch follows the revs (a V8 sounds different from a 4-cylinder), tyre screech, wind, gear shifts, crashes and countdown beeps
- **HUD:** speedometer and rev counter with gear, lap timer, last and best laps, position, live standings and a minimap
- Gamepad support

## 📁 Files

```
18-apex-circuit/
├── index.html   Canvas, HUD, menus (main, car select, settings, controls), loading, pause and results
├── style.css    Glass-panel racing look, gauges, screen transitions, responsive layout
├── game.js      All the game code (see below)
├── lib/         three.min.js (Three.js r128) and its MIT licence
├── fonts/       Orbitron and Rajdhani fonts and their Open Font Licences
└── README.md
```

Saved in `localStorage` under `retroverse:apex-circuit`:
`{ version: 1, unlocked, levels: { "1": { stars, time, lap }, … }, bestLap, settings }`.
Settings and the best lap from the first version of the game (`apex_settings`, `apex_best_lap`) are carried over.

### Code overview (`game.js`)

| Class | Job |
|---|---|
| `Game` | Loading, screens, race rules (laps, checkpoints, positions), collisions, main loop |
| `Track` | Circuit spline, racing line and speed profile, "where am I on the track?", road meshes |
| `Environment` | Sky, sun and moon, lights and shadows, fog, terrain, trees, buildings, day and night |
| `Physics` | Car physics: engine, gearbox, tyres, weight transfer, ABS and traction control |
| `Car` | One car: 3D model + physics + race progress; surfaces and guard-rail collisions |
| `AIDriver` | Follows the racing line, brakes, overtakes, recovers |
| `CameraController` | Chase, hood and TV cameras |
| `AudioManager` | Engine, tyres, wind, crashes and shifts (Web Audio) |
| `HUD` | Gauges, minimap, timing, standings, messages |
| Helpers | `Input` (keyboard and gamepad), `SmokeSystem`, `SkidMarks`, `CarModel`, `Textures` |

---

## 🧠 What this game teaches

### 1. 3D with Three.js

Every 3D program has three things: a **scene** (the world), a **camera** (where you look from) and a **renderer** (draws the scene from the camera onto the canvas). Objects are **meshes**: a shape (*geometry*) plus a look (*material*). Each frame the game moves the meshes and then calls:

```js
this.renderer.render(this.scene, this.camera);
```

### 2. A track from a few points

The whole circuit comes from just 16 `(x, z)` points. A **spline** (a smooth curve through the points) turns them into a road. The game samples it every few metres to build the road surface, the curbs and the guard rails. It also uses the samples to answer "how far along the track is this car, and how far from the middle?". That answer drives lap counting, positions, the minimap and the WRONG WAY warning.

### 3. Car physics: the "bicycle model"

Each car is simulated as one front and one rear wheel, at a fixed **120 steps per second**:

1. **Engine and gearbox:** the revs come from the wheel speed and the gear. The torque curve gives the engine force, and the gearbox shifts up near the red line.
2. **Weight transfer:** braking pushes weight onto the front tyres, and accelerating moves it to the rear. More weight means more grip.
3. **Tyres:** the angle between where a tyre points and where it moves (the *slip angle*) makes the sideways force. That force rises, peaks at about 8°, then falls. That is why a slide is hard to catch.
4. **Friction circle:** a tyre's grip is shared between braking or accelerating and turning. Too much throttle in a corner makes the rear slide out.

### 4. A computer driver

The AI looks at a point a little way ahead on the **racing line** and steers towards it (*pure pursuit*). A **speed profile** says how fast each part of the track can be taken. It is worked out from how tight each corner is, then a backwards pass adds braking zones before the corners. The AI uses exactly the same car physics as you.

### 5. Making a big 3D scene fast

1,100 trees would be 1,100 draw calls. **Instanced meshes** draw them all in one call. Buildings are merged into one geometry, smoke puffs are reused from a pool, and skid marks live in a ring buffer.

---

## ✅ Testing checklist

Automated: `npm test -- 18-apex` runs 53 checks in Chrome and Firefox (`tools/test/games/18-apex-circuit.test.js`). The file is marked `@webgl`, so the test runner starts Chrome with software WebGL for it. The checks cover:

- [x] Loads with no console errors and **without the internet** (local Three.js r128 and fonts)
- [x] The 10 events and the star rules for time trials, races and duels
- [x] Saving under `retroverse:apex-circuit`, carrying over the old `apex_*` keys, and surviving broken or out-of-range save data
- [x] The Championship screen: locked tiles, keyboard focus, `Esc` to go back
- [x] Each event sets up its own field: rivals, forced car, night, laps, grid slot; the menu restores your car and day
- [x] A race runs with valid physics for every car; a stuck rival is put back on the track
- [x] Touch buttons: throttle and steering, released on pause, shown only during a race on touch screens
- [x] Switching tabs pauses the race
- [x] A robot driver finishes the Hot Lap with the silver star; stars are saved, the next event unlocks, and the results screen and menu show the stars

Checked by hand with the robot driver (too slow for the test suite): all 10 events finished, 3 stars possible in each, and the three cars lap within a few seconds of each other (Bulldog V8 fixed).

## 💡 Ideas to extend it

- More tracks for the Championship, and a rain race
- Ghost car of your best lap
- Rain with less grip, spray and wipers
- Car upgrades and tuning (gear ratios, brake balance)
- Tilt steering for phones

---

**Previous:** [17 · Neon Moto Rush](../17-neon-moto-rush/README.md) · **Next:** [19 · Mancala](../19-mancala/README.md) · [Back to the collection](../../README.md)
