import type { Board } from '@/core/board';
import { BOARD_SIZE } from '@/core/board';

type PageProps = {
  label: string;
  board: Board;
  variant: 'fleet' | 'waters';
};

const COLUMN_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

/**
 * One half of the Spread — either the Fleet page (own board) or the Waters
 * page (enemy board). Renders a 10x10 sketched grid on warm paper.
 *
 * This is the dumbest possible rendering — flat divs, no SVG washes, no
 * ships, no marks. Real watercolour treatment lands in a later slice. The
 * point of this slice is: an engine-shaped board makes it onto the page.
 */
export function Page({ label, board, variant }: PageProps) {
  const isWaters = variant === 'waters';
  const surfaceClass = isWaters
    ? 'bg-gradient-to-br from-sea-50 via-sea-200/60 to-sea-500/30'
    : 'bg-paper-50';

  return (
    <section
      aria-label={label}
      className={`relative flex flex-1 flex-col gap-3 rounded-sm p-6 ${surfaceClass}`}
    >
      <h2 className="font-hand text-2xl text-ink-soft">{label}</h2>
      <div className="grid grid-cols-[auto_1fr] gap-1">
        <div />
        <div className="grid grid-cols-10 text-center font-hand text-sm text-ink-fade">
          {COLUMN_LETTERS.map((letter) => (
            <span key={letter}>{letter}</span>
          ))}
        </div>
        <div className="grid grid-rows-10 items-center font-hand text-sm text-ink-fade">
          {Array.from({ length: BOARD_SIZE }, (_, i) => (
            <span key={i} className="text-right pr-1">
              {i + 1}
            </span>
          ))}
        </div>
        <div className="grid aspect-square grid-cols-10 grid-rows-10 gap-px border border-ink/70 bg-ink/30">
          {board.flatMap((rowCells, row) =>
            rowCells.map((_cell, col) => (
              <div
                key={`${row}-${col}`}
                data-testid="cell"
                data-row={row}
                data-col={col}
                className={`${isWaters ? 'bg-sea-50/70' : 'bg-paper-50'} transition-colors`}
              />
            )),
          )}
        </div>
      </div>
    </section>
  );
}
