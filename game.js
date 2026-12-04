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
const GOLD_CRUMB_POINTS = 50; // rare "*" tiles; Cheese Rush multiplies this too
const ALLOW_REVERSE = true; // true = mouse can turn around mid-path
const WALK_FRAME_TICKS = 8; // swap walk frame every 8 ticks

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
// The cat box door and the tile just outside it differ per map: see LEVELS.

// Lives, power-ups, timers (timers count game ticks: 60 ticks = 1 second)
const START_LIVES = 3;
const INVINCIBLE_TICKS = 2.5 * TICKS_PER_SEC; // safe time after being caught
const SCARED_TICKS = 6 * TICKS_PER_SEC; // how long big cheese scares cats
const PEN_LOCK_TICKS = 2 * TICKS_PER_SEC; // eaten cat waits in the box
const SCARED_CAT_SPEED = 2; // tiles per second (~60%)
const SCARED_CAT_STEP = (SCARED_CAT_SPEED * TILE) / TICKS_PER_SEC; // 0.8 px/tick
const SCARED_CAT_POINTS = 200;
const HIT_DISTANCE = TILE / 2; // centers closer than this = touching

// Floating score text ("+10" that rises and fades)
const FLOAT_TEXT_TICKS = 40; // how long it stays (40 ticks = 2/3 s)
const FLOAT_TEXT_RISE = 0.4; // pixels it moves up per tick
const FLOAT_TEXT_MAX = 20; // never keep more than this many

// High score, saved in the browser (localStorage = a tiny notebook the
// browser keeps for this page, so it survives a refresh)
const BEST_SCORE_KEY = "crumbRunBest";

// Mouse holes: "paired tiles". Step onto one hole and you pop out of its
// partner. Each letter's partner:
const HOLE_PARTNER = { a: "b", b: "a", c: "d", d: "c", e: "f", f: "e" };
const HOLE_GRACE_TICKS = 24; // ~0.4 s after a jump: no second jump
const HOLE_INVINCIBLE_TICKS = 24; // ~0.4 s: cats can't hurt you right after a jump

// Cheese Rush (combo): the "combo window" is how long you have after one
// crumb to eat the next. Make it in time and the multiplier goes up.
// 1 second = 4 tiles of mouse travel (4 tiles/sec). A crumb row chains
// easily, but a run of 4+ empty tiles (backtracking, dodging a cat) breaks
// it. 2 s (8 tiles) was too forgiving: x5 nearly all game.
const COMBO_WINDOW_TICKS = 1 * TICKS_PER_SEC;
const COMBO_MAX = 5; // x5 at most

// Hit flash: the game turns briefly red when a cat catches you.
const HURT_FLASH_TICKS = 15; // 0.25 s
const GAME_OVER_FLASH_TICKS = Math.round(HURT_FLASH_TICKS * 1.5); // a bit longer
const BLINK_TICKS = 6; // mouse blink speed when invincible
const FLASH_TICKS = 9; // scared cat flash (~150 ms)
const WIN_CELEBRATE_TICKS = 24; // 0.4 s sparkle on the last crumb before the win screen
const WIN_SPARKLE_COUNT = 8;

// End-screen headlines: one is picked at random each time. Keep win and
// lose lines obviously different so the result is clear at a glance.
const WIN_TITLES = [
  "Heist complete!",
  "House cleared!",
  "Every crumb accounted for",
  "The cats are filing a complaint",
  "Mission: Crumblished!",
];
const LOSE_TITLES = [
  "Busted!",
  "Caught whisker-deep",
  "House security wins this round",
  "The cats send their regards",
  "Evicted from the crumbs",
];
const OVERLAY_TITLE_MIN_PX = 18; // shrink long headlines to fit; short ones stay at CSS size

