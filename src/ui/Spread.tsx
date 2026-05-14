import { createBoard } from '@/core/board';
import { Page } from './Page';

/**
 * The Spread — open-sketchbook layout with a Fleet page on the left, a
 * binding shadow down the middle, and a Waters page on the right.
 *
 * v0.1 slice: both boards are empty (no ships placed, no shots fired). The
 * point is to prove the layout reads as a sketchbook even before any game
 * mechanics exist.
 */
export function Spread() {
  const ownBoard = createBoard();
  const enemyBoard = createBoard();

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col items-center gap-6 px-4 py-8">
      <header className="text-center">
        <h1 className="font-hand text-5xl text-ink">Battleship</h1>
        <p className="font-body text-sm text-ink-fade">a hand-drawn sketchbook game</p>
      </header>
      <div className="relative flex w-full overflow-hidden rounded-md bg-paper-100 shadow-2xl">
        <Page label="Fleet page" board={ownBoard} variant="fleet" />
        <div
          aria-hidden="true"
          className="pointer-events-none w-6 shrink-0 bg-gradient-to-r from-paper-200 via-ink/40 to-paper-200 shadow-binding"
        />
        <Page label="Waters page" board={enemyBoard} variant="waters" />
      </div>
    </div>
  );
}
