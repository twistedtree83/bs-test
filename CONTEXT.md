# bs-test6 — Illustrated single-player Battleship

A browser-based, single-player Battleship game against an AI opponent, rendered as an open hand-drawn sketchbook. The headline feature is the hand-drawn-sketchbook aesthetic: ink linework, watercolor washes, illustrated ships drawn in place.

## Glossary

| Term | Meaning |
| --- | --- |
| **Spread** | The whole game viewport: an open-sketchbook two-page layout with a binding shadow down the centre. Everything in the game lives on the Spread. |
| **Fleet page** | The left page of the Spread. Shows the player's 10×10 grid with the player's illustrated ships drawn in place. Incoming AI shots are marked on this page. |
| **Waters page** | The right page of the Spread. Blank ocean — the player marks their guesses against the (hidden) AI fleet on this page. |
| **Ship class** | One of five classic Hasbro ship types. Carrier (5), Battleship (4), Cruiser (3), Submarine (3), Destroyer (2). |
| **Fleet** | The set of five ships of distinct ship classes a side begins the game with. |
| **Casualty card** | A small illustrated card for a ship class that slides into a stack along the Spread's gutter when that ship is sunk. The card is the illustration of that ship class with a watercolor wash drawn across it, and it stays visible for the rest of the game. |
| **Hit** | A shot that lands on a cell occupied by a ship segment. Drawn as a red ink splotch. |
| **Miss** | A shot that lands on a water cell. Drawn as a small blue watercolor circle. |
| **Sunk** | A ship whose every occupied cell has been hit. On sink, a Casualty card slides in and the ship's silhouette is revealed on the shooter's view. |
| **Phase** | The current state of the game loop: `setup`, `playerTurn`, `aiTurn`, `gameOver`. |

## Rules

Classic Hasbro Battleship.

- Two 10×10 grids, one per side.
- Each side places the standard fleet of five ship classes (5/4/3/3/2), horizontal or vertical, in-bounds, no overlaps. Diagonal placement is rejected.
- The player goes first.
- Strict alternation, one shot per turn. **No extra shot on a hit.**
- The shooter learns whether they Hit or Missed. On a Sink, the ship's class is announced and a Casualty card for that class slides into view; on the shooter's view of the opponent's board, the sunk ship's silhouette is revealed.
- First side to sink the opposing fleet wins.

## Product behaviour

### Setup phase

- The Spread is visible from frame one. The Fleet page shows the 10×10 grid empty (and looking like a hand-drawn sketchbook page, not a CSS table).
- Five ship-class illustrations begin in a tray adjacent to the Fleet page.
- The player drags ships from the tray onto the Fleet page.
- **Right-click** (desktop) or **long-press** (touch) rotates the ship under the cursor between horizontal and vertical.
- A **Shuffle** affordance randomises a legal fleet for the player.
- A **Ready** affordance commits the fleet and transitions to `playerTurn`. It is only enabled when all five ships are legally placed.
- The AI's fleet is generated at the moment the player commits Ready.

### Play phase

- The player fires by clicking any cell on the Waters page that hasn't already been targeted. Already-targeted cells are visually inert.
- A miss draws a small blue watercolor circle into the Waters page cell.
- A hit draws a red ink splotch and darkens the cell.
- After resolution, the turn passes to the AI. The AI's shot resolves after a short deliberate pause (~300–600 ms), drawing the same ink/watercolor mark onto the corresponding Fleet page cell.
- On Sink (either side):
  - A Casualty card for that ship class slides into the gutter stack.
  - If it was the player's ship, a watercolor wash bleeds across that ship's illustration on the Fleet page.
  - The ship class is announced.

### End phase

- Triggered when one side has lost all five ships.
- All surviving enemy ships on the Waters page are revealed in their final positions.
- A **Victory** or **Defeat** stamp is drawn across the Spread.
- A **Start new game** affordance resets the game and returns to setup.

### Persistence and scope

- **No persistence.** The game lives entirely in memory. Refresh = new game.
- No accounts, no leaderboards, no statistics.
- One game per session.
- No sound effects, no audio.

## Device support and accessibility

- Desktop primary, ≥1024 px viewport. Smaller viewports see a "use a larger screen" notice with a play-anyway escape hatch.
- Keyboard fallback: arrow keys to move a crosshair, Enter/Space to fire; during placement, tab through the ship tray, arrows to position, `R` (or right-click on the focused ship) to rotate, Enter to place.
- Hit and miss are distinguishable without colour (splotch vs circle, plus cell darkening on hit).
- Not screen-reader-grade. A11y is a v2 concern beyond reasonable defaults.

## Engineering

### Stack

