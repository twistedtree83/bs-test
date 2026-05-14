# bs-test6 — Battleship with Visual Flair

A browser-based, single-player Battleship game against an AI opponent, built to use motion and audio polish as the headline feature.

## Glossary

| Term | Meaning |
| --- | --- |
| **Fleet** | The set of ships a side begins the game with: one Carrier (5), one Battleship (4), one Cruiser (3), one Submarine (3), one Destroyer (2). |
| **Board** | A 10×10 grid (columns A–J, rows 1–10) belonging to one side. Each cell is either Water, an unhit Ship segment, a Miss marker, or a Hit marker. |
| **Own Board** | The player's board, visible to the player with all ship positions revealed. |
| **Enemy Waters** | The AI's board as seen by the player — only Hits, Misses, and silhouettes of sunk ships are visible. |
| **Placement** | The pre-game phase in which the player drags ships onto Own Board. Ships may touch but may not overlap and must stay axis-aligned (no diagonals). |
| **Shot** | A targeting action on one cell of the opponent's board, resolving to Miss, Hit, or Hit-and-Sink. |
| **Sink** | A ship's final unhit segment becoming a Hit; triggers a "You sunk my X!" announcement and reveals the ship's silhouette on Enemy Waters. |
| **Phase** | The current state of the game loop: `start`, `placement`, `player-turn`, `animating-player-shot`, `ai-turn`, `animating-ai-shot`, `game-over`. |
| **Difficulty** | A pre-game selection — Easy, Medium, or Hard — choosing which AI strategy plays. Locked once placement begins. |
| **AI strategy** | One of three opponent algorithms: Random (uniform random over unfired cells); Hunt-Target (random hunt on a parity checkerboard until a hit, then probes neighbours until the ship is sunk); Probability-Density (maintains a heat-map of where remaining ships could still fit and fires at the hottest cell). |

## Rules

Classic Milton-Bradley Battleship.

- Two boards, 10×10 each.
- Each side places the standard fleet (5/4/3/3/2) — axis-aligned, no overlap, touching allowed.
- Player always shoots first.
- Turns alternate; one shot per turn. The shooter learns whether they Hit or Missed; on a Sink, the ship's type is announced and its silhouette is revealed on the shooter's view of the opponent's board.
- First side to sink the opponent's full fleet wins.

## Product behaviour

### Start screen

- Title, "Play" button, difficulty selector (default **Easy**), "How to play" button, mute toggle.
- If an unfinished game exists in `localStorage`, a "Resume" button appears alongside "New Game".

### Placement

- Drag-and-drop ships from a tray onto Own Board (`@dnd-kit/core`).
- Press `R` (or click a rotate button) while dragging to flip orientation.
- A "Randomize" button auto-places remaining ships.
- "Ready" enables once all five ships are placed.
- AI places its fleet uniform-randomly with no overlap (touching allowed).

### Play

- Mute toggle and gear icon always visible top-right. Gear menu: Restart game / Main menu / Close — destructive options confirm first.
- Difficulty is locked during play.
- A whose-turn banner reads "Your turn" or "Enemy targeting…".
- Player fires by clicking a cell on Enemy Waters or by moving a crosshair with arrow keys + Enter.
- On AI turn, an ~800 ms "Enemy targeting…" pause precedes the shot.
- Hit ⇒ "Hit!"; not the ship type. Sink ⇒ ship type announced + silhouette revealed.
- Fleet-status panels on both sides show which ships remain afloat.
- Animations are not skippable. Reduced-motion mode replaces them with static flashes/fades.

### End of game

- 3-second victory or defeat sequence (survivors zoom-in / flagship slow-mo).
- Both boards fully revealed; AI's surviving ships intact, sunk ships half-submerged.
- Shots, hits, and accuracy shown.
- Buttons: **Play again** (re-place fleet, re-randomise AI) and **Main menu**.

### Onboarding

- Static "How to play" modal reachable from the start screen at any time.
- Inline ghost-text hints during the first game only — "Press R to rotate", "Drag a ship here", "Click an enemy cell to fire". Suppressed afterwards via a `bs.seenIntro` flag.

## Visual flair

Stylized 2D, slight isometric tilt. Six effects:

1. **Continuously animated water** under both boards — gradient swell + subtle SVG ripple.
2. **Miss splash** — water-column burst + expanding ripple at the cell (~400 ms).
3. **Hit explosion** — fireball + smoke + screen-shake (~600 ms).
4. **Sink animation** — ship tilts, slides under, bubble trail (~1200 ms).
5. **Turn-reveal pause** — incoming-shot arc trail (~500 ms).
6. **Victory/defeat sequence** (~3 s).

Rendered with DOM + SVG + Framer Motion. No Canvas or WebGL.

## Audio

- SFX: ship-drop, splash, explosion, sink, victory sting, defeat sting.
- Ambient ocean loop under the game.
- Muted by default; unmutes on first user gesture (browser autoplay compliance).
- Howler.js for playback and seamless loop handling.

## Persistence

Single `localStorage` key `bs.state`:

```ts
{
  settings: { muted: boolean, difficulty: 'easy' | 'medium' | 'hard', seenIntro: boolean },
  game?: SerializedGameState  // absent if no in-progress game
}
```

`SerializedGameState` round-trips through `core/serialize.ts`.

## Device support and accessibility

- Desktop only — ≥1024 px viewport. Smaller screens see a "use a larger screen" notice with a "play anyway" escape hatch.
- `prefers-reduced-motion`: animations replaced with static flashes/fades; no screen-shake.
- Full keyboard play — tab through ship tray, arrows to position, `R` to rotate, Enter to place; arrow crosshair + Enter to fire.
- Hit and miss states distinguishable without colour (shape too — splash dot vs cross).
- Not screen-reader-grade.

## Engineering

### Stack

- Vite + React 18 + TypeScript (strict).
- Tailwind CSS with a custom naval palette.
- Framer Motion for animation.
- Zustand for the React-facing store.
- `@dnd-kit/core` for placement drag-and-drop.
- Howler.js for audio.
- Vitest + @testing-library/react for tests.
- Biome for lint and format.

### Architecture

- **`src/core/`** — pure TypeScript, zero React imports. Owns:
  - Board and ship models.
  - Placement validation (no overlap, axis-aligned, in bounds).
  - `applyShot(board, coord) → { result, newBoard }`.
  - Three AI strategies (`random`, `huntTarget`, `probabilityDensity`).
  - Win-condition check.
  - Serialize/deserialize for localStorage.
- **`src/store/`** — Zustand store wrapping core; holds the phase enum and exposes actions.
- **`src/ui/`** — React components, animations, sound triggers.

### Phases

```
start
  └── placement
        └── player-turn
              └── animating-player-shot
                    └── (ai-turn | game-over)
                          └── animating-ai-shot
                                └── (player-turn | game-over)
game-over
  └── (placement | start)
```

### Verify gate

`pnpm verify` runs: `tsc --noEmit && vitest run && biome check`.

Tests:
- Unit (core): placement validation; applyShot for all result types; each AI strategy's behaviour on canned boards; win check; serialize round-trip.
- Integration (~5 flows): drag-and-drop a ship with rotation; fire a hit; fire a miss; sink a ship sees the silhouette; game-over screen appears.
- No Playwright.
