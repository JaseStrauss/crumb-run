// =====================================================================
//  CRUMB RUN - game.js
// =====================================================================

// ---------------------------------------------------------------------
//  Settings
// ---------------------------------------------------------------------
const TILE = 24; // pixels per tile
const COLS = 15;
const ROWS = 15;

const TICKS_PER_SEC = 60; // game logic runs 60 times a second
const TICK_MS = 1000 / TICKS_PER_SEC;
const MOUSE_SPEED = 4; // tiles per second
const MOUSE_STEP = (MOUSE_SPEED * TILE) / TICKS_PER_SEC; // pixels per tick (1.6)
const CRUMB_POINTS = 10;
const ALLOW_REVERSE = true; // true = mouse can turn around mid-path
const WALK_FRAME_TICKS = 8; // swap walk frame every 8 ticks
const CHEATS_ON = false; // C key = eat all crumbs (set false before sharing!)

// Directions: how far one step moves in columns (dx) and rows (dy)
const DIRS = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};
const OPPOSITE = { up: "down", down: "up", left: "right", right: "left" };
const DIR_ORDER = ["up", "left", "down", "right"]; // fixed order for ties

// Cats
const CAT_SPEED = 3.5; // tiles per second
const CAT_STEP = (CAT_SPEED * TILE) / TICKS_PER_SEC; // pixels per tick (1.4)
const CAT_RANDOM_CHANCE = [0.15, 0.35]; // cat 1 = bolder, cat 2 = more random
const PEN_EXIT = { col: 7, row: 3 }; // tile just outside the cat box door
const PEN_DOOR = { col: 7, row: 4 }; // the gap itself (one-way: out only)

// Lives, power-ups, timers (timers count game ticks: 60 ticks = 1 second)
const START_LIVES = 3;
const INVINCIBLE_TICKS = 2.5 * TICKS_PER_SEC; // safe time after being caught
const SCARED_TICKS = 6 * TICKS_PER_SEC; // how long big cheese scares cats
const PEN_LOCK_TICKS = 2 * TICKS_PER_SEC; // eaten cat waits in the box
const SCARED_CAT_SPEED = 2; // tiles per second (~60%)
const SCARED_CAT_STEP = (SCARED_CAT_SPEED * TILE) / TICKS_PER_SEC; // 0.8 px/tick
const SCARED_CAT_POINTS = 200;
const HIT_DISTANCE = TILE / 2; // centers closer than this = touching
const BLINK_TICKS = 6; // mouse blink speed when invincible
const FLASH_TICKS = 9; // scared cat flash (~150 ms)

// ---------------------------------------------------------------------
//  Maze map (15 x 15)
// ---------------------------------------------------------------------
//  #  wall          .  crumb        O  big cheese
//  (space) empty    S  mouse start  1 / 2  cat starts
const MAZE_MAP = [
  "###############",
  "#O...........O#",
  "#.###.#.#.###.#",
  "#.............#",
  "#.##.## ##.##.#",
  "#....#   #....#",
  "##.#.#1 2#.#.##",
  "#....#####....#",
  "#.##.......##.#",
  "#....#.#.#....#",
  "#.##.#.S.#.##.#",
  "#.............#",
  "#.###.###.###.#",
  "#O.....#.....O#",
  "###############",
];

// ---------------------------------------------------------------------
//  Game state
// ---------------------------------------------------------------------
let grid = []; // grid[row][col] = one maze character
let mouseStart = null; // { col, row }
let catStarts = []; // [{ col, row }, { col, row }]
let score = 0;
let mouse = null; // created by resetMouse()
let cats = []; // created by resetCats()
let lives = START_LIVES;
let crumbsLeft = 0; // win when this hits 0
let gamePhase = "ready"; // "ready" (start screen) | "playing" | "won" | "lost"

// Timers: each counts DOWN one per tick. 0 = off.
let invincibleTicks = 0; // >0: cats can't hurt the mouse (it blinks)
let scaredTicks = 0; // >0: big cheese power is active

