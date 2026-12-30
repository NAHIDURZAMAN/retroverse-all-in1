# 70 · Tramline Dash

> **Level:** ⭐⭐⭐⭐ · **Genre:** Three-lane runner · **Style:** A colourful tram street in pseudo-3D · **Status:** ✅ Complete

Skate the parcels across town on a three-lane tram street. Change lanes around the trams, jump the barriers, duck under the festival banners and pick up tokens all the way to the terminus.

![Tramline Dash gameplay](../../assets/screenshots/70-tramline-dash.png)

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Change lane | `←` / `→` or `A` / `D` | Swipe sideways, tap the left or right side, or ◀ ▶ |
| Jump | `↑`, `W` or `Space` | Swipe up, tap the middle, or ▲ |
| Duck | `↓` or `S` | Swipe down, or ▼ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- You have 3 hearts. Bumping into something costs one, then you are safe for a moment.
- Trams can't be jumped or ducked. Skating into the side of one bumps you back.
- Gifts: a **magnet** collects tokens from every lane, a **bubble shield** takes one bump.

## 🗺️ Levels

| # | Name | What is new |
|---|---|---|
| 1 | Morning Round | Lanes and low barriers |
| 2 | Banner Street | Banners to duck under |
| 3 | Tram Depot | Trams |
| 4 | Market Mile | The magnet |
| 5 | Rush Hour | Trams driving towards you |
| 6 | Harbour Hill | The bubble shield |
| 7 | Lantern Walk | Evening, busier street |
| 8 | Iron Bridge | Many trams |
| 9 | Night Express | High speed |
| 10 | Last Tram Home | The longest, fastest ride |

**Stars:** ★ reach the terminus · ★ never stumble · ★ collect 3 of every 4 tokens.

Progress is saved in `localStorage` under `retroverse:tramline-dash`.

## 🧠 What this game teaches

- **Pseudo-3D:** everything is placed in metres and one function, `project()`, divides by the distance to make far things small.
- **Painter's algorithm:** objects are sorted and drawn from far to near.
- **Fair random levels:** each street is built from a seed, and one "safe lane" that moves at most one step per row guarantees there is always a way through.

## ✅ Testing

`npm test -- 70-tramline-dash` checks the rules, screens, keyboard and swipe input and saving. A robot skater also runs all 10 levels with three stars.