// ---------------------------------------------------------------------
//  Maze maps (15 x 15 each)
// ---------------------------------------------------------------------
//  #  wall          .  crumb        O  big cheese
//  *  gold crumb (+50, counts toward the win like a crumb)
//  (space) empty    S  mouse start  1 / 2  cat starts
//  a / b  mouse hole pair (also c / d, e / f for more pairs)
//
// LEVELS: every map has 100 crumbs (. + *, 5 of them gold), 4 big cheese,
// one hole pair and a cat box. penDoor = the box's gap (one-way: out only),
// penExit = the open tile just outside it, where cats start chasing.
// The map is a surprise: page load and "New map" pick one at random, and
// the name is never shown (it's only for reading the code and the tests).
const LEVELS = [
  {
    name: "Pantry",
    map: [
      "###############",
      "#O...#.......O#",
      "#.##.#.###.#.##",
      "#a......*#....#",
      "###.###.##.##.#",
      "#...#*.....#..#",
      "#.###.####.#.##",
      "#...S....#....#",
      "#.#.##.#.####.#",
      "#*..#.... 12#.#",
      "#.#.#.##.####.#",
      "#.#...#O....#b#",
      "#.#.#.#.###...#",
      "#O......*...#*#",
      "###############",
    ],
    penExit: { col: 8, row: 9 },
    penDoor: { col: 9, row: 9 },
  },
  {
    name: "Cellar", // cat box at the top, door facing down
    map: [
      "###############",
      "#a....#O.....*#",
      "#.##.######.#.#",
      "#....#1#...#..#",
      "##.#.#2#.#.#.##",
      "#..#.# #.#...O#",
      "#.##.......##.#",
      "#....#.#.#...*#",
      "#.##.#.#.#.##.#",
      "#*.#...#S..#..#",
      "#.##.#####.#.##",
      "#O...#...#.#..#",
      "#.##...#...#.O#",
      "#..*.#.*.#...b#",
      "###############",
    ],
    penExit: { col: 6, row: 6 },
    penDoor: { col: 6, row: 5 },
  },
  {
    name: "Garden", // cat box low on the left, door facing right
    map: [
      "###############",
      "#*...##*....O.#",
      "#.##.#..##.#..#",
      "#.#....#....#.#",
      "#...##.#.##...#",
      "##.#...a.#..#.#",
      "#O.#.###.#.##.#",
      "#..#...S...#..#",
      "#.###.#.#.##.##",
      "#..*#.#.#....*#",
      "####..#...##..#",
      "#12 .####.#..##",
      "####.##.b.#...#",
      "#O....#....*.O#",
      "###############",
    ],
    penExit: { col: 4, row: 11 },
    penDoor: { col: 3, row: 11 },
  },
  {
    name: "Attic", // cat box at the bottom, door facing up
    map: [
      "###############",
      "#O.....*....#O#",
      "#.##....##.#..#",
      "#.#...#....#.##",
      "#...#.#.##...a#",
      "##.##...#..##.#",
      "#....##.#.#..*#",
      "#*##..S...#.#.#",
      "#..#.###.##.#.#",
      "#b.#*..#......#",
      "#.##.#...#.##.#",
      "#O...## ##...*#",
      "#.##.##2##.##.#",
      "#....##1##..O.#",
      "###############",
    ],
    penExit: { col: 7, row: 10 },
    penDoor: { col: 7, row: 11 },
  },
  {
    name: "Shed", // cat box on the right, door facing up
    map: [
      "###############",
      "#.....#*....O.#",
      "#.#.#...##.#..#",
      "#.#.#.#....#.##",
      "#O..#.#.##...b#",
      "##.##.#...#...#",
      "#..*..##### #.#",
      "#.#.#.S..##2#.#",
      "#.#a#.##.##1#.#",
      "#...#..*.####.#",
      "#.##..#....##.#",
      "#.#..##.##.##.#",
      "#O..#...*#....#",
      "#..*..#....#O.#",
      "###############",
    ],
    penExit: { col: 11, row: 5 },
    penDoor: { col: 11, row: 6 },
  },
];
let levelIndex = 0; // which LEVELS entry is loaded (picked at random)

// A random map that is not the current one, so "New map" always changes the layout.
function pickRandomLevel() {
  const others = LEVELS.map((_, i) => i).filter((i) => i !== levelIndex);
  if (others.length === 0) return levelIndex; // only one map: New map stays on it
  return others[Math.floor(Math.random() * others.length)];
}

// ---------------------------------------------------------------------
//  Game state
// ---------------------------------------------------------------------
let grid = []; // grid[row][col] = one maze character
let mouseStart = null; // { col, row }
let catStarts = []; // [{ col, row }, { col, row }]
let penExit = null; // current map's tile outside the cat box door
let penDoor = null; // current map's door gap
let score = 0;
let mouse = null; // created by resetMouse()
let cats = []; // created by resetCats()
let lives = START_LIVES;
let crumbsLeft = 0; // win when this hits 0
let gamePhase = "ready"; // "ready" (start screen) | "playing" | "won" | "lost"

// Timers: each counts DOWN one per tick. 0 = off.
let invincibleTicks = 0; // >0: cats can't hurt the mouse (it blinks)
let scaredTicks = 0; // >0: big cheese power is active

let floatTexts = []; // [{ x, y, text, ticks, color }]
let holes = {}; // hole letter -> { col, row }, e.g. holes.a = { col: 1, row: 3 }
let holeGraceTicks = 0; // >0: just used a hole, can't use another yet
let comboMultiplier = 1; // crumb points are multiplied by this
let comboTicks = 0; // >0: combo window still open
let maxComboThisRun = 1; // highest Rush reached this game (shown on the end screen)
let hurtFlashTicks = 0; // >0: red flash on screen
let hurtFlashLength = HURT_FLASH_TICKS; // full length of the current flash (for fading)
let winCelebrateTicks = 0; // >0: last crumb eaten, sparkle playing, win screen next
let winSparkleTile = null; // { col, row } of the last crumb eaten
let bestScore = 0;
let bestScoreSaved = true; // false if the browser won't let us save
let newBestThisGame = false;

