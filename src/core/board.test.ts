import { describe, expect, it } from 'vitest';
import { BOARD_SIZE, createBoard, isInBounds } from './board';

describe('createBoard', () => {
  it('returns a 10x10 grid of water cells', () => {
    const board = createBoard();
    expect(board).toHaveLength(BOARD_SIZE);
    for (const row of board) {
      expect(row).toHaveLength(BOARD_SIZE);
      for (const cell of row) {
        expect(cell).toEqual({ kind: 'water' });
      }
    }
  });

  it('produces independent rows (no shared array references)', () => {
    const board = createBoard();
    // Mutating one row's cell must not bleed into other rows.
    const first = board[0];
    const second = board[1];
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    if (first && second) {
      expect(first).not.toBe(second);
    }
  });
});

describe('isInBounds', () => {
  it('accepts every cell on a 10x10 board', () => {
    for (let row = 0; row < BOARD_SIZE; row++) {
      for (let col = 0; col < BOARD_SIZE; col++) {
        expect(isInBounds({ row, col })).toBe(true);
      }
    }
  });

  it('rejects negative coordinates', () => {
    expect(isInBounds({ row: -1, col: 0 })).toBe(false);
    expect(isInBounds({ row: 0, col: -1 })).toBe(false);
  });

  it('rejects coordinates past the board edge', () => {
    expect(isInBounds({ row: BOARD_SIZE, col: 0 })).toBe(false);
    expect(isInBounds({ row: 0, col: BOARD_SIZE })).toBe(false);
    expect(isInBounds({ row: 99, col: 99 })).toBe(false);
  });
});
