[繁體中文](./README.md) | [English](./README.en.md) | [日本語](./README.ja.md) | [Español](./README.es.md)

# VisioCortex · Cognitive & Visual Trainer PWA (v2.2)

**Live Demos:**
- GitHub Pages: https://homekt.github.io/VisioCortex/
- Vercel: https://project-z9f98.vercel.app/

A **Local-First, Zero-Backend** Progressive Web App (PWA) for cognitive and visual training with instant switching across **Traditional Chinese, English, Japanese, and Spanish**. It integrates 13 cognitive practice tasks, an interactive **Auto-Demo** mode in every module, and full offline installability, storing 100% of records and preferences in local IndexedDB.

---

## Key Features & UX
* **Multilingual Interface (`繁中 / EN / 日本語`)**: Switch languages seamlessly from the top bar across navigation, module guides, Auto-Demo narration, localized Stroop word stimuli, and built-in RSVP passages (with `Intl.Segmenter` word tokenization for Chinese and Japanese).
* **Interactive Auto-Demo Across All 13 Modules**: Each module includes a live, step-by-step animated walkthrough with real-time narration, replay, and `Esc` stop controls—never polluting IndexedDB session scores.
* **Pause, Abandon & Return Anytime**: All 13 modules support `Esc` to pause (hiding stimuli and excluding pause duration from active time), clean session abandonment, and one-click return to the dashboard.
* **Science Guides & 3-Track Analytics**: Every module features cognitive science principles, training instructions, personal bests (PB), and per-module history; the dashboard plots separate keyboard/touch/mouse trend tracks and supports idempotent JSON/CSV export and import.
* **Clinical Dark Studio & Font Scaling**: Instant Light/Dark mode toggle (including adaptive MOT canvas and Voronoi palettes) plus Normal/Large/XL UI font scaling.
* **Offline-First PWA**: Workbox precaches all static assets and consonant audio clips so cold restarts work reliably even offline.

---

## 13 Cognitive Training Modules

### Spatial & Visual Search
1. **Schulte Table**: Standard 3×3 to 9×9 grids plus 5 **Voronoi geometric variants** (circle, hexagon, octagon, diamond, organic square with 16/25/36/49 cells and center-anchored `1`).
2. **Multi-Object Tracking (MOT)**: 10 trials, elastic ball-collision physics, and a symmetric multiplicative staircase (`×1.15` / `÷1.15`) scored via the last-6-trial geometric mean speed.
3. **Trail Making Test (TMT-A / TMT-B)**: Poisson sampling combined with cross-product intersection checks guarantees 25 zero-crossing nodes and auto-pairs same-device sessions within 24h to calculate switching cost ΔT.

### Speed & Inhibition Control
4. **Stroop Test**: 48 balanced trials (16 congruent / 24 incongruent / 8 neutral) with localized color words (`RED`/`GREEN`/`BLUE`/`YELLOW`, Chinese, or Japanese), filtering timeouts and `<150ms` anticipations.
5. **Eriksen Flanker Task**: 60 balanced trials (10 per condition/direction) with frame-locked 200ms stimulus flashes.
6. **Symbol Digit Modalities Test (SDMT)**: 12 geometric SVG symbols randomly bijected to digits 1–9 per run (6 untimed practice items + 90-second timed challenge).
7. **Go / No-Go**: Respond or withhold according to the cue and track misses and false alarms.
8. **Cued Task Switching**: Alternate parity and magnitude using cues, with accuracy and switch cost.

### Working Memory & Sequence
9. **Dual N-Back**: Preloaded Web Audio consonants (`C, H, K, L, Q, R, S, T`) paired with a 3×3 visual grid; 20 scored trials enforce 6 matches and 14 non-matches per channel with partial-credit scoring.
10. **Corsi Block-Tapping Task**: Asymmetric 9-block layout with random rotation/flipping, supporting Forward and Backward modes with a 2-Strike termination rule.
11. **Rapid Serial Visual Presentation (RSVP)** Paced or full-text reading with built-in comprehension questions, custom text, and actual reading time.
12. **Visual Change Detection**: Compare two brief patterns and track hits and false alarms.

### Metacognition & Attention
13. **Attention Reset**: Practice returning to the current target search after a neutral distraction (W1 prototype; does not write to the score database).

---

## Local Development & Testing

```bash
npm install          # Install dependencies
npm run dev          # Start dev server (http://localhost:5173/)
npx vitest run       # Run all Vitest unit and integration tests
npm run build        # Type-check and build production PWA bundle
npm run preview      # Preview production offline PWA (http://localhost:4173/)
npx playwright test  # Run Playwright offline, MOT, Auto-Demo, and i18n E2E tests
```