// Read the current level's map into `grid`, remember start spots, and blank them out.
function loadMaze() {
  const level = LEVELS[levelIndex];
  grid = [];
  catStarts = [];
  crumbsLeft = 0;
  holes = {};
  penExit = level.penExit;
  penDoor = level.penDoor;
  for (let row = 0; row < ROWS; row++) {
    const line = level.map[row];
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
      } else if (HOLE_PARTNER[ch]) {
        // Mouse hole: stays in the grid as its letter (it's floor, not wall).
        if (holes[ch]) console.warn(`Maze has more than one "${ch}" hole`);
        holes[ch] = { col, row };
      }
      if (ch === "." || ch === "*") crumbsLeft++;
      cells.push(ch);
    }
    grid.push(cells);
  }
  for (const letter in holes) {
    if (!holes[HOLE_PARTNER[letter]]) {
      console.warn(`Hole "${letter}" has no partner "${HOLE_PARTNER[letter]}"`);
    }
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
    crumbsLeft--;
    scoreCrumb(col, row);
  } else if (grid[row][col] === "*") {
    grid[row][col] = " ";
    crumbsLeft--;
    scoreCrumb(col, row, GOLD_CRUMB_POINTS, "#ffb000");
  } else if (grid[row][col] === "O") {
    grid[row][col] = " ";
    startScared();
    soundBigCheese();
    addFloatText(centerX(col), centerY(row), "POWER!", "#7f8cff");
  }
  if (crumbsLeft === 0 && !winSparkleTile) winSparkleTile = { col, row }; // the last crumb
}

// Points for one crumb, with Cheese Rush: still inside the combo window
// from the last crumb -> multiplier +1 (up to COMBO_MAX), else back to x1.
// Every crumb reopens the window. Gold crumbs pass a bigger base and color.
function scoreCrumb(col, row, basePoints = CRUMB_POINTS, color = "#ffd93d") {
  comboMultiplier =
    comboTicks > 0 ? Math.min(comboMultiplier + 1, COMBO_MAX) : 1;
  comboTicks = COMBO_WINDOW_TICKS;
  maxComboThisRun = Math.max(maxComboThisRun, comboMultiplier); // remember the peak
  const points = basePoints * comboMultiplier;
  score += points;
  updateHud();
  soundCrumb();
  const label =
    comboMultiplier > 1 ? "+" + points + " x" + comboMultiplier : "+" + points;
  addFloatText(centerX(col), centerY(row), label, color);
}

function resetCombo() {
  comboMultiplier = 1;
  comboTicks = 0;
}

// Big cheese: scare every cat that is out and about. Eating another
// big cheese while scared just restarts the 6-second timer.
function startScared() {
  scaredTicks = SCARED_TICKS;
  for (const cat of cats) {
    if (cat.penTicks === 0) cat.scared = true;
  }
  updateHud(); // show the power countdown
}

// ---------------------------------------------------------------------
//  Floating score text
// ---------------------------------------------------------------------
// x, y are canvas pixels (the center of where it starts).
function addFloatText(x, y, text, color) {
  floatTexts.push({ x, y, text, color, ticks: FLOAT_TEXT_TICKS });
  if (floatTexts.length > FLOAT_TEXT_MAX) floatTexts.shift(); // drop the oldest
}

function updateFloatTexts() {
  for (const ft of floatTexts) {
    ft.ticks--;
    ft.y -= FLOAT_TEXT_RISE;
  }
  floatTexts = floatTexts.filter((ft) => ft.ticks > 0);
}

// ---------------------------------------------------------------------
//  High score
// ---------------------------------------------------------------------
// Some browsers block localStorage for files opened from disk (file://).
// try/catch means the game still works; it just can't remember the best.
function loadBestScore() {
  try {
    bestScore = Number(localStorage.getItem(BEST_SCORE_KEY)) || 0;
    bestScoreSaved = true;
  } catch (err) {
    bestScoreSaved = false;
  }
}

// Called when a game ends. Returns true if this is a new record.
function recordBestScore() {
  if (score <= bestScore) return false;
  bestScore = score;
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(bestScore));
  } catch (err) {
    bestScoreSaved = false;
  }
  return true;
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
      // Only ARRIVING on a hole jumps you, so standing on one (or popping
      // out of one) never sends you back.
      tryTeleportHole();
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

