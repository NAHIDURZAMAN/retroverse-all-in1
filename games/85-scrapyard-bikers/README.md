# 85 · Scrapyard Bikers

> **Level:** ⭐⭐⭐⭐ · **Genre:** Motorbike race with shoving · **Style:** Pseudo-3D, rust and hazard stripes · **Status:** ✅ Complete

Ten races on junk-built bikes. Weave past oil drums, lean into long bends, and shove rival riders off their saddles into the scrap (they always get up again).

![Scrapyard Bikers gameplay](../../assets/screenshots/85-scrapyard-bikers.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Steer | `←` `→` or `A` `D` | ◀ ▶, or move the mouse / a finger |
| Brake | `↓` or `S` | ▼ |
| Shove the rider beside you | `Space` | ✋, a click or a quick tap |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- The throttle is always open.
- A shove costs a rider balance. Shove again quickly and they are off; tough riders take three.
- A **!** over a rider means a shove is coming: strike first or swerve away.
- Drums and tyre stacks cost speed and balance, oil makes you wander, and the scrap beside the road is slow.
- The small arrows at the bottom show riders just behind you.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Back Lot | The throttle is always open. Steer, and shove riders who are beside you. Two quick shoves knock one off. |
| 2 | Tin Alley | Oil drums and tyre stacks lie on the road. Go round them. |
| 3 | Dust Bowl | Long bends push you outwards. Lean into them early. |
| 4 | Crane Hill | Over the heaps and down again. Watch for what hides behind a crest. |
| 5 | Night Run | Headlamps only. The junk comes up fast. |
| 6 | Wet Breakers | More oil slicks in the wet. They make your bike wander. |
| 7 | Iron Gorge | These riders hit back. Watch for the ! over their heads. |
| 8 | Frost Flats | A long, cold race with a tough pack. |
| 9 | The Corkscrew | Bend after bend in the dark. |
| 10 | King of the Heap | The whole yard wants your crown. Ride hard and hit first. |

**Stars:** ★ finish in the first three · ★ win · ★ knock off the number of riders shown.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
85-scrapyard-bikers/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:scrapyard-bikers`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. False 3D from flat shapes

The road is a list of short pieces. Each is projected with `scale = depth / distance` and drawn as a trapezium, near to far.

### 2. Curves and hills

A bend adds a growing sideways offset to the pieces ahead. Hills raise them, and remembering the highest line drawn so far hides what lies behind a crest.

### 3. Sprites in depth order

Riders and junk are collected, sorted from far to near and clipped against the crest in front of them.

### 4. A rubber band

Rivals far ahead slow a little and riders far behind speed up, so there is always somebody to fight.

---

## ✅ Testing

Automated checks run in real Chrome (`npm test -- 85-scrapyard-bikers`): steering, bends, junk, shoving both ways, stars, screens and saving. A **robot player** rides all 10 races with several random seeds to prove each can be won with three stars.

## 💡 Ideas to extend it

- A garage to upgrade the bike between races
- Weather that changes the grip

---

**Previous:** [84 · Spot Kick Hero](../84-spot-kick-hero/README.md) · [Back to the collection](../../README.md)
