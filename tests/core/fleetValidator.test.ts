import { describe, expect, it } from "vitest";
import { validateFleet } from "../../src/core/fleetValidator.ts";
import { SHIP_CLASS_SIZES } from "../../src/core/types.ts";
import type { Fleet, ShipPlacement } from "../../src/core/types.ts";

const carrier: ShipPlacement = {
  shipClass: "carrier",
  startRow: 0,
  startCol: 0,
  orientation: "horizontal",
};
const battleship: ShipPlacement = {
  shipClass: "battleship",
  startRow: 1,
  startCol: 0,
  orientation: "horizontal",
};
const cruiser: ShipPlacement = {
  shipClass: "cruiser",
  startRow: 2,
  startCol: 0,
  orientation: "horizontal",
};
const submarine: ShipPlacement = {
  shipClass: "submarine",
  startRow: 3,
  startCol: 0,
  orientation: "horizontal",
};
const destroyer: ShipPlacement = {
  shipClass: "destroyer",
  startRow: 4,
  startCol: 0,
  orientation: "horizontal",
};

const validFleet: Fleet = [carrier, battleship, cruiser, submarine, destroyer];

describe("validateFleet", () => {
  it("accepts a valid fleet of five distinct ship classes within bounds and no overlap", () => {
    expect(validateFleet(validFleet)).toEqual({ kind: "ok" });
  });

  it("rejects a fleet with fewer than five ships", () => {
    const fleet = validFleet.slice(0, 3);
    expect(validateFleet(fleet)).toEqual({ kind: "wrong-ship-count", expected: 5, actual: 3 });
  });

  it("rejects a fleet with more than five ships", () => {
    const extra: ShipPlacement = {
      shipClass: "carrier",
      startRow: 9,
      startCol: 0,
      orientation: "horizontal",
    };
    const fleet = [...validFleet, extra];
    expect(validateFleet(fleet)).toEqual({ kind: "wrong-ship-count", expected: 5, actual: 6 });
  });

  it("rejects a fleet with two ships of the same class", () => {
    const fleet: Fleet = [carrier, carrier, cruiser, submarine, destroyer];
    const result = validateFleet(fleet);
    expect(result.kind).toBe("duplicate-class");
    if (result.kind === "duplicate-class") {
      expect(result.shipClass).toBe("carrier");
    }
  });

  it("rejects a fleet that has the right count but is missing one of the required classes", () => {
    const dupCarrier: ShipPlacement = { ...carrier, startRow: 9 };
    const fleet: Fleet = [carrier, battleship, cruiser, submarine, dupCarrier];
    const result = validateFleet(fleet);
    expect(result.kind).toBe("duplicate-class");
  });

  it("rejects a ship that extends off the grid horizontally", () => {
    const offGrid: ShipPlacement = { ...carrier, startCol: 7 };
    const fleet: Fleet = [offGrid, battleship, cruiser, submarine, destroyer];
    expect(validateFleet(fleet).kind).toBe("out-of-bounds");
  });

  it("rejects a ship that extends off the grid vertically", () => {
    const offGrid: ShipPlacement = { ...carrier, startRow: 7, orientation: "vertical" };
    const fleet: Fleet = [offGrid, battleship, cruiser, submarine, destroyer];
    expect(validateFleet(fleet).kind).toBe("out-of-bounds");
  });

  it("rejects a ship whose start cell is outside the grid", () => {
    const offGrid: ShipPlacement = { ...carrier, startRow: -1 };
    const fleet: Fleet = [offGrid, battleship, cruiser, submarine, destroyer];
    expect(validateFleet(fleet).kind).toBe("out-of-bounds");
  });

  it("rejects two ships that overlap", () => {
    const overlapping: ShipPlacement = { ...battleship, startRow: 0 };
    const fleet: Fleet = [carrier, overlapping, cruiser, submarine, destroyer];
    expect(validateFleet(fleet).kind).toBe("overlap");
  });

  it("accepts two ships that touch without overlapping", () => {
    expect(validateFleet(validFleet)).toEqual({ kind: "ok" });
  });
});

describe("SHIP_CLASS_SIZES", () => {
  it("defines the classic Hasbro fleet sizes 5/4/3/3/2", () => {
    expect(SHIP_CLASS_SIZES).toEqual({
      carrier: 5,
      battleship: 4,
      cruiser: 3,
      submarine: 3,
      destroyer: 2,
    });
  });
});