// Read MAZE_MAP into `grid`, remember start spots, and blank them out.
function loadMaze() {
  grid = [];
  catStarts = [];
  crumbsLeft = 0;
  for (let row = 0; row < ROWS; row++) {
    const line = MAZE_MAP[row];
    if (line.length !== COLS) {
      console.warn(
        `Maze row ${row} has ${line.length} chars (expected ${COLS})`,
      );
    }
    const cells = [];
    for (let col = 0; col < COLS; col++) {
      let ch = line[col] || "#";
      if (ch === "S") {
        mouseStart = { col, row };
        ch = " ";
      } else if (ch === "1" || ch === "2") {
        catStarts[Number(ch) - 1] = { col, row };
        ch = " ";
      }
      if (ch === ".") crumbsLeft++;
      cells.push(ch);
    }
    grid.push(cells);
  }
}

function isWall(col, row) {
  if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return true; // outside = wall
  return grid[row][col] === "#";
}

// Pixel position of a tile's center.
function centerX(col) {
  return col * TILE + TILE / 2;
}
function centerY(row) {
  return row * TILE + TILE / 2;
}

// ---------------------------------------------------------------------
//  Mouse (the player)
// ---------------------------------------------------------------------
// The mouse slides between tile CENTERS (the middle point of each square).
// Only when it sits exactly on a center can it turn or stop.
//   col, row : the last tile center it reached
//   x, y     : its real pixel position (for smooth sliding)
//   dir      : direction it is moving (null = standing still)
//   nextDir  : the "queued" turn - the key you pressed, saved until
//              the mouse reaches a spot where that turn is possible
function resetMouse() {
  mouse = {
    col: mouseStart.col,
    row: mouseStart.row,
    x: centerX(mouseStart.col),
    y: centerY(mouseStart.row),
    dir: null,
    nextDir: null,
    moving: false,
    facingLeft: false,
    walkTicks: 0,
  };
}

function canMove(col, row, dirName) {
  const d = DIRS[dirName];
  return !isWall(col + d.dx, row + d.dy);
}

function eatAt(col, row) {
  if (grid[row][col] === ".") {
    grid[row][col] = " ";
    score += CRUMB_POINTS;
    crumbsLeft--;
    updateHud();
    soundCrumb();
  } else if (grid[row][col] === "O") {
    grid[row][col] = " ";
    startScared();
    soundBigCheese();
  }
}

// Big cheese: scare every cat that is out and about. Eating another
// big cheese while scared just restarts the 6-second timer.
function startScared() {
  scaredTicks = SCARED_TICKS;
  for (const cat of cats) {
    if (cat.penTicks === 0) cat.scared = true;
  }
}

function updateMouse() {
  // Turn around in the middle of a path (the tile we were heading to
  // becomes the tile we are leaving).
  const betweenCenters =
    mouse.x !== centerX(mouse.col) || mouse.y !== centerY(mouse.row);
  if (
    ALLOW_REVERSE &&
    betweenCenters &&
    mouse.nextDir === OPPOSITE[mouse.dir]
  ) {
    const d = DIRS[mouse.dir];
    mouse.col += d.dx;
    mouse.row += d.dy;
    mouse.dir = mouse.nextDir;
  }

  let step = MOUSE_STEP; // pixels to travel this tick
  while (step > 0) {
    const atCenter =
      mouse.x === centerX(mouse.col) && mouse.y === centerY(mouse.row);
    if (atCenter) {
      eatAt(mouse.col, mouse.row);
      // Try the queued turn first, otherwise keep going straight.
      if (mouse.nextDir && canMove(mouse.col, mouse.row, mouse.nextDir)) {
        if (
          ALLOW_REVERSE ||
          mouse.nextDir !== OPPOSITE[mouse.dir] ||
          !mouse.moving
        ) {
          mouse.dir = mouse.nextDir;
        }
      }
      if (!mouse.dir || !canMove(mouse.col, mouse.row, mouse.dir)) {
        mouse.moving = false; // wall ahead: stop on this center
        break;
      }
      mouse.moving = true;
    }

    // Slide toward the next tile's center.
    const d = DIRS[mouse.dir];
    const targetX = centerX(mouse.col + d.dx);
    const targetY = centerY(mouse.row + d.dy);
    const remaining = Math.abs(targetX - mouse.x) + Math.abs(targetY - mouse.y);
    if (step >= remaining) {
      // Arrive exactly on the center (no rounding drift), keep leftover step.
      mouse.x = targetX;
      mouse.y = targetY;
      mouse.col += d.dx;
      mouse.row += d.dy;
      step -= remaining;
    } else {
      mouse.x += d.dx * step;
      mouse.y += d.dy * step;
      step = 0;
    }
  }

  if (mouse.dir === "left") mouse.facingLeft = true;
  if (mouse.dir === "right") mouse.facingLeft = false;
  if (mouse.moving) mouse.walkTicks++;
}

