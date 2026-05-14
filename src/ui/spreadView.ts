import type { GameState } from "../core/gameState.ts";
import { GRID_SIZE } from "../core/types.ts";

const SVG_NS = "http://www.w3.org/2000/svg";

const PAGE_WIDTH = 540;
const PAGE_HEIGHT = 620;
const GUTTER_WIDTH = 60;
const SPREAD_WIDTH = PAGE_WIDTH * 2 + GUTTER_WIDTH;
const SPREAD_HEIGHT = PAGE_HEIGHT;
const GRID_INSET = 40;
const GRID_PIXEL_SIZE = PAGE_WIDTH - GRID_INSET * 2;
const CELL_SIZE = GRID_PIXEL_SIZE / GRID_SIZE;

export type SpreadHandle = {
  readonly element: SVGSVGElement;
  render(state: GameState): void;
};

export function mountSpread(parent: HTMLElement): SpreadHandle {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${SPREAD_WIDTH} ${SPREAD_HEIGHT}`);
  svg.setAttribute("width", "100%");
  svg.setAttribute("class", "spread");
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");

  const defs = document.createElementNS(SVG_NS, "defs");
  defs.appendChild(roughLineFilter("ink-rough"));
  defs.appendChild(paperTexturePattern("paper"));
  defs.appendChild(bindingGradient("binding-shadow"));
  svg.appendChild(defs);

  const paperLeft = paperRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  const paperRight = paperRect(PAGE_WIDTH + GUTTER_WIDTH, 0, PAGE_WIDTH, PAGE_HEIGHT);
  svg.appendChild(paperLeft);
  svg.appendChild(paperRight);

  svg.appendChild(binding(PAGE_WIDTH, 0, GUTTER_WIDTH, PAGE_HEIGHT));

  svg.appendChild(pageLabel(PAGE_WIDTH / 2, 30, "Fleet"));
  svg.appendChild(pageLabel(PAGE_WIDTH + GUTTER_WIDTH + PAGE_WIDTH / 2, 30, "Waters"));

  svg.appendChild(grid(GRID_INSET, GRID_INSET + 20));
  svg.appendChild(grid(PAGE_WIDTH + GUTTER_WIDTH + GRID_INSET, GRID_INSET + 20));

  const phaseLabel = document.createElementNS(SVG_NS, "text");
  phaseLabel.setAttribute("x", String(SPREAD_WIDTH / 2));
  phaseLabel.setAttribute("y", String(SPREAD_HEIGHT - 20));
  phaseLabel.setAttribute("text-anchor", "middle");
  phaseLabel.setAttribute("class", "phase-label");
  phaseLabel.textContent = "setup";
  svg.appendChild(phaseLabel);

  parent.appendChild(svg);

  return {
    element: svg,
    render(state) {
      phaseLabel.textContent = state.phase;
    },
  };
}

function paperRect(x: number, y: number, w: number, h: number): SVGRectElement {
  const rect = document.createElementNS(SVG_NS, "rect");
  rect.setAttribute("x", String(x));
  rect.setAttribute("y", String(y));
  rect.setAttribute("width", String(w));
  rect.setAttribute("height", String(h));
  rect.setAttribute("fill", "url(#paper)");
  rect.setAttribute("class", "page");
  return rect;
}

function binding(x: number, y: number, w: number, h: number): SVGRectElement {
  const rect = document.createElementNS(SVG_NS, "rect");
  rect.setAttribute("x", String(x));
  rect.setAttribute("y", String(y));
  rect.setAttribute("width", String(w));
  rect.setAttribute("height", String(h));
  rect.setAttribute("fill", "url(#binding-shadow)");
  rect.setAttribute("class", "binding");
  return rect;
}

function pageLabel(x: number, y: number, text: string): SVGTextElement {
  const el = document.createElementNS(SVG_NS, "text");
  el.setAttribute("x", String(x));
  el.setAttribute("y", String(y));
  el.setAttribute("text-anchor", "middle");
  el.setAttribute("class", "page-label");
  el.textContent = text;
  return el;
}

function grid(x: number, y: number): SVGGElement {
  const g = document.createElementNS(SVG_NS, "g");
  g.setAttribute("transform", `translate(${x}, ${y})`);
  g.setAttribute("class", "grid");
  g.setAttribute("filter", "url(#ink-rough)");

  for (let i = 0; i <= GRID_SIZE; i++) {
    const horiz = document.createElementNS(SVG_NS, "line");
    horiz.setAttribute("x1", "0");
    horiz.setAttribute("y1", String(i * CELL_SIZE));
    horiz.setAttribute("x2", String(GRID_PIXEL_SIZE));
    horiz.setAttribute("y2", String(i * CELL_SIZE));
    g.appendChild(horiz);

    const vert = document.createElementNS(SVG_NS, "line");
    vert.setAttribute("x1", String(i * CELL_SIZE));
    vert.setAttribute("y1", "0");
    vert.setAttribute("x2", String(i * CELL_SIZE));
    vert.setAttribute("y2", String(GRID_PIXEL_SIZE));
    g.appendChild(vert);
  }

  return g;
}

function roughLineFilter(id: string): SVGFilterElement {
  const filter = document.createElementNS(SVG_NS, "filter");
  filter.setAttribute("id", id);
  filter.setAttribute("x", "-10%");
  filter.setAttribute("y", "-10%");
  filter.setAttribute("width", "120%");
  filter.setAttribute("height", "120%");

  const turbulence = document.createElementNS(SVG_NS, "feTurbulence");
  turbulence.setAttribute("type", "fractalNoise");
  turbulence.setAttribute("baseFrequency", "0.04");
  turbulence.setAttribute("numOctaves", "2");
  turbulence.setAttribute("seed", "3");
  turbulence.setAttribute("result", "noise");
  filter.appendChild(turbulence);

  const displace = document.createElementNS(SVG_NS, "feDisplacementMap");
  displace.setAttribute("in", "SourceGraphic");
  displace.setAttribute("in2", "noise");
  displace.setAttribute("scale", "1.3");
  filter.appendChild(displace);

  return filter;
}

function paperTexturePattern(id: string): SVGPatternElement {
  const pattern = document.createElementNS(SVG_NS, "pattern");
  pattern.setAttribute("id", id);
  pattern.setAttribute("width", "120");
  pattern.setAttribute("height", "120");
  pattern.setAttribute("patternUnits", "userSpaceOnUse");

  const bg = document.createElementNS(SVG_NS, "rect");
  bg.setAttribute("width", "120");
  bg.setAttribute("height", "120");
  bg.setAttribute("fill", "#f6efde");
  pattern.appendChild(bg);

  const grain = document.createElementNS(SVG_NS, "rect");
  grain.setAttribute("width", "120");
  grain.setAttribute("height", "120");
  grain.setAttribute("fill", "url(#paper-noise)");
  grain.setAttribute("opacity", "0.18");
  pattern.appendChild(grain);

  return pattern;
}

function bindingGradient(id: string): SVGLinearGradientElement {
  const grad = document.createElementNS(SVG_NS, "linearGradient");
  grad.setAttribute("id", id);
  grad.setAttribute("x1", "0");
  grad.setAttribute("y1", "0");
  grad.setAttribute("x2", "1");
  grad.setAttribute("y2", "0");

  const stops: Array<readonly [string, string, string]> = [
    ["0%", "#b9a37c", "0.05"],
    ["50%", "#3a2e1d", "0.55"],
    ["100%", "#b9a37c", "0.05"],
  ];
  for (const [offset, color, opacity] of stops) {
    const stop = document.createElementNS(SVG_NS, "stop");
    stop.setAttribute("offset", offset);
    stop.setAttribute("stop-color", color);
    stop.setAttribute("stop-opacity", opacity);
    grad.appendChild(stop);
  }
  return grad;
}
