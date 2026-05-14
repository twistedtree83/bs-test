# PRD: Single-player illustrated Battleship game with sketchbook aesthetic

## Problem Statement

I want to play a single-player game of Battleship in my browser that doesn't look like the dozens of generic grid-on-grid implementations already on the web. Existing browser Battleship clones are visually flat: two HTML tables, coloured squares for hits and misses, and no sense of place or atmosphere. The mechanics work, but there's nothing to look at and nothing to anticipate beyond the next coordinate. I want a game that feels like a hand-drawn artefact — something I'd want to leave open between turns and come back to — while still being a fair, quick game of classic Hasbro Battleship against an AI opponent that actually plays competently.

## Solution

A single-page browser game where the entire experience lives inside a **Spread**: an illustrated open-sketchbook two-page layout. The left **Fleet page** shows my own 10×10 grid with my **illustrated ships** drawn in place; incoming enemy shots leave marks on that page. The right **Waters page** is blank ocean where I mark my guesses against a hidden enemy fleet. A binding shadow runs down the middle of the Spread.

The aesthetic is moleskine: ink linework, watercolor washes, illustrated ships rather than abstract rectangles. When I score a hit, paint blooms. When I sink an enemy ship, a **Casualty card** for that **ship class** — an illustration of the class with a watercolor wash through it — slides onto the spread and stays visible for the rest of the game as a record of losses. When the enemy sinks one of my ships, the matching illustration on my Fleet page gets the same casualty treatment.

The AI opponent plays the Classic Hasbro ruleset competently using a hunt-and-target strategy (random shots until a hit, then probe neighbours until the ship is sunk). The game is single-player, no accounts, no server: it loads, I play, I win or lose, I can start a new game. It autosaves so I can close the tab and come back to the same Spread.

## User Stories

1. As a player, I want to land on a single page that shows the Spread already laid out, so that I can start playing without navigating menus.
2. As a player, I want to see the Fleet page on the left and the Waters page on the right with a binding shadow between them, so that the metaphor of an open sketchbook reads instantly.
3. As a player, I want to place my ships on the Fleet page by clicking and dragging (or by tapping a cell and rotating), so that I can build my own opening position.
4. As a player, I want an "auto-place" button that randomly arranges a legal fleet for me, so that I can skip setup when I just want to play.
5. As a player, I want the placement UI to prevent overlaps and out-of-bounds positions visibly (the ship glows red while invalid), so that I never have to read an error message.
6. As a player, I want to rotate a ship between horizontal and vertical with a single click during placement, so that orientation doesn't slow me down.
7. As a player, I want each of the five **ship classes** (Carrier 5, Battleship 4, Cruiser 3, Submarine 3, Destroyer 2) to appear as a distinct **illustrated ship**, so that my fleet looks like a drawing rather than five rectangles.
8. As a player, I want a "Start game" button that becomes active only when all five ships are legally placed, so that I can't accidentally start with a half-set fleet.
9. As a player, I want to fire on the Waters page by clicking a cell, so that the input model matches the metaphor.
10. As a player, I want each cell I've already fired on to be visibly marked and non-clickable, so that I can't waste a turn.
11. As a player, I want a hit to be marked with an ink-and-watercolor "hit" symbol (e.g. a small smoke or fire bloom), so that hits feel different from misses.
12. As a player, I want a miss to be marked with a watercolor splash that suggests a missed shot in the water, so that the visual vocabulary of the game is consistent.
13. As a player, I want clear feedback when I sink an enemy ship — a **Casualty card** for that **ship class** slides into a stack on the spread — so that the moment of sinking is celebrated rather than just announced.
14. As a player, I want sunk enemy ships to reveal their location on the Waters page (the ship outline appears, with a watercolor wash through it), so that I can see the shape I just defeated.
15. As a player, I want my own ships on the Fleet page to receive the same casualty treatment when the enemy sinks them, so that the visual language is symmetric.
16. As a player, I want the casualty cards to accumulate on the spread over the course of the game, so that I have a visible record of losses on both sides.
17. As a player, I want the AI to take its turn automatically after mine, with a short "thinking" pause that feels deliberate but not slow, so that the game has rhythm.
18. As a player, I want the AI to play competently — not random — using a hunt-and-target strategy, so that the game is actually a challenge.
19. As a player, I want a turn indicator on the Spread that shows whose turn it is, so that I'm never confused about state.
20. As a player, I want a running tally of remaining ships on both sides somewhere on the Spread, so that I can see how close either of us is to losing.
21. As a player, I want a clear victory or defeat moment when all ships on one side are sunk, with a full-spread illustration treatment, so that the ending feels earned.
22. As a player, I want a "new game" button on the end-screen, so that I can immediately start another round.
23. As a player, I want my in-progress game to autosave to localStorage and resume on reload, so that closing the tab doesn't lose state.
24. As a player, I want a clearly-marked "abandon game" action that confirms before discarding, so that I don't accidentally lose my position.
25. As a player, I want the game to be playable on a desktop browser at standard laptop resolutions (≥1280×800), so that the Spread fits without scrolling.
26. As a player, I want keyboard input as a fallback (arrow keys to move a target cursor, space/enter to fire), so that I'm not forced to use the mouse.
27. As a player, I want the game to never freeze or block on AI moves, so that the interaction always feels responsive.
28. As a player, I want a short, low-friction tutorial overlay the first time I play (dismissable, never shown again), so that the placement mechanic isn't a guessing game.
29. As a player, I want sound to be optional and off by default, so that opening the tab in a quiet room isn't embarrassing.
30. As a player, I want the visual style to remain consistent across hit, miss, sink, victory, and defeat states — same ink linework, same watercolor palette — so that the artefact feels like one designed object.
31. As a developer maintaining this, I want the game rules to live in a pure-logic module with no DOM dependencies, so that I can unit-test the engine without spinning up a browser.
32. As a developer maintaining this, I want the AI strategy to be swappable behind a single `chooseShot(history) → cell` interface, so that I can upgrade hunt-and-target to probability-density later without touching the UI.
33. As a developer maintaining this, I want fleet placement validation to be the same code path for the player and the AI's fleet seeding, so that "legal placement" is defined once.