// ---------------------------------------------------------------------
//  Cats
// ---------------------------------------------------------------------
// Cats move like the mouse (center to center) but never stop.
// On every tile center they look at the exits they could take.
// An "intersection" is a spot with more than one way to go (not
// counting turning back), or a dead end/wall straight ahead.
function resetCats() {
  cats = catStarts.map((start, i) => ({
    col: start.col,
    row: start.row,
    x: centerX(start.col),
    y: centerY(start.row),
    dir: null,
    randomChance: CAT_RANDOM_CHANCE[i],
    leavingPen: true, // first walk out of the box, then chase
    scared: false, // blue, slow, runs away, can be eaten
    penTicks: 0, // "pen lock": >0 means waiting in the box after being eaten
    facingLeft: false,
    walkTicks: i * WALK_FRAME_TICKS, // so the two cats don't step in sync
  }));
}

// Eaten cat: back to its start spot, wait 2 s, then walk out again.
function sendCatToPen(cat, i) {
  cat.col = catStarts[i].col;
  cat.row = catStarts[i].row;
  cat.x = centerX(cat.col);
  cat.y = centerY(cat.row);
  cat.dir = null;
  cat.scared = false;
  cat.leavingPen = true;
  cat.penTicks = PEN_LOCK_TICKS;
}

// "Manhattan distance" = steps across + steps up/down, like walking
// city blocks (no diagonal shortcuts).
function manhattan(col1, row1, col2, row2) {
  return Math.abs(col1 - col2) + Math.abs(row1 - row2);
}

// Like canMove, but once a cat is out of the box the door counts as a wall,
// so cats don't wander back in.
function catCanMove(cat, dirName) {
  if (!canMove(cat.col, cat.row, dirName)) return false;
  const nextCol = cat.col + DIRS[dirName].dx;
  const nextRow = cat.row + DIRS[dirName].dy;
  const intoDoor = nextCol === PEN_DOOR.col && nextRow === PEN_DOOR.row;
  return cat.leavingPen || !intoDoor;
}

function chooseCatDir(cat) {
  // All directions without a wall.
  let options = DIR_ORDER.filter((d) => catCanMove(cat, d));
  // No U-turns, unless that is the only way out.
  if (options.length > 1 && cat.dir) {
    options = options.filter((d) => d !== OPPOSITE[cat.dir]);
  }
  // No way out at all (only possible with a broken maze edit): stand still.
  // updateCat stops on null, so DIRS[undefined] is never used.
  if (options.length === 0) return null;
  if (options.length === 1) return options[0];

  // Sometimes just wander.
  if (Math.random() < cat.randomChance) {
    return options[Math.floor(Math.random() * options.length)];
  }

  // Otherwise pick the exit whose next tile is closest to the target.
  // A scared cat (already out of the box) does the opposite: farthest
  // from the mouse. Flipping the sign of distance turns "closest" into "farthest".
  const target = cat.leavingPen ? PEN_EXIT : mouse;
  const flee = cat.scared && !cat.leavingPen;
  let best = options[0];
  let bestRank = Infinity;
  for (const d of options) {
    const dist = manhattan(
      cat.col + DIRS[d].dx,
      cat.row + DIRS[d].dy,
      target.col,
      target.row,
    );
    const rank = flee ? -dist : dist; // lower rank = better choice
    if (rank < bestRank) {
      // "<" keeps the first in DIR_ORDER on ties
      best = d;
      bestRank = rank;
    }
  }
  return best;
}