- **Vite** for dev server and bundler.
- **TypeScript** strict (`strict: true`, `noUncheckedIndexedAccess: true`).
- **DOM + SVG only.** No React / Vue / Svelte / Solid. The hand-drawn aesthetic is built from inline SVG (paths, filters, layered washes) and CSS. A UI framework would obscure the SVG primitives we want direct control over.
- **No state management library.** A hand-written reducer + observer pattern lives inside the `gameState` module.
- **Vitest** for unit tests of the four deep modules.
- **Biome** for lint and format.
- **pnpm** for package management.

### Architecture — deep vs shallow

The codebase is split into four **deep** modules (pure TypeScript, no DOM, testable in isolation) and three **shallow** modules (DOM/SVG-bound, render-and-event glue). UI imports from the deep layer; the deep layer never imports from the shallow layer.

**Deep modules** (`src/core/`):

- **`gameState`** — single source of truth. Holds the phase (`setup` / `playerTurn` / `aiTurn` / `gameOver`), both fleets (positions + per-cell damage), and shot histories. Exposes a reducer that consumes events (`PlaceShip`, `RemoveShip`, `Shuffle`, `ConfirmFleet`, `FireShot`, `Acknowledge`) and produces the next state, plus selectors (`shipAt`, `isCellHit`, `sunkShips`, `winner`). Rarely changes once the rules are encoded.
- **`fleetValidator`** — given a proposed fleet layout, returns whether it's valid and which rule was violated. Encapsulates the geometric rules (in-bounds, no overlap, no diagonal, correct ship class sizes). Pure.
- **`fleetGenerator`** — produces a valid random fleet for a side, using an injectable RNG. Used by Shuffle and by AI setup.
- **`aiOpponent`** — given the AI's view of the player's board (its own shots fired, hits, sinks), returns the next cell to target. Hunt-and-target heuristic: random untouched cell while in hunt mode; on a hit, switch to target mode and probe adjacent cells until the ship sinks, then return to hunt. Pure + injectable RNG.

**Shallow modules** (`src/ui/`):

- **`spreadView`** — renders the SVG Spread (binding shadow, Fleet page, Waters page, ship tray during setup, Casualty card stack). Subscribes to `gameState` and re-renders on change.
- **`input`** — translates pointer events (drag, click, right-click, long-press) and keyboard events into `gameState` events. Knows about screen coordinates and grid coordinates; `gameState` only knows grid coordinates.
- **`effects`** — drives visual flair: ink splatter on hit, watercolor bleed on miss, cell darkening, Casualty card entry, watercolor wash on a sunk player ship, Victory/Defeat stamp. Subscribes to state transitions.

### Coordinate system

- Grid is 10×10 on both pages, indexed `(row, col)` with `0 <= row, col < 10`.
- Ships are stored as `{ class, startRow, startCol, orientation: 'horizontal' | 'vertical' }`. Occupied cells are derived from start + class size + orientation.

### Phases

```
setup
  └── playerTurn  (after Ready)
        └── aiTurn  (after player shot resolves)
              └── playerTurn  (after AI shot resolves)
                    └── ...
                          └── gameOver
gameOver
  └── setup  (Start new game)
```

### Folder structure

```
src/
  core/        # pure TS, zero DOM imports
    types.ts
    gameState.ts
    fleetValidator.ts
    fleetGenerator.ts
    aiOpponent.ts
  ui/          # DOM + SVG, imports from core/
    spreadView.ts
    input.ts
    effects.ts
  main.ts      # entry point
tests/
  core/        # unit tests for the four deep modules
index.html
package.json
tsconfig.json
vite.config.ts
biome.json
```

### Verify gate

`pnpm verify` runs: `biome check && tsc --noEmit && vitest run`.

Tests live in `tests/core/` and cover the four deep modules. UI is reviewed manually; Playwright is out of scope for v1.

### What MUST be tested

- Every public function exported from `src/core/`.
- Every rejection rule in `fleetValidator` (out-of-bounds, overlap, diagonal, missing class, wrong size).
- Every state transition in `gameState`.
- The AI heuristic invariants (no repeat cells, hunt → target switch on hit, sunk → return to hunt).
- `fleetGenerator` output is always valid and deterministic under a seeded RNG.

### What is exempt

- Visual-only UI (animations, watercolor washes, ink linework) — manual review.
- Glue code (one-line re-exports).
- Type-only changes (the type IS the test).

## Out of scope (v1)

- Multiplayer, accounts, networked play.
- Difficulty selector or multiple AI tiers — hunt-and-target only.
- Mobile-first responsive design — desktop primary, touch supported for placement.
- Persistence across sessions, leaderboards, statistics.
- Sound, music.
- Localisation. English only.
- Accessibility audit beyond reasonable defaults.
- Variant rules (Salvo, larger grid, extra classes).