// If the mouse is on a hole, pop it out at the partner hole (same direction).
// Grace rule: after a jump, no new jump for HOLE_GRACE_TICKS, so you can
// never bounce a -> b -> a in one go.
function tryTeleportHole() {
  const partnerLetter = HOLE_PARTNER[grid[mouse.row][mouse.col]];
  if (!partnerLetter || holeGraceTicks > 0) return;
  const exit = holes[partnerLetter];
  if (!exit) return; // hole without a partner: just floor

  mouse.col = exit.col;
  mouse.row = exit.row;
  mouse.x = centerX(exit.col);
  mouse.y = centerY(exit.row);
  holeGraceTicks = HOLE_GRACE_TICKS;
  // A cat could be waiting at the exit; a tiny safe moment keeps it fair.
  invincibleTicks = Math.max(invincibleTicks, HOLE_INVINCIBLE_TICKS);
  soundWhoosh();
  addFloatText(mouse.x, mouse.y - 6, "WHOOSH", "#d6e4ff");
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
    catKind: i === 0 ? "catA" : "catB", // which art: ginger tabby or round-ear cat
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
  const intoDoor = nextCol === penDoor.col && nextRow === penDoor.row;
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
  const target = cat.leavingPen ? penExit : mouse;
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
      if (cat.col === penExit.col && cat.row === penExit.row)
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

// True when a chasing cat on open floor is exactly one tile (up/down/left/right)
// from the mouse. Used only for the "alert" sprite; no gameplay effect.
function isCatAdjacentToMouse(cat) {
  if (cat.scared || cat.leavingPen || cat.penTicks > 0) return false;
  if (isWall(cat.col, cat.row) || isWall(mouse.col, mouse.row)) return false;
  return Math.abs(cat.col - mouse.col) + Math.abs(cat.row - mouse.row) === 1;
}

function updateCats() {
  cats.forEach(updateCat);
}

// ---------------------------------------------------------------------
//  Timers, collisions, win / lose
// ---------------------------------------------------------------------
function updateTimers() {
  if (invincibleTicks > 0) invincibleTicks--;
  if (holeGraceTicks > 0) holeGraceTicks--;
  if (comboTicks > 0) {
    comboTicks--;
    if (comboTicks === 0) {
      comboMultiplier = 1; // too slow: the rush is over
      updateHud();
    }
  }
  if (scaredTicks > 0) {
    scaredTicks--;
    if (scaredTicks === 0) cats.forEach((cat) => (cat.scared = false));
    // Refresh the "Power: Ns" countdown once per second (and when it hits 0).
    if (scaredTicks % TICKS_PER_SEC === 0) updateHud();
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
      addFloatText(cat.x, cat.y, "+" + SCARED_CAT_POINTS, "#d6e4ff");
      sendCatToPen(cat, i); // moved away, so it can't be hit twice
    } else if (invincibleTicks === 0) {
      loseLife();
      return; // everyone was reset; stop checking this tick
    }
  }
}

function loseLife() {
  lives--;
  resetCombo(); // getting caught ends the rush
  updateHud();
  if (lifeEls[lives]) lifeEls[lives].classList.add("poof"); // the icon just lost animates away
  if (lives <= 0) {
    startHurtFlash(GAME_OVER_FLASH_TICKS);
    setPhase("lost"); // stops the music first
    soundGameOver();
    return;
  }
  startHurtFlash(HURT_FLASH_TICKS);
  soundHurt();
  // Fresh round: same maze (eaten crumbs stay eaten), everyone back home.
  resetMouse();
  resetCats();
  scaredTicks = 0;
  invincibleTicks = INVINCIBLE_TICKS;
  updateHud(); // hides the power countdown
}

function startHurtFlash(ticks) {
  hurtFlashTicks = ticks;
  hurtFlashLength = ticks;
}

// Full reset, then show the start screen. Used on page load and "New map"
// (newMap: true picks a different random map) and "Play again" (same map).
function restartGame({ newMap = false } = {}) {
  if (newMap) levelIndex = pickRandomLevel();
  loadMaze();
  score = 0;
  lives = START_LIVES;
  invincibleTicks = 0;
  scaredTicks = 0;
  floatTexts = [];
  holeGraceTicks = 0;
  resetCombo();
  maxComboThisRun = 1;
  hurtFlashTicks = 0;
  winCelebrateTicks = 0;
  winSparkleTile = null;
  newBestThisGame = false;
  loadBestScore(); // keeps the best; just re-reads it
  resetMouse();
  resetCats();
  setPhase("ready");
}

// ---------------------------------------------------------------------
//  Screens (start / win / game over)
// ---------------------------------------------------------------------
// One HTML panel on top of the canvas; we just swap its text.
const overlayEl = document.getElementById("overlay");
const panelEl = document.getElementById("panel");
const overlayTitleEl = document.getElementById("overlay-title");
const overlayTextEl = document.getElementById("overlay-text");
const overlayHintEl = document.getElementById("overlay-hint");
const playAgainBtn = document.getElementById("play-again");
const newMapBtn = document.getElementById("new-map");
const introEl = document.getElementById("intro");