function updateCat(cat) {
  if (cat.penTicks > 0) {
    // waiting in the box after being eaten
    cat.penTicks--;
    return;
  }
  let step = cat.scared ? SCARED_CAT_STEP : CAT_STEP;
  while (step > 0) {
    const atCenter = cat.x === centerX(cat.col) && cat.y === centerY(cat.row);
    if (atCenter) {
      if (cat.col === PEN_EXIT.col && cat.row === PEN_EXIT.row)
        cat.leavingPen = false;
      cat.dir = chooseCatDir(cat);
      if (!cat.dir) break; // boxed in on all sides (shouldn't happen)
    }

    const d = DIRS[cat.dir];
    const targetX = centerX(cat.col + d.dx);
    const targetY = centerY(cat.row + d.dy);
    const remaining = Math.abs(targetX - cat.x) + Math.abs(targetY - cat.y);
    if (step >= remaining) {
      cat.x = targetX;
      cat.y = targetY;
      cat.col += d.dx;
      cat.row += d.dy;
      step -= remaining;
    } else {
      cat.x += d.dx * step;
      cat.y += d.dy * step;
      step = 0;
    }
  }

  if (cat.dir === "left") cat.facingLeft = true;
  if (cat.dir === "right") cat.facingLeft = false;
  cat.walkTicks++;
}

function updateCats() {
  cats.forEach(updateCat);
}

// ---------------------------------------------------------------------
//  Timers, collisions, win / lose
// ---------------------------------------------------------------------
function updateTimers() {
  if (invincibleTicks > 0) invincibleTicks--;
  if (scaredTicks > 0) {
    scaredTicks--;
    if (scaredTicks === 0) cats.forEach((cat) => (cat.scared = false));
  }
}

// Touching = the two centers are less than half a tile apart.
// (Checking pixels, not tiles, means they can't slip past each other.)
function touching(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < HIT_DISTANCE;
}

function checkCollisions() {
  for (let i = 0; i < cats.length; i++) {
    const cat = cats[i];
    if (cat.penTicks > 0 || !touching(mouse, cat)) continue;

    if (cat.scared) {
      score += SCARED_CAT_POINTS;
      updateHud();
      soundEatCat();
      sendCatToPen(cat, i); // moved away, so it can't be hit twice
    } else if (invincibleTicks === 0) {
      loseLife();
      return; // everyone was reset; stop checking this tick
    }
  }
}

function loseLife() {
  lives--;
  updateHud();
  if (lives <= 0) {
    soundGameOver();
    setPhase("lost");
    return;
  }
  soundHurt();
  // Fresh round: same maze (eaten crumbs stay eaten), everyone back home.
  resetMouse();
  resetCats();
  scaredTicks = 0;
  invincibleTicks = INVINCIBLE_TICKS;
}

// Full reset, then show the start screen. Used on page load and by "Play again".
function restartGame() {
  loadMaze();
  score = 0;
  lives = START_LIVES;
  invincibleTicks = 0;
  scaredTicks = 0;
  resetMouse();
  resetCats();
  updateHud();
  setPhase("ready");
}

// ---------------------------------------------------------------------
//  Screens (start / win / game over)
// ---------------------------------------------------------------------
// One HTML panel on top of the canvas; we just swap its text.
const overlayEl = document.getElementById("overlay");
const overlayTitleEl = document.getElementById("overlay-title");
const overlayTextEl = document.getElementById("overlay-text");
const overlayHintEl = document.getElementById("overlay-hint");
const playAgainBtn = document.getElementById("play-again");

function setPhase(phase) {
  gamePhase = phase;

  if (phase === "playing") {
    overlayEl.classList.add("hidden");
    return;
  }
  overlayEl.classList.remove("hidden");

  if (phase === "ready") {
    overlayTitleEl.textContent = "Ready?"; // page title above already says "Crumb Run"
    overlayTextEl.textContent =
      "Eat every crumb. Dodge the cats!\n" +
      "Big cheese makes cats scared - catch them for 200.\n" +
      "Move: arrow keys or WASD";
    overlayHintEl.textContent = "Press any key to start";
    playAgainBtn.classList.add("hidden");
  } else {
    overlayTitleEl.textContent = phase === "won" ? "You win!" : "Game over";
    overlayTextEl.textContent = "Final score: " + score;
    overlayHintEl.textContent = "or press R / Enter / Space";
    playAgainBtn.classList.remove("hidden");
  }
}

