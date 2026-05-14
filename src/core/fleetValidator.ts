import {
  type Cell,
  type Fleet,
  type FleetValidationResult,
  type ShipClass,
  cellInBounds,
  shipCells,
} from "./types.ts";

const REQUIRED_FLEET_SIZE = 5;

export function validateFleet(fleet: Fleet): FleetValidationResult {
  if (fleet.length !== REQUIRED_FLEET_SIZE) {
    return { kind: "wrong-ship-count", expected: 5, actual: fleet.length };
  }

  const seenClasses = new Set<ShipClass>();
  for (const ship of fleet) {
    if (seenClasses.has(ship.shipClass)) {
      return { kind: "duplicate-class", shipClass: ship.shipClass };
    }
    seenClasses.add(ship.shipClass);
  }

  let index = 0;
  for (const ship of fleet) {
    for (const cell of shipCells(ship)) {
      if (!cellInBounds(cell)) {
        return { kind: "out-of-bounds", shipIndex: index };
      }
    }
    index++;
  }

  const cellOwner = new Map<string, number>();
  index = 0;
  for (const ship of fleet) {
    for (const cell of shipCells(ship)) {
      const key = cellKey(cell);
      const previous = cellOwner.get(key);
      if (previous !== undefined) {
        return { kind: "overlap", shipIndex: index, otherShipIndex: previous, cell };
      }
      cellOwner.set(key, index);
    }
    index++;
  }

  return { kind: "ok" };
}

function cellKey(cell: Cell): string {
  return `${cell.row},${cell.col}`;
}