// Start-screen tip icons reuse the real sprites, so they always match the maze.
[
  ["icon-crumb", "goldCrumb"],
  ["icon-hole", "mouseHole"],
  ["icon-cheese", "bigCheese"],
].forEach(([id, sprite]) => {
  const img = SPRITE_IMAGES[sprite];
  if (img && img.toDataURL) document.getElementById(id).src = img.toDataURL();
});

// One random headline from WIN_TITLES / LOSE_TITLES.
function pickTitle(titles) {
  return titles[Math.floor(Math.random() * titles.length)];
}

// Long end-screen titles stay on one line (see #overlay-title in style.css).
// Short titles keep the CSS font size; long ones shrink down to OVERLAY_TITLE_MIN_PX.
function fitOverlayTitle() {
  if (
    !overlayTitleEl?.style ||
    !panelEl ||
    typeof getComputedStyle !== "function"
  )
    return;
  overlayTitleEl.style.fontSize = "";
  const panelStyle = getComputedStyle(panelEl);
  const clientW = panelEl.clientWidth;
  if (clientW == null || clientW <= 0) return; // stub DOM in Node tests has no real layout
  const maxW =
    clientW -
    parseFloat(panelStyle.paddingLeft) -
    parseFloat(panelStyle.paddingRight);
  if (!(maxW > 0)) return;

  let size = parseFloat(getComputedStyle(overlayTitleEl).fontSize);
  while (overlayTitleEl.scrollWidth > maxW && size > OVERLAY_TITLE_MIN_PX) {
    size--;
    overlayTitleEl.style.fontSize = size + "px";
  }
}

function setPhase(phase) {
  const previousPhase = gamePhase;
  gamePhase = phase;

  // Music only plays during "playing". Every other phase stops it, so it
  // can't keep going behind the pause / win / game-over / start screens.
  if (phase === "playing") {
    // From the start screen, wait for the start jingle. From pause, go now.
    startGameplayMusic(previousPhase === "ready" ? START_JINGLE_MS : 0);
  } else {
    stopGameplayMusic();
  }

  if (phase === "won" || phase === "lost") newBestThisGame = recordBestScore();
  updateHud(); // best score, and power countdown only while playing

  if (phase === "playing") {
    overlayEl.classList.add("hidden");
    return;
  }
  overlayEl.classList.remove("hidden");

  // The start screen uses its own laid-out #intro block (see index.html);
  // the other screens use the plain text + hint lines.
  const isReady = phase === "ready";
  introEl.classList[isReady ? "remove" : "add"]("hidden");
  overlayTextEl.classList[isReady ? "add" : "remove"]("hidden");
  overlayHintEl.classList[isReady ? "add" : "remove"]("hidden");

  if (isReady) {
    overlayTitleEl.textContent = "TONIGHT'S HEIST"; // page title above already says "Crumb Run"
    playAgainBtn.classList.add("hidden");
    newMapBtn.classList.add("hidden");
  } else if (phase === "paused") {
    overlayTitleEl.textContent = "Paused";
    overlayTextEl.textContent = "Take a breath. The cats are waiting.";
    overlayHintEl.textContent = "Press P to continue";
    playAgainBtn.classList.add("hidden");
    newMapBtn.classList.add("hidden");
  } else {
    overlayTitleEl.textContent = pickTitle(
      phase === "won" ? WIN_TITLES : LOSE_TITLES,
    );
    overlayTextEl.textContent =
      (phase === "won" ? LEVELS[levelIndex].name + " secured\n" : "") + // map revealed on win only
      "Final score: " +
      score +
      (maxComboThisRun > 1 ? "\nBest Rush: x" + maxComboThisRun : "") + // skip if never above x1
      (newBestThisGame ? "\nNew best score!" : "");
    overlayHintEl.textContent = "R / Enter / Space: same map · N: new map";
    playAgainBtn.classList.remove("hidden");
    newMapBtn.classList.remove("hidden");
  }
  fitOverlayTitle();
}

window.addEventListener("resize", () => {
  if (!overlayEl.classList.contains("hidden")) fitOverlayTitle();
});

playAgainBtn.addEventListener("click", () => {
  playAgainBtn.blur(); // so a later key press doesn't "click" it again
  restartGame({ newMap: false });
});
newMapBtn.addEventListener("click", () => {
  newMapBtn.blur();
  restartGame({ newMap: true });
});

// ---------------------------------------------------------------------
//  Sounds (Web Audio API - beeps made in code, no audio files)
// ---------------------------------------------------------------------
// An AudioContext is the browser's built-in sound maker. Browsers only
// let a page make sound AFTER the player presses a key or clicks, so we
// create it on the first key press (see unlockAudio in the input code).
let audioCtx = null;
// Every sound goes through masterBus, a volume knob in front of the speakers.
// Mute (M key) turns that knob to 0, so even notes already playing go quiet.
let masterBus = null;
let audioMuted = false;