playAgainBtn.addEventListener("click", () => {
  playAgainBtn.blur(); // so a later key press doesn't "click" it again
  restartGame();
});

// ---------------------------------------------------------------------
//  Sounds (Web Audio API - beeps made in code, no audio files)
// ---------------------------------------------------------------------
// An AudioContext is the browser's built-in sound maker. Browsers only
// let a page make sound AFTER the player presses a key or clicks, so we
// create it on the first key press (see unlockAudio in the input code).
let audioCtx = null;

function unlockAudio() {
  try {
    if (!audioCtx)
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch (err) {
    audioCtx = null; // no sound support: the game still works, just silent
  }
}

// One beep. delayMs lets us line up several beeps into a little tune.
function playTone(
  freq,
  durationMs,
  type = "square",
  delayMs = 0,
  volume = 0.06,
) {
  if (!audioCtx) return;
  try {
    const start = audioCtx.currentTime + delayMs / 1000;
    const end = start + durationMs / 1000;
    const osc = audioCtx.createOscillator(); // makes the tone
    const gain = audioCtx.createGain(); // controls the volume
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, end); // fade out (no click)
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(start);
    osc.stop(end);
  } catch (err) {
    // ignore sound errors
  }
}

// A list of [frequency, milliseconds] notes played one after another.
function playTune(notes, type, volume) {
  let delay = 0;
  for (const [freq, ms] of notes) {
    playTone(freq, ms, type, delay, volume);
    delay += ms;
  }
}

let crumbPitchHigh = false;
function soundCrumb() {
  crumbPitchHigh = !crumbPitchHigh; // alternate two notes: "tik-tok"
  playTone(crumbPitchHigh ? 880 : 660, 45, "square", 0, 0.035);
}
function soundBigCheese() {
  playTune(
    [
      [523, 70],
      [659, 70],
      [784, 70],
      [1047, 120],
    ],
    "triangle",
    0.09,
  );
}
function soundEatCat() {
  playTune(
    [
      [1200, 60],
      [1600, 60],
      [2000, 90],
    ],
    "square",
    0.05,
  );
}
function soundHurt() {
  playTune(
    [
      [440, 120],
      [330, 120],
      [220, 200],
    ],
    "sawtooth",
    0.05,
  );
}
function soundGameOver() {
  playTune(
    [
      [392, 180],
      [330, 180],
      [262, 180],
      [196, 400],
    ],
    "sawtooth",
    0.05,
  );
}
function soundWin() {
  playTune(
    [
      [523, 100],
      [659, 100],
      [784, 100],
      [1047, 140],
      [784, 100],
      [1047, 300],
    ],
    "triangle",
    0.09,
  );
}

// ---------------------------------------------------------------------
//  Input (arrow keys + WASD)
// ---------------------------------------------------------------------
const KEY_TO_DIR = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  s: "down",
  a: "left",
  d: "right",
  W: "up",
  S: "down",
  A: "left",
  D: "right",
};

// Keys that should NOT count as "any key" on the start screen.
const IGNORED_KEYS = ["Shift", "Control", "Alt", "Meta", "CapsLock", "Tab"];
const PLAY_AGAIN_KEYS = ["r", "R", "Enter", " "];
const SCROLL_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "];

window.addEventListener("keydown", (event) => {
  if (SCROLL_KEYS.includes(event.key)) event.preventDefault(); // no page scrolling
  if (event.repeat && gamePhase !== "playing") return; // ignore held-down keys on screens

  if (gamePhase === "ready") {
    if (IGNORED_KEYS.includes(event.key) || /^F\d+$/.test(event.key)) return;
    event.preventDefault(); // e.g. Enter shouldn't also press a button
    unlockAudio();
    setPhase("playing"); // this first key only starts; it doesn't move
    return;
  }

  if (gamePhase === "won" || gamePhase === "lost") {
    if (PLAY_AGAIN_KEYS.includes(event.key)) {
      event.preventDefault();
      restartGame(); // back to the start screen
    }
    return;
  }

  // Cheat (testing only): eat every crumb at once -> win screen next tick.
  if (CHEATS_ON && (event.key === "c" || event.key === "C")) {
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (grid[row][col] === ".") {
          grid[row][col] = " "; // not eatAt(): 105 beeps at once would be LOUD
          score += CRUMB_POINTS;
          crumbsLeft--;
        }
      }
    }
    updateHud();
    return;
  }

  // Playing: steer the mouse.
  const dirName = KEY_TO_DIR[event.key];
  if (dirName) mouse.nextDir = dirName;
});

