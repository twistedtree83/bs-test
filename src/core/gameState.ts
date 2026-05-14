import { validateFleet } from "./fleetValidator.ts";
import type { Fleet, Phase, ShipClass, ShipPlacement, Side } from "./types.ts";

export type GameEvent =
  | { type: "PlaceShip"; ship: ShipPlacement }
  | { type: "RemoveShip"; shipClass: ShipClass }
  | { type: "ConfirmFleet"; aiFleet: Fleet };

export type GameState = {
  readonly phase: Phase;
  readonly playerFleet: Fleet;
  readonly aiFleet: Fleet;
  readonly winner: Side | null;
};

export function initialGameState(): GameState {
  return {
    phase: "setup",
    playerFleet: [],
    aiFleet: [],
    winner: null,
  };
}

export function reduce(state: GameState, event: GameEvent): GameState {
  switch (event.type) {
    case "PlaceShip":
      return reducePlaceShip(state, event.ship);
    case "RemoveShip":
      return reduceRemoveShip(state, event.shipClass);
    case "ConfirmFleet":
      return reduceConfirmFleet(state, event.aiFleet);
  }
}

function reducePlaceShip(state: GameState, ship: ShipPlacement): GameState {
  if (state.phase !== "setup") {
    return state;
  }
  const filtered = state.playerFleet.filter((s) => s.shipClass !== ship.shipClass);
  return { ...state, playerFleet: [...filtered, ship] };
}

function reduceRemoveShip(state: GameState, shipClass: ShipClass): GameState {
  if (state.phase !== "setup") {
    return state;
  }
  const next = state.playerFleet.filter((s) => s.shipClass !== shipClass);
  if (next.length === state.playerFleet.length) {
    return state;
  }
  return { ...state, playerFleet: next };
}

function reduceConfirmFleet(state: GameState, aiFleet: Fleet): GameState {
  if (state.phase !== "setup") {
    return state;
  }
  if (validateFleet(state.playerFleet).kind !== "ok") {
    return state;
  }
  if (validateFleet(aiFleet).kind !== "ok") {
    return state;
  }
  return { ...state, phase: "playerTurn", aiFleet };
}
