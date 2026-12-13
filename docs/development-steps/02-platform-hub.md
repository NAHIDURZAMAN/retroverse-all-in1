# Step 2: Platform Hub (the home page)

**Goal:** build the RetroVerse home page, where every game lives.

---

## 2.1 Features

- [ ] **Welcome / header:** logo, player name and avatar (chosen locally, no account), XP bar, total score.
- [ ] **Game library:** a card for every game (thumbnail, name, category, stars earned, best score, "New" / "Locked" / "Coming soon" tag).
- [ ] **Category tabs:** Classic PC · Nokia & Java · Early Android · Classic Mini Games · All.
- [ ] **Search and sort:** by name, by most played, by stars.
- [ ] **Continue playing:** recently played games at the top.
- [ ] **Game detail panel:** description, controls, levels and stars, a Play button.
- [ ] **Opening a game:** goes to the game page. A small "← RetroVerse" button inside the game leads back.
- [ ] **Settings:** sound on/off, reduce motion, reset progress (with confirmation), export / import save data (a backup file).
- [ ] **Responsive:** phone, tablet, laptop and wide screens. Full keyboard, mouse and touch support.

## 2.2 Rules

- The hub reads the game list from `platform/catalog.js`. Adding a new game = one new line there.
- Games that aren't built yet show as **"Coming soon"**, never as fake or placeholder games.
- The hub must work from `http://localhost` and GitHub Pages, and it should still open with a double-click.

## 2.3 Done when

The hub shows the 5 finished games and the coming-soon list, every button works, it looks good on phone and PC, and the tests pass in Chrome and Firefox.

## 2.4 What you learn

Multi-page site structure, CSS Grid layouts, rendering a list from data, simple routing, `localStorage` read/write, accessible keyboard navigation.