## Implementation Decisions

### Stack

- **Vite + React + TypeScript** (strict mode, `noUncheckedIndexedAccess: true`). SPA — no server. Deployable as static files (GitHub Pages or similar).
- **Tailwind CSS** for utility styling around the illustrated layout.
- **SVG** for the Spread and all illustrated elements (ships, casualty cards, watercolor washes, ink linework). Watercolor effects via SVG filters (turbulence + displacement maps) and/or pre-rendered watercolor textures masked into shape regions. No canvas; we want crisp scaling and stylesheet-controllable strokes.
- **Vitest** for unit tests on the pure-logic modules. **Playwright** is out of scope for v1 — visual states are reviewed manually.
- **pnpm** for package management.
- No backend, no auth, no analytics.

### Modules

Seven modules. The first four are pure logic and live in `src/lib/`. The last three are UI and live in `src/components/`.

**1. Game engine** (`src/lib/engine`) — deep module. Encapsulates Battleship rules.
- Interface (small): `createGame(playerFleet, aiFleet)`, `fireShot(state, side, cell) → { state, result }`, `winnerOf(state)`.
- Inside: grid model, ship-occupancy lookup, shot-history tracking, sink detection (a ship is sunk when every cell it occupies has been hit), win detection (every ship on one side is sunk).
- Pure: no DOM, no time, no random.

**2. Fleet placement** (`src/lib/placement`) — deep module. Used by player setup AND by AI fleet seeding.
- Interface: `validatePlacement(fleet) → ok | overlap | out-of-bounds`, `placeShip(fleet, ship, origin, orientation) → fleet`, `autoPlace(rng) → fleet`.
- The set of **ship classes** is locked to Classic Hasbro: Carrier (5), Battleship (4), Cruiser (3), Submarine (3), Destroyer (2).
- `autoPlace` accepts a seeded RNG so tests can pin a deterministic layout.

**3. AI opponent** (`src/lib/ai`) — deep module behind a tiny interface.
- Interface: `chooseShot(history, rng) → cell`. `history` is the AI's view: cells fired with their result (hit/miss/sunk-which-ship).
- Inside (v1): hunt-and-target. In "hunt" mode, fire at random unfired cells respecting parity (every 2nd cell — the shortest ship is 2). On a hit, switch to "target" mode and queue the four orthogonal neighbours; if a second hit aligns with the first, extend along that axis until a miss or the ship is sunk; then return to hunt.
- Swappable later (probability-density, neural net, etc.) without changing the caller.