// ---------------------------------------------------------------------
//  HUD
// ---------------------------------------------------------------------
const scoreEl = document.getElementById("score");
const livesEl = document.getElementById("lives");
function updateHud() {
  scoreEl.textContent = score;
  livesEl.textContent = lives;
}

// ---------------------------------------------------------------------
//  Drawing
// ---------------------------------------------------------------------
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

function drawMaze() {
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x = col * TILE;
      const y = row * TILE;
      const ch = grid[row][col];
      if (ch === "#") drawSprite(ctx, "wall", x, y);
      else if (ch === ".") drawSprite(ctx, "crumb", x, y);
      else if (ch === "O") drawSprite(ctx, "bigCheese", x, y);
    }
  }
}

function drawMouse() {
  // Blink while invincible: skip drawing on every other short stretch.
  if (
    invincibleTicks > 0 &&
    Math.floor(invincibleTicks / BLINK_TICKS) % 2 === 0
  )
    return;
  const frame =
    Math.floor(mouse.walkTicks / WALK_FRAME_TICKS) % 2 === 0
      ? "mouse1"
      : "mouse2";
  // x, y is the center; the sprite is drawn from its top-left corner.
  drawSprite(
    ctx,
    frame,
    Math.round(mouse.x - TILE / 2),
    Math.round(mouse.y - TILE / 2),
    mouse.facingLeft,
  );
}

function drawCats() {
  for (const cat of cats) {
    let frame =
      Math.floor(cat.walkTicks / WALK_FRAME_TICKS) % 2 === 0 ? "cat1" : "cat2";
    // Scared: blue sprite that flashes between full and see-through.
    const flashDim =
      cat.scared && Math.floor(scaredTicks / FLASH_TICKS) % 2 === 0;
    if (cat.scared) frame = "scaredCat";
    if (flashDim) ctx.globalAlpha = 0.45;
    drawSprite(
      ctx,
      frame,
      Math.round(cat.x - TILE / 2),
      Math.round(cat.y - TILE / 2),
      cat.facingLeft,
    );
    ctx.globalAlpha = 1;
  }
}

function draw() {
  ctx.fillStyle = "#0b0b16"; // dark background
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawMaze();
  drawCats();
  drawMouse(); // mouse drawn last so it's on top
}

// ---------------------------------------------------------------------
//  Game loop
// ---------------------------------------------------------------------
// Drawing happens every screen refresh (could be 60, 120, 144 per sec).
// Game logic runs in FIXED steps of 1/60 sec, so the mouse moves at the
// same speed on every monitor. The "accumulator" is a piggy bank of
// time: we add real time in, and spend it in 1/60-sec chunks.
function update() {
  if (gamePhase !== "playing") return; // frozen on start / win / game over
  updateTimers();
  updateMouse(); // mouse first, so cats aim at where it is now
  updateCats();
  checkCollisions(); // may end the game ("lost") before the win check
  // Win check last: a cat touching you on the same tick as your last
  // crumb still counts. Losing your LAST life that tick = game over.
  if (gamePhase === "playing" && crumbsLeft === 0) {
    soundWin();
    setPhase("won");
  }
}

let lastTime = null;
let accumulator = 0;

function loop(now) {
  if (lastTime === null) lastTime = now;
  // Cap the time jump so switching tabs doesn't make the game "catch up" wildly.
  accumulator += Math.min(now - lastTime, 250);
  lastTime = now;

  while (accumulator >= TICK_MS) {
    update();
    accumulator -= TICK_MS;
  }
  draw();
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------------
//  Start
// ---------------------------------------------------------------------
restartGame(); // load maze, reset everything, show start screen
requestAnimationFrame(loop);
