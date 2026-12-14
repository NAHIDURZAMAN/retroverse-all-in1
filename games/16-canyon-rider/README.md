# 16 · Canyon Rider

> **Level:** ⭐⭐⭐ Advanced · **Genre:** Physics bike trials · **Status:** ✅ Complete

Ride a dirt bike through a sunset desert canyon! The bike has real physics: springy suspension, grippy tyres, wheelies, and flips in the air. Give it gas, brake, and lean your rider forwards and backwards to keep your balance over hills, dunes, steps, boulders, rickety bridges and huge jumps across canyon gaps. Just don't land on your head.

![Canyon Rider gameplay](../../assets/screenshots/16-canyon-rider.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets (turn your phone sideways for the biggest view).

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Gas | `↑` or `W` | **Gas** (hold) |
| Brake (hold when stopped to roll backwards) | `↓` or `S` | **Brake** (hold) |
| Lean back: front wheel up, or spin backwards in the air | `←` or `A` | **Lean back** (hold) |
| Lean forward: front wheel down, or spin forwards in the air | `→` or `D` | **Lean fwd** (hold) |
| Back to the last checkpoint | `C` | **Checkpoint** |

`P` pause · `R` restart · `Esc` back · `M` sound. The game pauses itself when you switch tabs.

- If the rider's **helmet** touches the ground, or you fall into a canyon gap, you **crash** and come back at the last **checkpoint flag** (or the start).
- A full turn in the air is a **flip**: land it on your wheels for bonus points!
- Gas + lean back makes a **wheelie**. Hold it too long and you'll flip over backwards.
- Lean **forward** going up steep hills, and lean to match the slope when you land.

## 🏜️ Levels

| # | Name | What's new | Par |
|---|---|---|---|
| 1 | Sunrise Trail | Gentle hills | 0:15 |
| 2 | Dune Rollers | Rolling dunes: ease off the gas | 0:20 |
| 3 | First Jump | Gaps and kickers | 0:14 |
| 4 | Staircase | Steps up and down | 0:18 |
| 5 | Mesa Climb | Long steep climbs and descents | 0:20 |
| 6 | Rickety Bridge | Bumpy planks with small gaps | 0:15 |
| 7 | Rock Garden | Boulders everywhere | 0:20 |
| 8 | Big Air | Huge ramps and wide gaps: full speed! | 0:17 |
| 9 | Canyon Steps | Everything mixed, 2 checkpoints | 0:22 |
| 10 | Grand Canyon Run | A long final run, 3 checkpoints | 0:38 |

**Stars:** ★ for finishing · ★ for collecting all 3 gems · ★ for beating the par time.
**Score:** 1000 + 200 per gem + 150 per flip + 20 per second under par − 100 per crash (at least 100).

## ✨ Features

- A home-made 2D physics engine: a rigid frame, two sprung wheels, grip, wheelies and flips
- A wobbling suspension, spinning spoked wheels, and a rider who leans with your controls
- After a crash the rider tumbles off, then you're back at the checkpoint
- Sunset sky with parallax mesas (five times of day over the ten levels), layered canyon rock, cacti
- A live engine sound whose pitch follows the back wheel
- Dust from the tyres, sparkling gems, a progress bar with checkpoint marks
- Big touch buttons; on a phone held sideways they float over the corners of the game
- Respects "reduce motion": no screen shake, dust or sparkles

## 📁 Files

```
16-canyon-rider/
├── index.html   HUD, the game canvas and its screens, touch buttons, help
├── style.css    "Desert Dirt Bike" theme and the phone layouts
├── game.js      Track builder and levels, the physics engine, game rules, sound, drawing, input, saving
└── README.md
```

Progress is saved in `localStorage` under the key `retroverse:canyon-rider`:
`{ version: 1, unlocked, levels: { "1": { stars, best, time }, … }, soundOn, lastLevel }`.

---

## 🧠 What this game teaches

### 1. A world in metres, with y pointing up

Physics is easier to think about in real units: the wheel radius is 0.36 m and gravity is 18 m/s². The canvas uses pixels with y pointing **down**, so one transform converts everything:

```js
ctx.translate(VIEW_W / 2, VIEW_H / 2);              // the camera looks at the screen centre
ctx.scale(PIXELS_PER_METRE, -PIXELS_PER_METRE);     // metres → pixels, and flip y
ctx.translate(-camera.x, -camera.y);                // move the world under the camera
```

After that, every drawing call (the ground, the bike, the gems) uses world metres directly.

### 2. A fixed time step

Physics is very sensitive to the size of each step: big steps make springs explode and wheels sink into the ground. So the game always advances physics by exactly **1/240 of a second**, running as many steps as the time since the last frame needs:

```js
state.accumulator += frameSeconds;
while (state.accumulator >= PHYS.step) {
  tick(PHYS.step);
  state.accumulator -= PHYS.step;
}
```

A fast computer and a slow one get the **same** physics. That's also what makes the tests possible: they run the physics directly, thousands of steps in a blink.

### 3. A rigid body and springs

The bike's **frame** has a position, a velocity, an **angle** and an **angular velocity** (how fast it spins). Each **wheel** is a small ball hanging under the frame on a **spring with a damper** (the suspension):

- The spring pulls the wheel towards its anchor point. The further away, the stronger: `F = k × distance`.
- The damper resists movement, so it doesn't bounce forever: `F = c × speed`.
- The same force pulls back on the frame. Because the anchor isn't at the frame's centre, it also makes the frame **twist** (torque = `r × F`).

### 4. Impulses and friction

When a wheel sinks into the ground, we push it back out and cancel its speed *into* the ground. That change in speed is an **impulse**. Then **friction** does the important part:

```js
const slip = speedAlongGround - wheelSpin * radius;   // is the tyre sliding?
let jt = -slip / (1 / mass + radius * radius / inertia);
jt = clamp(jt, -friction * normalImpulse, friction * normalImpulse);
```

The engine only spins the back wheel. Friction stops the tyre sliding, and that is what pushes the bike forward. Because friction is limited by how hard the wheel presses on the ground, a wheel in the air spins freely, and too much gas on a steep slope spins the wheel.

### 5. Torque: wheelies and flips

Leaning adds a **torque** to the frame. With a wheel on the ground it's strong enough to lift the front wheel (a wheelie). In the air it spins the whole bike. The engine's push also twists the frame backwards a little, which is why bikes like to wheelie. While the bike is in the air the game adds up how far it turns: every full 360° when you land is a flip.

### 6. A track builder

Each level is a short program instead of a long list of points:

```js
t.flat(4).hill(14, 1.5).gem(-7, 2.6).flat(8).checkpoint()
 .rise(4, 0.6).slope(6, 1.8).gap(3, -1).slope(8, -1.4).finish();
```

Each step adds points to the ground. Hills use a cosine curve so they're smooth, and `gap()` ends the ground in a canyon wall and starts again on the other side. **Method chaining** (each call returns the builder) makes it read almost like a description.

### 7. Testing a physics game with a robot rider

How do you know every level can be finished? The tests include a tiny **robot rider**. It holds the gas up to a chosen speed, and leans to keep the bike parallel to the ground just ahead. It rides every level at three speeds. The tests check that it reaches the finish, collects all 3 gems, and beats every par time. The robot found several real problems while the levels were being designed:

- jumps that were too long for their ramps,
- boulders the bike got stuck on,
- a level with only two gems.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (53 checks, no console errors):

- [x] Level data: 10 levels, 3 gems each, checkpoints in order
- [x] Terrain: ground height, gaps, circle contacts
- [x] Physics: resting still, accelerating, wheelie, flipping over backwards, braking, reversing, leaning in the air
- [x] Crashes (helmet, canyon gap), respawning at the start or the checkpoint, the Checkpoint button
- [x] Gems, flips, stars, score
- [x] The robot rider finishes all 10 levels with all gems, within par
- [x] Keyboard and touch controls, the full menu → intro → ride → result → next level flow, saving
- [x] Pause (controls released, clock stopped), hidden tab, restart, `Esc`, `M`, loading saved data (and broken data)

## 💡 Ideas to extend it

- A ghost replay of your best run to race against
- Bike upgrades (more power, better grip) bought with gems
- A level editor using the track builder

---

**Previous:** [15 · Sudoku](../15-sudoku/README.md) · **Next:** [17 · Neon Moto Rush](../17-neon-moto-rush/README.md) · [Back to the collection](../../README.md)
