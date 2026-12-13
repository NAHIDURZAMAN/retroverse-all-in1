# Step 4: Social Sharing (score cards, Share button, Stories)

**Goal:** after a game, the player can proudly share their score on social media, including straight to a **Story** on their phone.

---

## 4.1 Score card image

The game draws a picture of the result on a canvas, in the game's own style:

- Game name and logo, score, level, stars, player name, RetroVerse branding, the platform link.
- **Two sizes:** 1080×1920 (Story / Reels / Shorts) and 1200×630 (normal post / link preview).

## 4.2 How sharing works on each platform (honest version)

A website without a server can't post *by itself* to people's social accounts. But it can do all of this:

| Platform | Phone | PC |
|---|---|---|
| **Instagram** (post + **Story**) | ✅ Share button → phone share menu → Instagram → Story / Feed | Download the image, then upload it |
| **Facebook** (post + **Story**) | ✅ Share menu → Facebook → Story / Feed | ✅ Facebook share link (shares the platform link) |
| **Snapchat** (Snap + **Story**) | ✅ Share menu → Snapchat | Download the image |
| **WhatsApp** (chat + Status) | ✅ Share menu → WhatsApp | ✅ WhatsApp share link |
| **LinkedIn** | ✅ Share menu → LinkedIn | ✅ LinkedIn share link |
| **X / Telegram / Messenger** | ✅ Share menu | ✅ Share links |
| **YouTube** | ✅ via a **gameplay clip** (4.4) → YouTube Shorts | Download the clip, then upload it |
| Any app | Copy link · Download image | Copy link · Download image |

**Key facts:**
- The **phone share menu** (the Web Share API) is what makes "direct to Story" possible. The player taps Share, picks Instagram, Facebook, Snapchat or WhatsApp, then picks **Story**. It needs an `https://` page, so GitHub Pages from Step 0.
- On a **PC**, the Facebook and LinkedIn share links share the *platform link*. They can't attach the score picture, so the score goes in the text and the picture is a download.
- **YouTube doesn't accept pictures.** It accepts videos, so we offer a short gameplay video instead.
- Built-in apps like Snapchat's own share button need a developer account and an app key. That's optional, for later.

## 4.3 The Share panel

- [ ] Big **Share** button (opens the phone share menu, with the image attached).
- [ ] Individual buttons: Facebook · Instagram · LinkedIn · Snapchat · WhatsApp · YouTube · X · Copy link · Download.
- [ ] Each button only appears where it can work: no broken buttons on PC or Linux.
- [ ] Ready-made text: *"I scored 4,200 and earned ⭐⭐⭐ on Level 7 of Snake in RetroVerse! Can you beat me? <link>"*
- [ ] Link previews: when the platform link is posted, Facebook / LinkedIn / WhatsApp show a nice image and title (Open Graph tags).

## 4.4 Gameplay clips (for YouTube Shorts, Reels, TikTok)

- [ ] The game records the canvas in the background (last ~15 seconds).
- [ ] After the game: "Save clip" → a video file → Share / upload to YouTube Shorts, Instagram Reels, Facebook Reels.

## 4.5 Done when

On an Android phone and an iPhone, Share → Instagram Story / Facebook Story / Snapchat / WhatsApp Status works with the score card. On a PC, the link buttons and downloads work. No button shows that can't work on that device.

## 4.6 What you learn

Drawing images on canvas, `canvas.toBlob`, the Web Share API, share URLs, Open Graph meta tags, `MediaRecorder` video capture, feature detection.
