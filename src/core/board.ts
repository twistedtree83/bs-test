/**
 * Board model — pure TS, no React imports.
 *
 * CONTEXT.md: a Board is a 10×10 grid (columns A–J, rows 1–10). Each cell is
 * Water, an unhit Ship segment, a Miss marker, or a Hit marker. This file
 * pins down the size constant and the Water cell shape; ship / hit / miss
 * cells arrive when placement and applyShot land in later slices.
 */

export const BOARD_SIZE = 10;

export type Coord = { row: number; col: number };

export type Cell = { kind: 'water' };

export type Board = Cell[][];

export function createBoard(): Board {
  const board: Board = [];
  for (let row = 0; row < BOARD_SIZE; row++) {
    const cells: Cell[] = [];
    for (let col = 0; col < BOARD_SIZE; col++) {
      cells.push({ kind: 'water' });
    }
    board.push(cells);
  }
  return board;
}

export function isInBounds({ row, col }: Coord): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}
