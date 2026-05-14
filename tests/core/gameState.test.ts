import { describe, expect, it } from "vitest";
import { type GameEvent, initialGameState, reduce } from "../../src/core/gameState.ts";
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

const validPlayerFleet: Fleet = [carrier, battleship, cruiser, submarine, destroyer];

function runEvents(events: GameEvent[]) {
  let state = initialGameState();
  for (const event of events) {
    state = reduce(state, event);
  }
  return state;
}

describe("initialGameState", () => {
  it("starts in setup phase with empty player fleet and no winner", () => {
    const state = initialGameState();
    expect(state.phase).toBe("setup");
    expect(state.playerFleet).toEqual([]);
    expect(state.winner).toBeNull();
  });
});

describe("reduce", () => {
  describe("PlaceShip", () => {
    it("adds a ship to the player fleet during setup", () => {
      const state = reduce(initialGameState(), { type: "PlaceShip", ship: carrier });
      expect(state.playerFleet).toEqual([carrier]);
      expect(state.phase).toBe("setup");
    });

    it("replaces an existing ship of the same class rather than duplicating", () => {
      const moved: ShipPlacement = { ...carrier, startCol: 5 };
      const state = runEvents([
        { type: "PlaceShip", ship: carrier },
        { type: "PlaceShip", ship: moved },
      ]);
      expect(state.playerFleet).toEqual([moved]);
    });

    it("ignores PlaceShip events outside the setup phase", () => {
      const setupComplete = runEvents([
        ...validPlayerFleet.map((s) => ({ type: "PlaceShip", ship: s }) as const),
        { type: "ConfirmFleet", aiFleet: validPlayerFleet },
      ]);
      const after = reduce(setupComplete, { type: "PlaceShip", ship: carrier });
      expect(after).toBe(setupComplete);
    });
  });

  describe("RemoveShip", () => {
    it("removes a ship by class during setup", () => {
      const state = runEvents([
        { type: "PlaceShip", ship: carrier },
        { type: "PlaceShip", ship: battleship },
        { type: "RemoveShip", shipClass: "carrier" },
      ]);
      expect(state.playerFleet).toEqual([battleship]);
    });

    it("is a no-op when the class isn't present", () => {
      const state = runEvents([
        { type: "PlaceShip", ship: carrier },
        { type: "RemoveShip", shipClass: "destroyer" },
      ]);
      expect(state.playerFleet).toEqual([carrier]);
    });
  });

  describe("ConfirmFleet", () => {
    it("transitions to playerTurn when both fleets are valid", () => {
      const state = runEvents([
        ...validPlayerFleet.map((s) => ({ type: "PlaceShip", ship: s }) as const),
        { type: "ConfirmFleet", aiFleet: validPlayerFleet },
      ]);
      expect(state.phase).toBe("playerTurn");
      expect(state.aiFleet).toEqual(validPlayerFleet);
    });

    it("does not transition if the player fleet is invalid", () => {
      const state = runEvents([
        { type: "PlaceShip", ship: carrier },
        { type: "ConfirmFleet", aiFleet: validPlayerFleet },
      ]);
      expect(state.phase).toBe("setup");
    });

    it("does not transition if the ai fleet is invalid", () => {
      const state = runEvents([
        ...validPlayerFleet.map((s) => ({ type: "PlaceShip", ship: s }) as const),
        { type: "ConfirmFleet", aiFleet: [carrier] },
      ]);
      expect(state.phase).toBe("setup");
    });
  });
});
