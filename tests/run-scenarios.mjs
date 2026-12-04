// Crumb Run scenario checks. No npm needed:  node tests/run-scenarios.mjs
//
// Loads the real sprites.js + game.js into a sandbox with a fake page
// (fake canvas, overlay, HUD, audio) and checks a few game rules.
// Exit code 0 = all passed, 1 = something failed.

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// ---- Fake browser ----------------------------------------------------
const fakeCtx = new Proxy({}, {
  get: (t, k) => (k in t ? t[k] : () => {}),
  set: (t, k, v) => ((t[k] = v), true),
});

const elements = {};
function fakeElement(id) {
  if (elements[id]) return elements[id];
  const classes = new Set();
  const el = {
    id,
    textContent: "",
    width: 360,
    height: 360,
    classes,
    getContext: () => fakeCtx,
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) },
    listeners: {},
    addEventListener(name, fn) { this.listeners[name] = fn; },
    blur() {},
  };
  elements[id] = el;
  return el;
}

let keyHandler = null;
const tones = [];
function FakeAudioContext() {
  return {
    state: "running",
    currentTime: 0,
    destination: {},
    resume() {},
    createOscillator: () => ({
      type: "",
      frequency: { setValueAtTime: (f) => tones.push(f) },
      connect() {}, start() {}, stop() {},
    }),
    createGain: () => ({
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      connect() {},
    }),
  };
}

const sandbox = {
  console,
  Math,
  document: {
    createElement: () => ({ getContext: () => fakeCtx }),
    getElementById: fakeElement,
  },
  requestAnimationFrame: () => {},
};
sandbox.window = {
  addEventListener: (name, fn) => { if (name === "keydown") keyHandler = fn; },
  AudioContext: FakeAudioContext,
};
vm.createContext(sandbox);
for (const file of ["sprites.js", "game.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), sandbox, { filename: file });
}

// Run code inside the game's world (sees its let/const globals).
const game = (code) => vm.runInContext(code, sandbox);

// ---- Helpers ---------------------------------------------------------
let failures = 0;
function check(ok, name) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) failures++;
}
function press(key, extra = {}) {
  keyHandler({ key, repeat: false, preventDefault() {}, ...extra });
}
function ticks(n) { game(`for (let i = 0; i < ${n}; i++) update();`); }
// Put the mouse or a cat exactly on a tile center.
game(`function put(o, col, row) { o.col = col; o.row = row; o.x = centerX(col); o.y = centerY(row); }`);
const overlayShown = () => !elements.overlay.classes.has("hidden");

// ---- Scenarios -------------------------------------------------------
check(game("CHEATS_ON") === false, "CHEATS_ON is false (share build)");

check(game("gamePhase") === "ready" && overlayShown(), "boots to start screen");
const catBefore = game("cats[0].x + ',' + cats[0].y");
ticks(60);
check(game("cats[0].x + ',' + cats[0].y") === catBefore, "nothing moves on start screen");

press("Shift");
check(game("gamePhase") === "ready", "Shift alone does not start");
press("ArrowLeft");
check(game("gamePhase") === "playing" && !overlayShown() && game("mouse.nextDir") === null,
  "first key starts the game but does not steer");

press("ArrowLeft");
ticks(20);
check(game("score") === 10 && tones.length > 0, "crumb gives +10 and beeps");

game("put(cats[0], mouse.col, mouse.row); cats[0].leavingPen = false;");
ticks(1);
check(game("lives") === 2 && elements.lives.textContent === 2, "live cat costs a life, HUD updates");
check(game("invincibleTicks") === 150, "2.5 s invincibility after hit");
game("put(cats[0], mouse.col, mouse.row);");
ticks(1);
check(game("lives") === 2, "no damage while invincible");

game("put(cats[0], 1, 1); startScared(); invincibleTicks = 0; put(cats[1], mouse.col, mouse.row); cats[1].leavingPen = false;");
const scoreBefore = game("score");
ticks(1);
check(game("score") === scoreBefore + 200 && game("cats[1].penTicks") > 0 && game("lives") === 2,
  "scared cat: +200, sent to pen, no life lost");

game("cats.forEach((c) => (c.scared = false)); scaredTicks = 0;");
game("invincibleTicks = 0; put(cats[0], mouse.col, mouse.row); cats[0].penTicks = 0;");
ticks(1);
game("invincibleTicks = 0; put(cats[0], mouse.col, mouse.row);");
ticks(1);
check(game("gamePhase") === "lost" && elements["overlay-title"].textContent === "Game over",
  "0 lives shows Game over");

press("ArrowUp");
check(game("mouse.nextDir") !== "up", "arrows ignored on end screen");
press("Enter");
check(game("gamePhase") === "ready" && game("lives") === 3 && game("score") === 0 && game("crumbsLeft") === 105,
  "play again resets everything and shows start screen");

// Win/collision order: last crumb + cat touch on the same tick, last life.
press("x");
game(`
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid[r][c] === ".") grid[r][c] = " ";
  grid[10][6] = "."; crumbsLeft = 1; lives = 1;
  put(mouse, 7, 10); mouse.dir = "left"; mouse.x = centerX(6) + 1;  // 1 px from the last crumb
  put(cats[0], 6, 10); cats[0].leavingPen = false; cats[0].dir = null;
  cats[1].penTicks = 9999;
`);
ticks(1);
check(game("gamePhase") === "lost", "caught on the last-crumb tick with last life = game over");

press("r");
press("x");
game(`
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid[r][c] === ".") grid[r][c] = " ";
  grid[10][6] = "."; crumbsLeft = 1;
  put(mouse, 7, 10); mouse.dir = "left"; mouse.x = centerX(6) + 1;
  cats.forEach((c) => (c.penTicks = 9999));
`);
ticks(1);
check(game("gamePhase") === "won" && elements["overlay-title"].textContent === "You win!",
  "eating the last crumb safely = win");

// chooseCatDir guard: a cat walled in on all sides must not crash.
press("r");
check(game(`
  const cat = cats[0];
  put(cat, 1, 1); cat.leavingPen = false; cat.dir = "left";
  const saved = [grid[1][2], grid[2][1]];
  grid[1][2] = "#"; grid[2][1] = "#";
  const result = chooseCatDir(cat);
  setPhase("playing"); updateCat(cat);
  grid[1][2] = saved[0]; grid[2][1] = saved[1];
  result === null && cat.x === centerX(1) && cat.y === centerY(1);
`), "boxed-in cat gets no direction and stands still (no crash)");

console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