function unlockAudio() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      masterBus = audioCtx.createGain();
      masterBus.gain.value = audioMuted ? 0 : 1;
      masterBus.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch (err) {
    audioCtx = null; // no sound support: the game still works, just silent
    masterBus = null;
  }
}

function toggleMute() {
  audioMuted = !audioMuted;
  if (masterBus) masterBus.gain.value = audioMuted ? 0 : 1;
  mutedEl.textContent = audioMuted ? "Muted (M)" : "";
}

// One beep. delayMs lets us line up several beeps into a little tune.
// output = which volume knob to go through (default: masterBus).
function playTone(
  freq,
  durationMs,
  type = "square",
  delayMs = 0,
  volume = 0.06,
  output = masterBus,
) {
  if (!audioCtx || !output || audioMuted) return;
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
    gain.connect(output);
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

// ---------------------------------------------------------------------
//  Music (gameplay loop)
// ---------------------------------------------------------------------
// A quiet bass line: each bar is 8 notes, one every MUSIC_STEP_MS.
// A timer plays the next bar every MUSIC_BAR_MS, forever, until stopped.
// The music has its own volume knob (musicBus) so stopping it is easy:
// turn that knob down and throw it away. Notes already queued go silent.
const START_JINGLE_MS = 900;
const MUSIC_STEP_MS = 200;
const MUSIC_BAR_MS = 8 * MUSIC_STEP_MS; // 1.6 s
const MUSIC_VOLUME = 0.03;
const MUSIC_BARS = [
  [131, 196, 262, 196, 110, 165, 220, 165], // C  ... A minor
  [87, 131, 175, 131, 98, 147, 196, 147], //   F  ... G
];

let musicBus = null;
let musicStartTimer = null;
let musicLoopTimer = null;
let musicBarIndex = 0;

function playMusicBar() {
  if (!musicBus) return;
  const bar = MUSIC_BARS[musicBarIndex % MUSIC_BARS.length];
  bar.forEach((freq, i) => {
    playTone(
      freq,
      MUSIC_STEP_MS * 0.8,
      "triangle",
      i * MUSIC_STEP_MS,
      MUSIC_VOLUME,
      musicBus,
    );
  });
  musicBarIndex++;
}

function startGameplayMusic(delayMs) {
  stopGameplayMusic(); // never run two loops at once
  if (!audioCtx || !masterBus) return;
  musicBus = audioCtx.createGain();
  musicBus.gain.value = 1;
  musicBus.connect(masterBus);
  musicBarIndex = 0;
  musicStartTimer = setTimeout(() => {
    playMusicBar();
    musicLoopTimer = setInterval(playMusicBar, MUSIC_BAR_MS);
  }, delayMs);
}

function stopGameplayMusic() {
  clearTimeout(musicStartTimer);
  clearInterval(musicLoopTimer);
  musicStartTimer = null;
  musicLoopTimer = null;
  if (musicBus) {
    try {
      // Quick fade (about 0.05 s) instead of a hard cut, to avoid a click.
      musicBus.gain.setTargetAtTime(0, audioCtx.currentTime, 0.02);
    } catch (err) {
      // ignore sound errors
    }
    musicBus = null;
  }
}

// ---------------------------------------------------------------------
//  Sound effects
// ---------------------------------------------------------------------
function soundWhoosh() {
  // Quick slide down then up: "fwoop"
  playTune(
    [
      [900, 40],
      [600, 40],
      [400, 40],
      [700, 40],
      [1100, 60],
    ],
    "sine",
    0.08,
  );
}
function soundStartJingle() {
  playTune(
    [
      [523, 110],
      [659, 110],
      [784, 110],
      [1047, 220],
      [784, 110],
      [1047, 240],
    ],
    "square",
    0.04,
  );
  playTune(
    [
      [131, 330],
      [196, 330],
      [262, 240],
    ],
    "triangle",
    0.07,
  ); // bass under it
}

let crumbPitchHigh = false;
function soundCrumb() {
  crumbPitchHigh = !crumbPitchHigh; // alternate two notes: "tik-tok"
  // During a rush each step up the multiplier raises the pitch a little.
  const rushLift = 1 + (comboMultiplier - 1) * 0.08;
  playTone((crumbPitchHigh ? 880 : 660) * rushLift, 45, "square", 0, 0.035);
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
// Win / game over: a tune plus a bass line playing at the same time.
function soundGameOver() {
  playTune(
    [
      [392, 220],
      [370, 220],
      [349, 220],
      [330, 260],
      [262, 220],
      [247, 220],
      [196, 700],
    ],
    "sawtooth",
    0.045,
  );
  playTune(
    [
      [98, 660],
      [82, 480],
      [65, 1140],
    ],
    "triangle",
    0.08,
  );
}
function soundWin() {
  playTune(
    [
      [523, 110],
      [659, 110],
      [784, 110],
      [1047, 220],
      [988, 110],
      [1047, 110],
      [1175, 110],
      [1319, 160],
      [1047, 160],
      [1319, 480],
    ],
    "square",
    0.04,
  );
  playTune(
    [
      [131, 330],
      [175, 330],
      [196, 330],
      [262, 800],
    ],
    "triangle",
    0.08,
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
const PLAY_AGAIN_KEYS = ["r", "R", "Enter", " "]; // same map
const NEW_MAP_KEYS = ["n", "N"];
const SCROLL_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "];

window.addEventListener("keydown", (event) => {
  if (SCROLL_KEYS.includes(event.key)) event.preventDefault(); // no page scrolling
  if (event.repeat && gamePhase !== "playing") return; // ignore held-down keys on screens

  // M = mute / unmute, in any phase (on the start screen it does NOT start).
  if (event.key === "m" || event.key === "M") {
    if (!event.repeat) toggleMute();
    return;
  }

  // P = pause / unpause. Only between "playing" and "paused"; on the
  // start, win and game-over screens it does nothing.
  if (event.key === "p" || event.key === "P") {
    if (event.repeat) return;
    if (gamePhase === "playing") setPhase("paused");
    else if (gamePhase === "paused") setPhase("playing");
    return;
  }

  // Paused: every other key is ignored (no queued turns).
  if (gamePhase === "paused") return;

  if (gamePhase === "ready") {
    if (IGNORED_KEYS.includes(event.key) || /^F\d+$/.test(event.key)) return;
    event.preventDefault(); // e.g. Enter shouldn't also press a button
    unlockAudio();
    soundStartJingle();
    setPhase("playing"); // starts the music loop; this key doesn't move the mouse
    return;
  }

  if (gamePhase === "won" || gamePhase === "lost") {
    if (PLAY_AGAIN_KEYS.includes(event.key)) {
      event.preventDefault();
      restartGame({ newMap: false }); // back to the start screen, same map
    } else if (NEW_MAP_KEYS.includes(event.key)) {
      event.preventDefault();
      restartGame({ newMap: true }); // start screen of a different random map
    }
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
// One mouse icon per life (life-0 .. life-2 in index.html), using the real sprite.
const lifeEls = [0, 1, 2].map((i) => document.getElementById("life-" + i));
// Both walk frames, so the life mice can walk in place while playing.
const lifeFrameSrc = ["mouse1", "mouse2"].map((name) => {
  const img = SPRITE_IMAGES[name];
  return img && img.toDataURL ? img.toDataURL() : null;
});
const LIFE_FRAME_TICKS = 2 * WALK_FRAME_TICKS; // a bit slower than the real mouse
const lifeReducedMotion =
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;
let lifeFrame = -1;
let lifeFrameTicks = 0;
function setLifeFrame(frame) {
  if (frame === lifeFrame || !lifeFrameSrc[frame]) return; // only touch the DOM on a change
  lifeFrame = frame;
  lifeEls.forEach((el) => (el.src = lifeFrameSrc[frame]));
}
// Called every playing tick from update(): swap legs every LIFE_FRAME_TICKS.
function updateLifeIcons() {
  if (lifeReducedMotion) return;
  lifeFrameTicks++;
  setLifeFrame(Math.floor(lifeFrameTicks / LIFE_FRAME_TICKS) % 2);
}
setLifeFrame(0);
const mutedEl = document.getElementById("muted");
const bestEl = document.getElementById("best");
const powerEl = document.getElementById("power");
const rushEl = document.getElementById("rush");
function updateHud() {
  scoreEl.textContent = score;
  livesEl.setAttribute("aria-label", "Lives: " + lives);
  // Life icons hop only while playing (see #lives.playing in style.css).
  if (gamePhase === "playing") livesEl.classList.add("playing");
  else {
    livesEl.classList.remove("playing");
    setLifeFrame(0); // stand still (legs together) off the playing screen
  }
  // Icons past the remaining lives are hidden ("lost"); "poof" is added by loseLife().
  lifeEls.forEach((el, i) => {
    if (i < lives) {
      el.classList.remove("lost");
      el.classList.remove("poof");
    } else {
      el.classList.add("lost");
    }
  });
  bestEl.textContent = bestScoreSaved ? bestScore : "-";
  // Power countdown: only while the big cheese power is on (and not on end screens).
  const inGame = gamePhase === "playing" || gamePhase === "paused";
  const showPower = scaredTicks > 0 && inGame;
  powerEl.textContent = showPower
    ? "Power: " + Math.ceil(scaredTicks / TICKS_PER_SEC) + "s"
    : "";
  // Cheese Rush: only shown at x2 or more.
  rushEl.textContent =
    inGame && comboMultiplier > 1 ? "Rush: x" + comboMultiplier : "";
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
      else if (ch === "*") drawSprite(ctx, "goldCrumb", x, y);
      else if (ch === "O") drawSprite(ctx, "bigCheese", x, y);
      else if (HOLE_PARTNER[ch]) drawSprite(ctx, "mouseHole", x, y);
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
    // catKind picks the art ("catA" or "catB"); walk frames are 1 and 2.
    let frame =
      cat.catKind +
      (Math.floor(cat.walkTicks / WALK_FRAME_TICKS) % 2 === 0 ? "1" : "2");
    // Scared: blue sprite that flashes between full and see-through.
    const flashDim =
      cat.scared && Math.floor(scaredTicks / FLASH_TICKS) % 2 === 0;
    // Alert: perked ears when the cat is one tile from the mouse.
    if (
      !cat.scared &&
      gamePhase === "playing" &&
      winCelebrateTicks === 0 &&
      isCatAdjacentToMouse(cat)
    )
      frame = cat.catKind + "Alert";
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

function drawFloatTexts() {
  ctx.font = "bold 10px 'Courier New', monospace";
  ctx.textAlign = "center";
  for (const ft of floatTexts) {
    ctx.globalAlpha = ft.ticks / FLOAT_TEXT_TICKS; // fades out as it rises
    ctx.fillStyle = "#0b0b16"; // dark shadow so it reads over walls
    ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
  }
  ctx.globalAlpha = 1;
}

// Red see-through layer over the whole canvas, fading out as the flash ends.
function drawHurtFlash() {
  if (hurtFlashTicks <= 0) return;
  const strength = hurtFlashTicks / hurtFlashLength; // 1 at the start, 0 at the end
  ctx.fillStyle = "rgba(255, 60, 60, " + (0.35 * strength).toFixed(3) + ")";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

// Win sting: small squares fly out from the last crumb's tile and fade.
function drawWinSparkle() {
  if (winCelebrateTicks <= 0 || !winSparkleTile) return;
  const progress = 1 - winCelebrateTicks / WIN_CELEBRATE_TICKS; // 0 -> 1
  const cx = centerX(winSparkleTile.col);
  const cy = centerY(winSparkleTile.row);
  const dist = 3 + progress * TILE; // flies out about one tile
  const size = progress < 0.5 ? 3 : 2; // shrinks halfway through
  ctx.globalAlpha = 1 - progress * 0.8;
  for (let i = 0; i < WIN_SPARKLE_COUNT; i++) {
    const angle = (i / WIN_SPARKLE_COUNT) * Math.PI * 2;
    ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#ffd93d";
    ctx.fillRect(
      Math.round(cx + Math.cos(angle) * dist - size / 2),
      Math.round(cy + Math.sin(angle) * dist - size / 2),
      size,
      size,
    );
  }
  ctx.globalAlpha = 1;
}

function draw() {
  ctx.fillStyle = "#0b0b16"; // dark background
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawMaze();
  drawCats();
  drawMouse(); // mouse drawn last so it's on top
  drawFloatTexts(); // score popups above everything
  drawWinSparkle();
  drawHurtFlash();
}

// ---------------------------------------------------------------------
//  Game loop
// ---------------------------------------------------------------------
// Drawing happens every screen refresh (could be 60, 120, 144 per sec).
// Game logic runs in FIXED steps of 1/60 sec, so the mouse moves at the
// same speed on every monitor. The "accumulator" is a piggy bank of
// time: we add real time in, and spend it in 1/60-sec chunks.
function update() {
  // The red hit flash fades even on the game-over screen (it's only a look,
  // not a game rule), so it counts down before the "playing only" check.
  if (hurtFlashTicks > 0) hurtFlashTicks--;
  if (gamePhase !== "playing") return; // frozen on start / pause / win / game over
  // Win sting: the maze is frozen (no moves, no collisions) while the last
  // crumb sparkles, then the win screen. Popups keep rising.
  if (winCelebrateTicks > 0) {
    updateFloatTexts();
    winCelebrateTicks--;
    if (winCelebrateTicks === 0) {
      setPhase("won"); // stops the music first
      soundWin();
    }
    return;
  }
  updateTimers();
  updateFloatTexts();
  updateLifeIcons();
  updateMouse(); // mouse first, so cats aim at where it is now
  updateCats();
  checkCollisions(); // may end the game ("lost") before the win check
  // Win check last: a cat touching you on the same tick as your last
  // crumb still counts. Losing your LAST life that tick = game over.
  // Otherwise start the win sting; update() shows the win screen after it.
  if (gamePhase === "playing" && crumbsLeft === 0)
    winCelebrateTicks = WIN_CELEBRATE_TICKS;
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
levelIndex = Math.floor(Math.random() * LEVELS.length); // surprise map on page load
restartGame(); // load maze, reset everything, show start screen
requestAnimationFrame(loop);
