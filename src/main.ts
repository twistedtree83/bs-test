import { initialGameState } from "./core/gameState.ts";
import { mountSpread } from "./ui/spreadView.ts";

const root = document.getElementById("app");
if (!root) {
  throw new Error("missing #app root element");
}

const spread = mountSpread(root);
spread.render(initialGameState());
