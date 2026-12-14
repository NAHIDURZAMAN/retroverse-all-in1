# 17 · Neon Moto Rush

> **Level:** ⭐⭐ Intermediate · **Genre:** Lane traffic racer · **Status:** ✅ Complete

Race a motorbike down a glowing neon highway at night! Weave between cars, trucks and drivers who suddenly change lanes, dodge cones and oil slicks, grab **fuel** before your tank runs dry, and hit **nitro** to smash straight through the traffic. Ten levels, plus an endless **Free Ride** for high scores.

![Neon Moto Rush gameplay](../../assets/screenshots/17-neon-moto-rush.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets (big touch buttons appear on touch screens).

## 🎮 How to play

| Action | Keyboard | Touch |
|---|---|---|
| Steer | `←` `→` or `A` `D` | ◀ ▶ |
| Gas | `↑` or `W` | ▲ |
| Brake | `↓` or `S` | ▼ |
| Pause / resume | `P` or `Space` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Back | `Esc` | Pause → Quit |
| Sound on / off | `M` | 🔊 |

- **Cars, trucks and cones** cost a life when you hit them. You have **3 lives**, and you blink (safe) for 2 seconds after a crash.
- **Oil** makes the bike skid and slow down, but it isn't a crash.
- **Fuel** is used up by distance. Red **fuel cans** add 35%. On *Fuel Run* and *Neon Gauntlet* you must collect them!
- Blue **nitro** gives a 3-second boost. You go faster, score 1.5× points, and smash through anything in your way (+50 each).
- Every car you overtake: **+25**. Every pickup: **+50**. Finishing a level: **+500 + 200 per life left**.
- The game pauses itself when you switch tabs.

## 🏍️ Levels

| # | Name | What's new | Distance | Par |
|---|---|---|---|---|
| 1 | Warm-Up Lap | Light traffic | 1.0 km | 0:19 |
| 2 | Cone Zone | Roadwork cones | 1.2 km | 0:25 |
| 3 | Oil Slick Avenue | Oil puddles that make you skid | 1.4 km | 0:28 |
| 4 | Fuel Run | A thirsty engine: collect fuel cans or run dry | 2.0 km | 0:42 |
| 5 | Four-Lane Freeway | Four lanes, heavy traffic | 1.8 km | 0:38 |
| 6 | Truck Convoy | Long trucks | 2.0 km | 0:45 |
| 7 | Nitro Alley | Nitro everywhere: smash through traffic | 2.5 km | 0:43 |
| 8 | Blinker Boulevard | Drivers who flash their blinkers and change lanes | 2.0 km | 0:42 |
| 9 | Midnight Run | Lights out: only your headlight shows the road | 2.0 km | 0:48 |
| 10 | Neon Gauntlet | Everything at once, four lanes, thirsty engine | 3.5 km | 1:12 |

**Stars:** ★ for finishing · ★ for no crashes · ★ for beating the par time.

**Free Ride:** an endless road that gets faster, busier and thirstier the further you go (trucks join after 750 m, lane changers after 1.5 km). Your best score is saved.

## ✨ Features

- Neon look drawn entirely on the canvas: glowing lamps, rumble strips, headlight beam, nitro flames, CRT scanlines
- Traffic: cars in random colours, long trucks, lane changers with flashing blinkers, cones and oil
- **Fair traffic:** new traffic is only placed where it can never close every lane at once
- 2, 3 or 4 lanes: the road changes width per level
- A night level that really is dark: a light-cutting layer with a headlight-shaped hole
- Fuel meter with a low-fuel warning (blinking bar, red glow at the edges and beeps)
- Particles, floating points, screen shake and a crash flash (turned down when your system asks for reduced motion)
- Synthesized sounds: an engine hum that follows your speed, crashes, skids, pickups, nitro, win and game over
- Progress bar to the finish line, checkered finish line
- Keyboard, touch buttons, and screen-reader labels

## 📁 Files

```
17-neon-moto-rush/
├── index.html   HUD, the game canvas, menu / levels / intro / pause / result screens, touch buttons
├── style.css    Neon retro look, responsive 3:5 canvas, screens, level tiles, touch controls
├── game.js      Levels, classes (Sound, Input, Road, Player, Enemy, Pickup, Game), saving
└── README.md
```

Progress is saved in `localStorage` under the key `retroverse:neon-moto-rush`:
`{ version: 1, unlocked, levels: { "1": { stars, best, time }, … }, freeBest, soundOn, lastLevel }`.
A high score from the first version of the game (`nmr_highscore`) is carried over to Free Ride.

### Code overview (`game.js`)

| Class | Job |
|---|---|
| `Game` | Screens, levels and Free Ride, main loop, fair spawning, collisions, scoring, HUD, saving |
| `Player` | Bike movement (gas, brake, steering, skid, nitro) and drawing |
| `Enemy` | Cars, trucks, lane changers, cones and oil |
| `Pickup` | Fuel cans and nitro bottles |
| `Road` | Scrolling road with any number of lanes, lamps, finish line |
| `Sound` | Web Audio effects and the engine hum |
| `Input` | Keyboard and touch controls |

---

## 🧠 What this game teaches

### 1. Classes

Each kind of thing in the game is a **class** with its own data and its own `update()` and `draw()`. The `Game` class just loops over them:

```js
for (const e of this.enemies) e.update(dt, player.speed);
for (const e of this.enemies) e.draw(ctx, this.time);
```

### 2. Moving the world instead of the player

The bike stays near the bottom of the screen. Everything else moves **down** by the difference in speed:

```js
this.y += (playerSpeed - this.speed) * dt;
```

Every car is a little slower than the bike's slowest speed. So traffic always comes towards you, and there is no "hang back and wait" trick.

### 3. Looking into the future: fair spawning

Each car drives at its own speed, so the gaps between cars keep changing. Two cars that are far apart now might drive side by side in 3 seconds, and with a cone in the third lane that's a wall! Before something new appears, the game checks the next 5 seconds:

```js
const gap0 = e.y - obj.y;              // the gap between them now…
const drift = obj.speed - e.speed;     // …and how fast it changes
for (let t = 0; t <= 5; t += 0.1) {
  if (Math.abs(gap0 + drift * t) < need) { close = true; break; }
}
```

If the new thing and the things it gets close to would cover **every lane**, it doesn't appear there. `need` includes the time the bike needs to slide over one lane, so there is always a real way through.

### 4. Weighted random choices

Each level has a "mix" like `{ car: 0.5, oil: 0.3, cone: 0.2 }`. `pickWeighted()` picks one using those numbers as chances. A seeded random generator (`makeRandom`) lets the tests replay exactly the same ride.

### 5. Drawing darkness

For *Midnight Run* the game paints a nearly black layer on a second, hidden canvas. Then it uses `globalCompositeOperation = 'destination-out'` to **erase** a headlight-shaped hole, and lays that layer over the road. Taillights and pickups are drawn again on top, because they glow.

### 6. Testing a game with a robot

The tests include a **robot rider**:
1. For every lane it works out the *time* until it would hit something there (gap ÷ closing speed).
2. It checks that it has time to slide over.
3. It avoids oil, and goes for fuel when the tank is low.

It rides every level with several random seeds. The tests check that it always finishes and can earn 3 stars, and that a rider who skips the fuel cans on *Fuel Run* runs dry.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (62 checks, no console errors):

- [x] Level data, road widths for 3 and 4 lanes, stars, weighted random choices
- [x] All traffic is slower than the bike; riding slowly without steering still meets traffic
- [x] **Fair spawning:** no moment where every lane is closed, on the busiest levels and the hardest Free Ride
- [x] Gas, brake (never below the minimum speed), steering, staying on the road
- [x] Fuel used by distance; running out ends the level; fuel cans and nitro; smashing through with nitro
- [x] Oil skid, crashes, safe time after a crash, three crashes = wrecked, lane changers
- [x] The robot rider finishes every level and can win 3 stars on each; skipping fuel on Fuel Run runs dry
- [x] Keyboard and touch controls; menu → levels → intro → ride → result → next level; Esc, R, P, Space, M
- [x] Pause (controls released, clock stopped), hidden tab; Free Ride game over and high score; saving, loading, broken data, the old high score

## 💡 Ideas to extend it

- Bike selection: different bikes with their own speed, handling and fuel use
- Rain that makes the road slippery
- Police chases in Free Ride
- Tilt-to-steer on phones using the device orientation sensor

---

**Previous:** [16 · Canyon Rider](../16-canyon-rider/README.md) · **Next:** [18 · Apex Circuit](../18-apex-circuit/README.md) · [Back to the collection](../../README.md)