**4. Persistence** (`src/lib/persistence`) — small module, tiny interface.
- Interface: `save(state) → void`, `load() → state | null`, `clear() → void`. Storage backend is localStorage; tests inject a mock storage.
- Versioned key (e.g. `bs-test5-v1`) so future schema migration doesn't silently corrupt saves.

**5. Spread view** (`src/components/Spread`) — UI. The two-page sketchbook layout.
- Composes Fleet page (left), binding shadow (centre), Waters page (right).
- Receives game state from the engine via React state/context, renders SVG.
- Owns the turn indicator and the remaining-ships tally.
- Stateless with respect to game rules — it never decides if a shot is a hit, it just renders what the engine says.

**6. Casualty cards** (`src/components/CasualtyCards`) — UI. Manages the accumulating stack of cards.
- One illustration per **ship class** with a pre-defined watercolor-wash overlay revealed when the card lands.
- Cards stack on the spread (e.g. fanned at the bottom of the binding) and persist for the rest of the game.

**7. Shot effects** (`src/components/ShotEffects`) — UI. Animation primitives.
- `<MissSplash cell={...} />`, `<HitBloom cell={...} />`, `<SinkReveal ship={...} />`. Each is a self-contained SVG element with a CSS/Motion animation. The Spread view spawns these in response to engine results.

### Architecture

- **Domain layer (`src/lib/`) is the only layer that contains game logic.** UI imports from `src/lib/`. `src/lib/` never imports from `src/components/`. This matches the orthogonality pattern from the Ralph kit's architecture guidance and makes the four pure modules trivially testable.
- **Single game-state object** owned by a root `<Game>` component that wires the engine to the UI. Engine returns `{ state, result }` from each `fireShot`; React re-renders from the new state.
- **AI runs synchronously** inside a `setTimeout` (300–600ms "thinking" delay) so the UI never freezes — but the AI itself is a pure function call. The delay is purely cosmetic.
- **Animation choreography**: when `fireShot` returns a hit, the Spread schedules `<HitBloom>` at that cell; if the result is also `sunk`, it then schedules `<SinkReveal>` and pushes a `<CasualtyCard>` onto the stack. Misses spawn `<MissSplash>` only. The engine doesn't know any of this exists.

### Data model (decision, not file paths)

A locked-down sketch of the engine's state shape — written here because the contract between the engine and the UI is load-bearing for everything else:

```
type Side = 'player' | 'ai'
type Cell = { row: 0..9, col: 0..9 }
type ShipClass = 'carrier' | 'battleship' | 'cruiser' | 'submarine' | 'destroyer'
type Ship = { class: ShipClass, cells: Cell[] }   // length determined by class
type Fleet = Ship[]                                // exactly 5 ships, one per class
type ShotResult = 'miss' | 'hit' | { sunk: ShipClass }
type SideState = { fleet: Fleet, shotsReceived: Cell[] }
type GameState = { player: SideState, ai: SideState, turn: Side, winner: Side | null }
fireShot(state, side, cell): { state: GameState, result: ShotResult }
```

This is the only place the engine surface area lives. UI components consume `result` to drive effects; they don't poke into the fleet.

### AI strategy (decision)

Hunt-and-target with parity, no probability-density (yet). Concretely:

- **Hunt mode**: pick a random cell from the set of unfired cells where `(row + col) % 2 === 0` (or `=== 1`; pick one parity at game start). This halves the search space because the shortest ship is 2 cells.
- **Target mode**: triggered by a `hit` result. Queue the 4 orthogonal neighbours of the hit cell. On the next turn, pop one and fire. If it's another hit, infer axis (horizontal vs vertical) and switch to "extend along axis" — queue only along that axis until a miss or `sunk`.
- On `sunk`, drop the target queue and return to hunt mode.

This is the v1 strategy. The interface (`chooseShot(history, rng) → cell`) is designed so a v2 strategy can replace it without touching the caller.

### Layout & resolution

- Designed for ≥1280×800. Below that, show a "best viewed on a wider screen" notice and still allow play with a scrollable spread.
- The spread is responsive within a min/max range but visually centred — the page background should look like a desk surface, not a screen.

## Testing Decisions

### What makes a good test in this project

