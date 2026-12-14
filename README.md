# Planechase Deck App

A lightweight, mobile-first Progressive Web App (PWA) for managing a **Magic: The Gathering Planechase** planar deck in landscape orientation, designed for full offline play.

---

## Current Features

### Main Menu
- **Continue Game:** Appears automatically when a saved game exists in `localStorage`, showing the remaining card count (e.g., `Continue Game (34 / 40)`).
- **New Deck:** Builds a shuffled 40-card planar deck (**36 random Planes + 4 random Phenomena**) from the 86 OPCA cards. Prompts for confirmation before overwriting an active in-progress game.
- **Discard Pile (`N`):** Opens the Discard Pile viewer directly from the Main Menu.
- **Offline Status:** Displays background caching progress (`Caching X/86` → `Offline Ready`, or `Offline X/86` with tap-to-retry if interrupted) when served over HTTPS or `localhost`.
- **Version Indicator:** Shows the current app version (`v1.1.0`) in the bottom-right corner.

### In-Game Controls & HUD
- **Tap Right Side:** Reveals the first face-down card or advances to the next card (moving the previous card to the discard pile; automatically reshuffles the discard pile when exhausted).
- **Tap Left Side:** Steps back to the previous state using an undo history stack (works across regular planeswalks, Spatial Merging, Interplanar Tunnel, Pools of Becoming, and Stairs to Infinity).
- **Double-Tap:** Smoothly zooms in on the revealed card's lower rules-text box—dynamically scaled to fit phones and tablets without horizontal clipping—and double-taps again to zoom back out. In Spatial Merging split mode, double-tapping either side focuses and zooms that merged plane.
- **Hold (3 seconds):** Shows `"Opening Discard..."` after 400 ms and opens the Discard Pile modal as an in-game shortcut.
- **Minimal Top HUD:** Displays the remaining deck counter (`40 / 40`), active status badges (`Chaotic Aether`, `↺ CCW` / `↻ CW`), offline readiness indicator, and a 3-dot Menu button (`⋮`).
- **3D Planar Die & Roll Cost Tracker:** Floating Planar Die button with a turn roll-cost pill (`Roll: Free` → `Roll: {1}` → `Roll: {2}`…, tap to reset for the next turn) and one-tap post-roll action buttons (`Planeswalk →`, Chaos triggers).

### Card-Specific Triggers & Utilities
- **Spatial Merging:** Reveals until 2 Planes (bottoming skipped Phenomena randomly) and renders both Planes side-by-side with a `Split | Plane 1 | Plane 2` view toggle.
- **Interplanar Tunnel:** Reveals 5 Planes in a landscape picker modal (with per-card zoom preview), planeswalks to the chosen Plane, and bottoms the rest in random order.
- **Pools of Becoming:** On Chaos (or via bottom action button), reveals the top 3 planar cards so players can resolve all Chaos abilities and reorder them for the bottom of the planar deck.
- **Stairs to Infinity:** Displays a `"Draw a card"` reminder on every die roll, and on Chaos lets you peek at the top planar card and choose **Keep on Top** or **Put on Bottom**.
- **Chaotic Aether:** Activates a glowing `Chaotic Aether` HUD badge so Blank die rolls automatically resolve as **Chaos!** until players planeswalk away from a Plane.
- **Time Distortion:** Automatically flips and displays the turn-order badge (`↺ CCW` ↔ `↻ CW`).
- **On-Plane Counter Widget:** Automatically appears for **Aretopolis** (Scroll counters, alerts to planeswalk at 10, auto-increments on Chaos), **Kilnspire District** (Charge counters), **Mount Keralia** (Pressure counters), and **Naar Isle** (Flame counters).
- **Mirrored Depths:** Shows a contextual **Flip Coin** button with an animated Heads/Tails overlay.
- **Planeswalk-Away Warnings:** Displays a confirmation reminder before leaving **Sanctum of Serra**, **Norn's Dominion**, or **Mount Keralia** (when pressure counters > 0), plus a Phenomenon action cue for all 8 Phenomena.

### Discard Pile Viewer
- Displays discarded cards in reverse chronological order (`#N` down to `#1`) in a responsive scrollable grid with lazy-loaded card thumbnails.
- Closing the modal returns to whichever screen opened it (Main Menu or active play area).

### Offline & Mobile Performance
- **WebP Card Assets:** All 86 OPCA card faces are stored as `.webp` (`~38.6 MB` total) with alpha transparency preserved for rounded corners, alongside `OPCA_Cards/card_back.png`.
- **Service Worker (`sw.js`):** Pre-caches the core app shell (`CORE_CACHE`) with non-empty response checks and caches all 86 card images in the background (`CARDS_CACHE`) so the app launches and runs completely offline.
- **Bounded In-Memory Image Cache:** Preloads 4 upcoming cards ahead while keeping up to 8 decoded `Image` objects in an LRU cache to avoid mobile RAM pressure.
- **State Persistence:** Saves active cards, planar deck queue, discard pile, on-plane counters, Chaotic Aether state, turn direction, and turn roll count in `localStorage` (`planechase-deck-state-v2`, with automatic migration from `v1`) so refreshes or background tab kills preserve your match.
- **Screen Wake Lock:** Requests `navigator.wakeLock` on interaction (and re-acquires on tab focus) to help keep the screen awake at the table on supported browsers.

---

## Project Structure

- `index.html` — App shell, top HUD, card zoom stage, Main Menu, and Discard Pile modal.
- `style.css` — Landscape dark-mode layout, 90° card rotation (`#active-card`), zoom transitions, and responsive discard grid.
- `app.js` — Deck building, `localStorage` persistence, tap/double-tap/long-press handling, bounded LRU image preloading, Wake Lock, and Service Worker registration.
- `cards.js` — `ALL_CARDS` manifest of all 86 OPCA cards (`id`, `name`, `type`, `img`).
- `sw.js` — Service Worker managing `CORE_CACHE`, `CARDS_CACHE`, background precaching, and cache-first offline serving.
- `manifest.json` — PWA manifest configured for standalone landscape display.
- `planechasecards.py` — Scryfall API downloader script used to fetch OPCA card assets and regenerate `cards.js` (outputs `.png` filenames if re-run).
- `.nojekyll` — Disables Jekyll processing for static GitHub Pages deployment.
- `OPCA_Cards/` — 86 `.webp` card faces (`01`–`86`) plus `card_back.png`.

---

## Running & Deployment

- **Hosted PWA (Recommended for Mobile):** Serve over HTTPS (e.g., GitHub Pages) and open once online until the HUD reads `Offline Ready`. You can then add it to your home screen for standalone offline landscape play.
- **Local Testing:** Opening `index.html` directly via `file://` works for basic deck play (Service Worker caching and `Offline Ready` status are automatically skipped outside `https://` / `localhost`).
- **Branch Workflow:** Experimental changes are committed on `dev` and pushed to the `test` remote (`git push test dev:main`) for preview testing before merging into `main`.
