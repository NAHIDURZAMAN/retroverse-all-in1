# Step 0: Environment Setup ✅

**Goal:** get every tool ready so the platform can be built, tested, published, and shared.

**Why this comes first:**
- The platform's **total score** needs all games to share one storage space (`localStorage`). This only works reliably when the games come from a web address (a local server or GitHub Pages). Opening files with a double-click (`file://`) behaves differently in Firefox and Chrome.
- **Social sharing** needs a public link (`https://…`) that people can open. GitHub Pages gives us one for free.
- The phone **Share / Story** feature only works on `https://` pages or `localhost`.

---

## 0.1 Tools check (already done on this Ubuntu machine)

| Tool | Needed for | Status |
|---|---|---|
| Git 2.43 | Version history | ✅ Installed |
| GitHub CLI (`gh`) 2.105 | Creating the repo, pushing, Pages | ✅ Installed, logged in |
| VS Code 1.150 | Writing code | ✅ Installed |
| Python 3.12 | Local web server (`python3 -m http.server`) | ✅ Installed |
| Node.js 18 + npm 9 | Test scripts, optional tools | ✅ Installed |
| Google Chrome 159 | Testing | ✅ Installed |
| Firefox 162 | Testing | ✅ Installed |
| Microsoft Edge | Testing | ❌ Missing. Optional on Linux; test it on Windows, where it comes built in |

On **Windows** you would need: Git for Windows, VS Code, Python (or Node.js), Chrome / Firefox. Edge is already there.

## 0.2 Tasks

- [x] **VS Code extensions:** Live Server (auto-reload), Prettier (formatting), ESLint (catches mistakes), Error Lens (shows errors inline). Installed, and listed in `.vscode/extensions.json` so VS Code suggests them on any computer. ESLint rules are in `eslint.config.js`. Prettier ignores `games/`, so it never reflows the hand-aligned game code.
- [x] **Local server:** `tools/serve.js`, a small server with no dependencies (works on Windows and Linux):
  ```bash
  npm run serve        # http://localhost:8000
  npm run serve:lan    # also prints the address for your phone
  ```
  (`python3 -m http.server 8000` also works.)
  Games must *also* keep working with a double-click on `index.html`. The server is only needed for the platform features.
- [x] **Git basics:** name and email set for this repo, `.gitignore` checked.
- [x] **First commit:** the 5 finished games saved as the first commit, a safe point to go back to.
- [x] **GitHub:** pushed to the public repo [NAHIDURZAMAN/retroverse-all-in1](https://github.com/NAHIDURZAMAN/retroverse-all-in1). This repo always pushes as the `NAHIDURZAMAN` account.
- [x] **GitHub Pages:** on, publishing the `main` branch at [nahidurzaman.github.io/retroverse-all-in1](https://nahidurzaman.github.io/retroverse-all-in1/). Every push updates it within a minute or two. Until the hub exists (Step 2), the home page shows the README.
- [x] **Test setup:** `npm test` serves the repo locally, opens every game with its test file in headless Chrome, Firefox and Edge (whichever are installed), and prints the results. Currently 233 checks per browser, all passing in Chrome and Firefox.
- [x] **Phone testing:** `npm run serve:lan` prints the address to open on your phone (same Wi-Fi), or use the GitHub Pages link.

## 0.3 Done when

- `http://localhost:8000` opens every game.
- The repo is on GitHub with a first commit.
- The GitHub Pages link works on a PC and a phone.
- One command runs the automated tests.

## 0.4 What you learn

Git and GitHub basics, what a web server is, the difference between `file://` and `http://`, origins and `localStorage`, how GitHub Pages hosting works.