- **Test external behaviour, not internal state.** For the engine: "after firing at every cell of a Carrier, the next `fireShot` returns `{ sunk: 'carrier' }` and `winnerOf` reports a winner if it was the last ship." Not: "the internal `hitsRecorded` array has length 5."
- **No mocks for our own code.** The engine is pure; the AI is pure given an RNG. The only system boundary we mock is `localStorage` in the persistence tests.
- **Tests describe contracts.** Each test name reads as a sentence the user-stories list could have produced.
- **Deterministic random.** Anywhere randomness appears (auto-place, AI), accept a seeded RNG and assert against a fixed seed in tests.

### Modules to test

- **Game engine** — full coverage of public functions: `createGame`, `fireShot` (miss / hit / sunk / out-of-bounds / already-fired), `winnerOf`. Plus invariants: "firing on the same cell twice never changes state on the second call", "the engine never reveals enemy fleet positions in any return value that the player UI sees".
- **Fleet placement** — `validatePlacement` (legal / overlap / off-grid / wrong ship lengths), `autoPlace` (always produces a valid fleet, deterministic under a seed).
- **AI opponent** — `chooseShot` (a) never repeats a fired cell, (b) enters target mode on a hit and prefers the 4 neighbours on the next call, (c) extends along the inferred axis after a 2-in-a-row hit, (d) returns to hunt mode after a sunk result. Each test uses a seeded RNG.
- **Persistence** — round-trip integrity (`save(s); load() === s`), version-mismatch handling (load returns null on bad/missing data rather than throwing).

### Prior art

There is no prior art in this repo — this is a greenfield project. The Ralph kit (`scripts/RALPH_PROMPT.md`) documents the testing posture: pure logic in `src/lib/`, Vitest as the test runner, red-green-refactor TDD, behaviour over implementation. Follow that posture.

### Out of test scope for v1

- UI components (Spread view, Casualty cards, Shot effects) — visual-only, covered by manual review. Playwright is out of scope for v1; reintroduce when the visual vocabulary stabilises.
- Animation timing details — animations are visual flair, not behaviour.

## Out of Scope

- **Multiplayer** of any kind. Single-player vs AI only.
- **Accounts, login, persistence across devices.** localStorage on one machine is the full persistence story.
- **Mobile / touch layouts.** Desktop ≥1280×800 only.
- **Salvo, advanced rule variants, custom grid sizes.** Classic Hasbro 10×10, five **ship classes** as defined in CONTEXT.md, one shot per turn.
- **AI difficulty selector.** One strategy (hunt-and-target with parity). v2 can add easier/harder modes.
- **Probability-density AI**, neural-net AI, anything beyond hunt-and-target. The interface is designed for it; the implementation is v2.
- **Sound design beyond an optional ambient on/off toggle.** No voice acting, no dynamic music. (If the toggle proves complicated to ship in v1, drop it — see Further Notes.)
- **Localisation.** English-only.
- **Server-side anything.** No backend, no API, no analytics, no telemetry.
- **Saving multiple games / replays / history.** One active game in localStorage at a time.
- **Accessibility audit beyond keyboard fallback.** Proper a11y pass is v2.

## Further Notes

- The visual flair is the differentiator. If forced to choose between shipping the seventh feature and polishing the sketchbook aesthetic, polish wins. The point of this project is "a Battleship game I want to look at."
- The four pure-logic modules (engine, placement, AI, persistence) are the deep modules of the project. Their interfaces are small; their implementations are non-trivial; they change rarely once correct. The UI churns; the engine doesn't. Optimise the project structure around this asymmetry.
- The sketchbook aesthetic should appear from frame 1 — even an empty Fleet page should feel like a hand-drawn 10×10 grid on paper, not a CSS table. If the v1 placement screen looks like a regular grid, the rest of the project is downstream of broken vibes.
- Audio is genuinely optional. If implementing the on/off toggle takes more than a couple of hours, drop it entirely and add it back in v2. The visual identity is the project; sound is a bonus.
- The seeded RNG decision (auto-place, AI) is load-bearing for tests. Pass an RNG explicitly everywhere randomness occurs — never call `Math.random()` from inside `src/lib/`.
- Casualty cards landing on the spread is one of the most "memorable" moments of the game. Spend animation time there.
- The PRD is the source of truth. If implementation work uncovers a contradiction (e.g. "the engine needs to know about animation timing"), stop and raise it rather than expanding the engine surface area silently.
