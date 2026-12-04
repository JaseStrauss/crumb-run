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
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = String(value); },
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
      gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} },
      connect() {},
    }),
  };
}

// Fake timers: nothing fires on its own; runTimers() fires them by hand.
const timers = new Map();
let nextTimerId = 1;
const addTimer = (fn) => (timers.set(nextTimerId, fn), nextTimerId++);
const addTimeout = (fn) => {
  const id = nextTimerId++;
  timers.set(id, () => { timers.delete(id); fn(); }); // one-shot, like the real one
  return id;
};
const removeTimer = (id) => timers.delete(id);
function runTimers() { for (const fn of [...timers.values()]) fn(); }

const sandbox = {
  console,
  Math,
  document: {
    createElement: () => ({ getContext: () => fakeCtx }),
    getElementById: fakeElement,
  },
  requestAnimationFrame: () => {},
  // Fake localStorage, starting with a saved best score of 50.
  localStorage: (() => {
    const store = new Map([["crumbRunBest", "50"]]);
    return {
      store,
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    };
  })(),
  setTimeout: addTimeout,
  setInterval: addTimer,
  clearTimeout: removeTimer,
  clearInterval: removeTimer,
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
// Crumbs + gold crumbs on the first map (the win count). Every scenario
// below until "Levels" runs on LEVELS[0] (Pantry), with its fixed coords.
const TOTAL_CRUMBS = game("LEVELS[0].map.join('').split('').filter((ch) => ch === '.' || ch === '*').length");
check(TOTAL_CRUMBS === 100, "maze has 100 crumbs + gold crumbs");

check(game("gamePhase") === "ready" && overlayShown(), "boots to start screen");
check(game("Number.isInteger(levelIndex) && levelIndex >= 0 && levelIndex < LEVELS.length && crumbsLeft === 100"),
  "boots on a random map from LEVELS");
check(!("intro-map" in elements) && !elements.intro.textContent.includes("Map"),
  "start screen does not say which map it is");
check(elements["play-again"].classes.has("hidden") && elements["new-map"].classes.has("hidden"),
  "start screen hides Play again and New map");
game("levelIndex = 0; restartGame();"); // pin Pantry: the scenarios below use its coords
check(elements.best.textContent === 50, "best score loaded from storage into HUD");
check(game("cats[0].catKind") === "catA" && game("cats[1].catKind") === "catB" &&
  game("['catA1','catA2','catB1','catB2'].every((n) => SPRITE_IMAGES[n])"),
  "two cat looks, each with 2 walk frames");
press("p");
check(game("gamePhase") === "ready", "P on start screen does nothing");
check(tones.length === 0 && timers.size === 0, "start screen is silent (no music before a key)");
press("m");
check(game("gamePhase") === "ready" && game("audioMuted") === true && elements.muted.textContent !== "",
  "M on start screen mutes (and does not start the game)");
press("M");
check(game("audioMuted") === false && elements.muted.textContent === "", "M again unmutes");
const catBefore = game("cats[0].x + ',' + cats[0].y");
ticks(60);
check(game("cats[0].x + ',' + cats[0].y") === catBefore, "nothing moves on start screen");

press("Shift");
check(game("gamePhase") === "ready", "Shift alone does not start");
press("ArrowLeft");
check(game("gamePhase") === "playing" && !overlayShown() && game("mouse.nextDir") === null,
  "first key starts the game but does not steer");
check(tones.length > 0 && game("musicBus") !== null && timers.size === 1,
  "start key plays jingle and schedules the music loop");
runTimers();
check(timers.size === 1, "music loop running (one repeating timer, no doubles)");

press("ArrowLeft");
let tonesBefore = tones.length;
ticks(20);
check(game("score") === 10 && tones.length > tonesBefore, "crumb gives +10 and beeps");
check(game("floatTexts.some((ft) => ft.text === '+10')"), "crumb shows a +10 popup");

// Pause
press("p");
const frozen = game("[mouse.x, mouse.y, crumbsLeft, cats[0].x, cats[0].y].join()");
const nextDirBefore = game("mouse.nextDir");
check(game("gamePhase") === "paused" && overlayShown() && elements["overlay-title"].textContent === "Paused"
  && timers.size === 0, "P pauses: overlay shown, music stopped");
ticks(30);
press("ArrowUp");
check(game("[mouse.x, mouse.y, crumbsLeft, cats[0].x, cats[0].y].join()") === frozen
  && game("mouse.nextDir") === nextDirBefore, "paused: nothing moves, arrows ignored");
press("m");
check(game("gamePhase") === "paused" && game("audioMuted") === true, "M still mutes while paused");
press("m");
press("p");
check(game("gamePhase") === "playing" && !overlayShown() && timers.size === 1, "P resumes, music restarts");

press("m");
tonesBefore = tones.length;
game("soundCrumb(); soundHurt(); playMusicBar();");
check(tones.length === tonesBefore, "muted: sound effects and music make no sound");
press("m");

game("put(cats[0], mouse.col, mouse.row); cats[0].leavingPen = false;");
ticks(1);
check(game("lives") === 2 && elements.lives.attributes["aria-label"] === "Lives: 2", "live cat costs a life, HUD updates");
check(elements["life-2"].classes.has("lost") && elements["life-2"].classes.has("poof")
  && !elements["life-1"].classes.has("lost") && !elements["life-0"].classes.has("lost"),
  "lost life: third icon poofs, two icons remain");
check(game("invincibleTicks") === 150, "2.5 s invincibility after hit");
game("put(cats[0], mouse.col, mouse.row);");
ticks(1);
check(game("lives") === 2, "no damage while invincible");

game("put(cats[0], 1, 1); startScared(); invincibleTicks = 0; put(cats[1], mouse.col, mouse.row); cats[1].leavingPen = false;");
const scoreBefore = game("score");
ticks(1);
check(game("score") === scoreBefore + 200 && game("cats[1].penTicks") > 0 && game("lives") === 2,
  "scared cat: +200, sent to pen, no life lost");
check(game("floatTexts.some((ft) => ft.text === '+200')"), "scared cat shows a +200 popup");
check(elements.power.textContent === "Power: 6s", "power countdown shows while scared");

game("cats.forEach((c) => (c.scared = false)); scaredTicks = 0;");
game("invincibleTicks = 0; put(cats[0], mouse.col, mouse.row); cats[0].penTicks = 0;");
ticks(1);
game("invincibleTicks = 0; put(cats[0], mouse.col, mouse.row);");
ticks(1);
check(game("gamePhase") === "lost" && game("LOSE_TITLES").includes(elements["overlay-title"].textContent)
  && elements["overlay-text"].textContent.startsWith("Final score:"),
  "0 lives shows a lose headline, no map name");
check(elements["life-0"].classes.has("poof") && [0, 1, 2].every((i) => elements["life-" + i].classes.has("lost"))
  && elements.lives.attributes["aria-label"] === "Lives: 0", "last life icon poofs on game over");
check(timers.size === 0 && game("musicBus") === null, "game over stops the music loop");
check(elements.power.textContent === "", "power countdown hidden on end screen");
check(game("bestScore") === 210 && sandbox.localStorage.store.get("crumbRunBest") === "210"
  && elements["overlay-text"].textContent.includes("New best"), "new record saved (210) and announced");

press("ArrowUp");
check(game("mouse.nextDir") !== "up", "arrows ignored on end screen");
press("Enter");
check(game("gamePhase") === "ready" && game("lives") === 3 && game("score") === 0 && game("crumbsLeft") === TOTAL_CRUMBS,
  "play again resets everything and shows start screen");
check([0, 1, 2].every((i) => !elements["life-" + i].classes.has("lost") && !elements["life-" + i].classes.has("poof"))
  && elements.lives.attributes["aria-label"] === "Lives: 3", "play again restores three life icons");
check(timers.size === 0, "no music on the start screen after play again");
check(elements.best.textContent === 210 && game("floatTexts.length") === 0,
  "play again keeps the best score and clears popups");

// Win/collision order: last crumb + cat touch on the same tick, last life.
press("x");
game(`
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid[r][c] === ".") grid[r][c] = " ";
  grid[7][5] = "."; crumbsLeft = 1; lives = 1;
  put(mouse, 6, 7); mouse.dir = "left"; mouse.x = centerX(5) + 1;  // 1 px from the last crumb
  put(cats[0], 5, 7); cats[0].leavingPen = false; cats[0].dir = null;
  cats[1].penTicks = 9999;
`);
ticks(1);
check(game("gamePhase") === "lost", "caught on the last-crumb tick with last life = game over");

press("r");
press("x");
game(`
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid[r][c] === ".") grid[r][c] = " ";
  grid[7][5] = "."; crumbsLeft = 1;
  put(mouse, 6, 7); mouse.dir = "left"; mouse.x = centerX(5) + 1;
  cats.forEach((c) => (c.penTicks = 9999));
`);
ticks(1);
check(game("gamePhase === 'playing' && winCelebrateTicks === WIN_CELEBRATE_TICKS && winSparkleTile.col === 5 && winSparkleTile.row === 7"),
  "last crumb starts the win sparkle at its tile (not the win screen yet)");
game("const c0 = cats[0]; c0.penTicks = 0; c0.leavingPen = false; put(c0, mouse.col, mouse.row);");
const livesInSting = game("lives");
ticks(1);
check(game("lives") === livesInSting && game("gamePhase") === "playing", "cat touching during the sparkle costs no life");
press("p");
ticks(5);
check(game("gamePhase") === "paused" && game("winCelebrateTicks") === game("WIN_CELEBRATE_TICKS") - 1,
  "pause during the sparkle freezes it");
press("p");
ticks(game("WIN_CELEBRATE_TICKS") - 2);
check(game("gamePhase") === "playing" && game("winCelebrateTicks") === 1, "sparkle still running one tick before the end");
ticks(1);
check(game("gamePhase") === "won" && game("WIN_TITLES").includes(elements["overlay-title"].textContent),
  "eating the last crumb safely = win headline (after the sparkle)");
check(elements["overlay-text"].textContent.startsWith("Pantry secured\nFinal score:"),
  "win screen reveals the map: 'Pantry secured' above the score");
check(timers.size === 0 && game("musicBus") === null, "win stops the music loop");
check(game("bestScore") === 210 && !elements["overlay-text"].textContent.includes("New best"),
  "lower score does not replace the best");

// A gold last crumb gets the same win sparkle.
press("r");
press("x");
game(`
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid[r][c] === "." || grid[r][c] === "*") grid[r][c] = " ";
  grid[7][5] = "*"; crumbsLeft = 1;
  put(mouse, 6, 7); mouse.dir = "left"; mouse.x = centerX(5) + 1;
  cats.forEach((c) => (c.penTicks = 9999));
`);
ticks(1);
check(game("gamePhase === 'playing' && winCelebrateTicks > 0 && winSparkleTile.col === 5"), "gold last crumb starts the win sparkle");
ticks(game("WIN_CELEBRATE_TICKS"));
check(game("gamePhase") === "won", "gold last crumb: win screen after the sparkle");
press("r");
check(game("winCelebrateTicks === 0 && winSparkleTile === null"), "play again clears the win sparkle");

// Popups: capped at 20, and they disappear after their time is up.
check(game(`
  floatTexts = [];
  for (let i = 0; i < 30; i++) addFloatText(0, 0, "x", "#fff");
  const capped = floatTexts.length === FLOAT_TEXT_MAX;
  for (let i = 0; i < FLOAT_TEXT_TICKS; i++) updateFloatTexts();
  capped && floatTexts.length === 0;
`), "popups capped at 20 and expire");

// No storage (some browsers block it on file://): HUD shows "-", no crash.
check(game(`
  const realStorage = localStorage;
  localStorage = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  loadBestScore(); updateHud();
  localStorage = realStorage;
  bestScoreSaved === false;
`) && elements.best.textContent === "-", "storage blocked: best shows '-' and nothing crashes");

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

// Mouse holes (a / b pair at (1,3) and (13,11)).
game("restartGame();"); // fresh game (R only works on end screens)
press("x"); // start playing
game("cats.forEach((c) => (c.penTicks = 1e9));"); // park the cats in the box
check(game("holes.a.col === 1 && holes.a.row === 3 && holes.b.col === 13 && holes.b.row === 11")
  && game(`!isWall(1, 3) && !isWall(13, 11) && crumbsLeft === ${TOTAL_CRUMBS}`),
  "hole pair parsed: floor, not wall, not a crumb");

tonesBefore = tones.length;
game("put(mouse, 2, 3); mouse.dir = 'left'; mouse.nextDir = 'left'; floatTexts = [];");
game("for (let i = 0; i < 30 && mouse.col < 12; i++) update();");
check(game("mouse.col === 13 && mouse.row === 11 && holeGraceTicks > 0 && invincibleTicks > 0")
  && tones.length > tonesBefore && game("floatTexts.some((ft) => ft.text === 'WHOOSH')"),
  "walking into hole a pops out at b (grace, short safety, whoosh)");

ticks(90);
check(game("mouse.col === 13 && mouse.row === 11"),
  "after the jump the mouse stops on b (wall to its left), no bounce back to a");

game("put(mouse, 13, 12); mouse.dir = 'up'; mouse.nextDir = 'up';");
ticks(40); // 1 tile up into b, then out of a and on up the left column
check(game("mouse.col === 1 && mouse.row === 2 && mouse.dir === 'up'"),
  "walking up into b pops out at a and keeps going up");

game("put(mouse, 1, 3); mouse.dir = null; mouse.nextDir = null; holeGraceTicks = 0;");
ticks(120);
check(game("mouse.col === 1 && mouse.row === 3"), "standing on a hole never teleports");

game("put(mouse, 2, 3); mouse.dir = 'left'; mouse.nextDir = 'left'; holeGraceTicks = 999;");
ticks(30);
check(game("mouse.col === 1 && mouse.row === 3"), "during grace a hole does nothing");

check(game(`(() => {
  const cat = cats[0];
  cat.penTicks = 0; cat.scared = false; cat.leavingPen = false;
  put(cat, 2, 3); cat.dir = "left";
  put(mouse, 1, 2);                    // mouse just above hole a, so the cat heads there
  let jumped = false, prev = cat.col;
  for (let i = 0; i < 60; i++) {
    updateCat(cat);
    if (Math.abs(cat.col - prev) > 1) jumped = true;
    prev = cat.col;
  }
  return !jumped && cat.col <= 2; // reached the hole side, still on the left
})()`), "cats walk over holes without teleporting");

// Cheese Rush (crumb combo)
game("restartGame();"); // fresh game (R only works on end screens)
press("x"); // start playing; the mouse stands still until steered
game("cats.forEach((c) => (c.penTicks = 1e9));"); // park the cats
game("score = 0; floatTexts = []; grid[1][6] = '.'; grid[1][7] = '.'; eatAt(6, 1); eatAt(7, 1);");
check(game("score") === 30 && game("comboMultiplier") === 2
  && game("floatTexts.map((ft) => ft.text).join()") === "+10,+20 x2"
  && elements.rush.textContent === "Rush: x2",
  "two quick crumbs: x1 then x2, 10 + 20 = 30, popup '+20 x2', HUD 'Rush: x2'");

game("for (let c = 2; c <= 7; c++) { grid[13][c] = '.'; eatAt(c, 13); }");
check(game("comboMultiplier") === 5, "multiplier caps at x5");

ticks(game("COMBO_WINDOW_TICKS") - 1);
check(game("comboMultiplier") === 5, "still x5 just before the window ends");
ticks(1);
check(game("comboMultiplier") === 1 && elements.rush.textContent === "", "window runs out: back to x1, HUD hidden");

game("score = 0; grid[1][8] = '.'; grid[1][9] = '.'; eatAt(8, 1);");
ticks(game("COMBO_WINDOW_TICKS") + 1);
game("eatAt(9, 1);");
check(game("score") === 20 && game("comboMultiplier") === 1, "slow crumbs stay at x1 (10 + 10)");

game("grid[1][10] = '.'; eatAt(10, 1); startScared(); put(mouse, 2, 3); mouse.dir = 'left'; holeGraceTicks = 0;");
game("put(mouse, 1, 3); tryTeleportHole(); put(mouse, mouseStart.col, mouseStart.row); mouse.dir = null; mouse.nextDir = null;");
check(game("comboMultiplier") === 2, "big cheese and hole jump do not change the combo");
const comboTicksBefore = game("comboTicks");
press("p");
ticks(300);
press("p");
check(game("comboTicks") === comboTicksBefore && game("comboMultiplier") === 2, "pause freezes the combo window");

game("loseLife();");
check(game("comboMultiplier") === 1 && game("comboTicks") === 0, "losing a life resets the combo");

game("grid[1][11] = '.'; grid[1][12] = '.'; eatAt(11, 1); eatAt(12, 1);");
press("p");
check(elements.rush.textContent === "Rush: x2", "rush still shown while paused");
press("p");
game("restartGame();");
check(game("comboMultiplier") === 1 && game("comboTicks") === 0 && elements.rush.textContent === "",
  "play again resets the combo");

press("x");
game("cats.forEach((c) => (c.penTicks = 1e9)); score = 0; put(mouse, 4, 7); mouse.dir = 'right'; mouse.nextDir = 'right';");
ticks(61); // 4 tiles of real walking along row 7 (crumbs at cols 5-8); +1 tick for float rounding
check(game("comboMultiplier") >= 4 && game("score") === game("[1,2,3,4,5].slice(0, comboMultiplier).reduce((s, m) => s + 10 * m, 0)"),
  "walking a crumb row builds the rush (10, 20, 30, 40...)");

game("mouse.nextDir = 'left';"); // turn back over the 4 tiles we just emptied
ticks(70);
check(game("comboMultiplier") === 1 && game("mouse.col") === 4,
  "backtracking over 4 empty tiles (~1 s) breaks the rush");

// Hit flash and peak Rush on the end screens
game("restartGame();");
press("x");
game("cats.forEach((c) => (c.penTicks = 1e9));");
check(game("hurtFlashTicks === 0 && maxComboThisRun === 1"), "new run: no flash, peak Rush x1");

game("for (let c = 6; c <= 8; c++) { grid[1][c] = '.'; eatAt(c, 1); }");
ticks(game("COMBO_WINDOW_TICKS") + 1);
check(game("maxComboThisRun === 3 && comboMultiplier === 1"), "peak Rush remembers x3 after the rush ends");

game("loseLife();");
check(game("lives === 2 && hurtFlashTicks === HURT_FLASH_TICKS"), "caught with lives left: red flash starts");
ticks(game("HURT_FLASH_TICKS"));
check(game("hurtFlashTicks") === 0, "flash fades out after HURT_FLASH_TICKS");
check(game("maxComboThisRun") === 3, "losing a life keeps the peak Rush");

game("startScared(); const sc = cats[1]; sc.penTicks = 0; sc.leavingPen = false; sc.scared = true; put(sc, mouse.col, mouse.row);");
const scoreBeforeCat = game("score");
ticks(1);
check(game("score") === scoreBeforeCat + 200 && game("hurtFlashTicks") === 0, "eating a scared cat does not flash");

game("setPhase('won');");
check(elements["overlay-text"].textContent.includes("Final score: " + game("score"))
  && elements["overlay-text"].textContent.includes("Best Rush: x3"), "win screen shows score and Best Rush: x3");

game("restartGame();");
check(game("maxComboThisRun") === 1, "play again resets peak Rush");
press("x");
game("cats.forEach((c) => (c.penTicks = 1e9)); lives = 1; loseLife();");
check(game("gamePhase === 'lost' && hurtFlashTicks === GAME_OVER_FLASH_TICKS"), "game over: longer flash");
check(!elements["overlay-text"].textContent.includes("Best Rush"), "no Best Rush line when the peak was only x1");
ticks(game("GAME_OVER_FLASH_TICKS"));
check(game("hurtFlashTicks") === 0, "game-over flash still fades behind the end screen");

// Gold crumbs ("*"): +50 base, same Rush rules, count toward the win
game("restartGame();");
press("x");
game("cats.forEach((c) => (c.penTicks = 1e9));");
check(game(`crumbsLeft === ${TOTAL_CRUMBS} && grid.flat().filter((ch) => ch === '*').length === 5 && grid[5][5] === '*'`),
  "5 gold crumbs in the maze, counted in crumbsLeft");
game("score = 0; floatTexts = []; eatAt(5, 5);");
check(game(`score === 50 && crumbsLeft === ${TOTAL_CRUMBS - 1} && grid[5][5] === ' ' && scaredTicks === 0`)
  && game("floatTexts.map((ft) => ft.text).join()") === "+50",
  "gold crumb alone: +50, tile cleared, crumbsLeft -1, no power");
ticks(game("COMBO_WINDOW_TICKS") + 1);
game("score = 0; floatTexts = []; eatAt(6, 5); grid[5][5] = '*'; eatAt(5, 5);");
check(game("score === 110 && comboMultiplier === 2")
  && game("floatTexts.map((ft) => ft.text).join()") === "+10,+100 x2",
  "gold crumb in a rush: x2 gives +100");

// ---- Levels -----------------------------------------------------------
check(game("LEVELS.length") === 5, "five maps");
for (let i = 0; i < 5; i++) {
  game(`levelIndex = ${i}; restartGame();`);
  const name = game("LEVELS[levelIndex].name");
  check(game(`(() => {
    const L = LEVELS[levelIndex];
    const all = L.map.join("");
    const count = (ch) => all.split(ch).length - 1;
    return L.map.length === ROWS && L.map.every((r) => r.length === COLS)
      && count(".") + count("*") === 100 && count("*") === 5 && count("O") === 4
      && crumbsLeft === 100 && holes.a && holes.b && Object.keys(holes).length === 2
      && catStarts.length === 2 && mouseStart
      && !isWall(penDoor.col, penDoor.row) && !isWall(penExit.col, penExit.row)
      && Math.abs(penDoor.col - penExit.col) + Math.abs(penDoor.row - penExit.row) === 1;
  })()`), `${name}: 15x15, 100 crumbs (5 gold), 4 cheese, hole pair, open pen door/exit`);

  // Flood fill from the mouse start (holes link to their partner): every crumb reachable.
  check(game(`(() => {
    const seen = new Set(), todo = [[mouseStart.col, mouseStart.row]];
    while (todo.length) {
      const [c, r] = todo.pop(), k = c + "," + r;
      if (seen.has(k) || isWall(c, r)) continue;
      seen.add(k);
      for (const d of Object.values(DIRS)) todo.push([c + d.dx, r + d.dy]);
      const partner = holes[HOLE_PARTNER[grid[r][c]]];
      if (partner) todo.push([partner.col, partner.row]);
    }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++)
      if ((grid[r][c] === "." || grid[r][c] === "*") && !seen.has(c + "," + r)) return false;
    return true;
  })()`), `${name}: every crumb reachable from the mouse start`);

  check(game(`(() => {
    const exit = holes.b;
    put(mouse, holes.a.col, holes.a.row); holeGraceTicks = 0;
    tryTeleportHole();
    return mouse.col === exit.col && mouse.row === exit.row;
  })()`), `${name}: hole a leads to hole b`);

  // Cats walk out through the door and start chasing (mouse parked far away).
  check(game(`(() => {
    setPhase("playing");
    for (let t = 0; t < 600 && cats.some((c) => c.leavingPen); t++) updateCats();
    const ok = cats.every((c) => !c.leavingPen);
    setPhase("ready");
    return ok;
  })()`), `${name}: both cats leave the box`);
}

// Play again keeps the map; New map (button or N) picks a different random one.
// Math.random is forced here so the "random" pick is predictable.
const realRandom = Math.random;
const forceRandom = (v) => { Math.random = () => v; };
game("levelIndex = 2; restartGame(); setPhase('lost');");
check(!elements["play-again"].classes.has("hidden") && !elements["new-map"].classes.has("hidden")
  && elements["overlay-hint"].textContent.includes("N: new map"), "end screen shows both buttons and the N hint");
press("r");
check(game("levelIndex") === 2 && game("gamePhase") === "ready", "R on end screen: same map");
game("restartGame({ newMap: false });");
check(game("levelIndex") === 2, "restartGame({ newMap: false }) keeps the map");

let alwaysDifferent = true;
for (const v of [0, 0.3, 0.6, 0.999]) {
  for (let from = 0; from < 5; from++) {
    forceRandom(v);
    game(`levelIndex = ${from}; restartGame({ newMap: true });`);
    if (game("levelIndex") === from || game("crumbsLeft") !== 100) alwaysDifferent = false;
  }
}
check(alwaysDifferent, "New map never repeats the current map (any random roll)");
forceRandom(0.999);
game("levelIndex = 0; restartGame(); setPhase('won');");
press("n");
check(game("levelIndex") === 4 && game("gamePhase") === "ready" && game("grid[4][13]") === "b",
  "N on end screen: different map loaded, back on the start screen");
game("setPhase('lost');");
forceRandom(0);
elements["new-map"].listeners.click();
check(game("levelIndex") === 0, "New map button picks a different map too");
Math.random = realRandom;
press("n");
check(game("levelIndex") === 0 && game("gamePhase") === "playing", "N on the start screen just starts (no map change)");

// Alert telegraph: helper only (drawing goes to a fake canvas).
game(`restartGame();
  var alertCat = cats[0];
  alertCat.leavingPen = false; alertCat.penTicks = 0; alertCat.scared = false;
  var alertDir = Object.keys(DIRS).find((d) => !isWall(mouse.col + DIRS[d].dx, mouse.row + DIRS[d].dy));
  var parkCat = (n) => { alertCat.col = mouse.col + DIRS[alertDir].dx * n; alertCat.row = mouse.row + DIRS[alertDir].dy * n; };`);
game("parkCat(1)");
check(game("isCatAdjacentToMouse(alertCat)") === true, "alert: cat one tile from mouse");
game("parkCat(2)");
check(game("isCatAdjacentToMouse(alertCat)") === false, "alert: cat two tiles away is not adjacent");
game("parkCat(0)");
check(game("isCatAdjacentToMouse(alertCat)") === false, "alert: cat on the mouse's tile is not adjacent");
game("parkCat(1); alertCat.scared = true");
check(game("isCatAdjacentToMouse(alertCat)") === false, "alert: scared cat never alerts");
game("alertCat.scared = false; alertCat.penTicks = 5");
check(game("isCatAdjacentToMouse(alertCat)") === false, "alert: cat waiting in the pen never alerts");
game("alertCat.penTicks = 0; alertCat.leavingPen = true");
check(game("isCatAdjacentToMouse(alertCat)") === false, "alert: cat leaving the pen never alerts");
check(game("['catAAlert', 'catBAlert'].every((n) => SPRITES[n].length === 12 && SPRITES[n].every((r) => r.length === 12 && [...r].every((ch) => ch === '.' || ch in PALETTE)))"),
  "alert sprites are 12x12 with known palette letters");
game("restartGame();");

check(game("WIN_TITLES.length >= 5 && LOSE_TITLES.length >= 5 && !WIN_TITLES.some((t) => LOSE_TITLES.includes(t))"),
  "end-screen headline pools: 5+ each, no line in both");

console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
