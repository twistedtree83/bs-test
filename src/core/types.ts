export const GRID_SIZE = 10;

export type ShipClass = "carrier" | "battleship" | "cruiser" | "submarine" | "destroyer";

export const SHIP_CLASS_SIZES: Readonly<Record<ShipClass, number>> = {
  carrier: 5,
  battleship: 4,
  cruiser: 3,
  submarine: 3,
  destroyer: 2,
};

export const SHIP_CLASSES: readonly ShipClass[] = [
  "carrier",
  "battleship",
  "cruiser",
  "submarine",
  "destroyer",
];

export type Orientation = "horizontal" | "vertical";

export type ShipPlacement = {
  readonly shipClass: ShipClass;
  readonly startRow: number;
  readonly startCol: number;
  readonly orientation: Orientation;
};

export type Fleet = readonly ShipPlacement[];

export type Cell = { readonly row: number; readonly col: number };

export type Side = "player" | "ai";

export type Phase = "setup" | "playerTurn" | "aiTurn" | "gameOver";

export type FleetValidationResult =
  | { readonly kind: "ok" }
  | { readonly kind: "wrong-ship-count"; readonly expected: 5; readonly actual: number }
  | { readonly kind: "duplicate-class"; readonly shipClass: ShipClass }
  | { readonly kind: "out-of-bounds"; readonly shipIndex: number }
  | {
      readonly kind: "overlap";
      readonly shipIndex: number;
      readonly otherShipIndex: number;
      readonly cell: Cell;
    };

export function shipCells(ship: ShipPlacement): Cell[] {
  const size = SHIP_CLASS_SIZES[ship.shipClass];
  const cells: Cell[] = [];
  for (let i = 0; i < size; i++) {
    const row = ship.orientation === "vertical" ? ship.startRow + i : ship.startRow;
    const col = ship.orientation === "horizontal" ? ship.startCol + i : ship.startCol;
    cells.push({ row, col });
  }
  return cells;
}

export function cellInBounds(cell: Cell): boolean {
  return cell.row >= 0 && cell.row < GRID_SIZE && cell.col >= 0 && cell.col < GRID_SIZE;
}
