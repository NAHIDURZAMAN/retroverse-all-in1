# Step 0: Environment Setup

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

- [ ] **VS Code extensions:** Live Server (auto-reload), Prettier (formatting), ESLint (catches mistakes), Error Lens (shows errors inline).
- [ ] **Local server:** a one-command way to run the whole collection at `http://localhost:8000`:
  ```bash
  cd my-game-collection
  python3 -m http.server 8000
  ```
  Games must *also* keep working with a double-click on `index.html`. The server is only needed for the platform features.
- [x] **Git basics:** name and email set for this repo, `.gitignore` checked.
- [x] **First commit:** the 5 finished games saved as the first commit, a safe point to go back to.
- [x] **GitHub:** pushed to the public repo [NAHIDURZAMAN/retroverse-all-in1](https://github.com/NAHIDURZAMAN/retroverse-all-in1). This repo always pushes as the `NAHIDURZAMAN` account.
- [ ] **GitHub Pages:** turn it on. The collection gets a public address like `https://<your-username>.github.io/my-game-collection/`.
- [ ] **Test setup:** a small `tools/` folder with the automated browser test scripts (Chrome + Firefox headless), so every future step is tested the same way.
- [ ] **Phone testing:** open the local server from your phone on the same Wi-Fi (`http://<computer-ip>:8000`), or use the GitHub Pages link.

## 0.3 Done when

- `http://localhost:8000` opens every game.
- The repo is on GitHub with a first commit.
- The GitHub Pages link works on a PC and a phone.
- One command runs the automated tests.

## 0.4 What you learn

Git and GitHub basics, what a web server is, the difference between `file://` and `http://`, origins and `localStorage`, how GitHub Pages hosting works.
