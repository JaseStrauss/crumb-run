# Crumb Run

A small maze game made for a game jam. You are a mouse collecting cheese crumbs while two cats chase you. Grab the big cheese and the cats get scared, so you can chase them back.

Plain HTML, CSS and JavaScript. No libraries, no npm, no build step. All art is pixel art defined in code, and all sounds are beeps made with the Web Audio API.

## How to run

Double-click `index.html` (or open it in any modern browser). That's it. It works from `file://`, no server needed.

## How to play

| | |
|---|---|
| **Move** | Arrow keys or WASD. Press a turn early and the mouse takes it at the next opening. |
| **Crumbs** | +10 each. Eat every crumb to **win**. |
| **Cats** | Touching an orange cat costs a life. You start with 3. Everyone goes back to their start spots and you blink for 2.5 s (safe). |
| **Big cheese** | One in each corner. Cats turn blue, flash and slow down for 6 s. Touch a blue cat for **+200**. It goes back to the box for 2 s, then comes out again. |
| **Game over** | At 0 lives. |
| **Play again** | Click the button, or press R, Enter or Space. You go back to the start screen. |

## Files

| File | What's in it |
|---|---|
| `index.html` | Page layout: HUD (score, lives), canvas, start / win / game-over overlay. |
| `style.css` | Dark theme, 2x pixel-art scaling, overlay panel. |
| `sprites.js` | **All pixel art** plus the sprite drawing helper. Loaded first. |
| `game.js` | Maze map, movement, cat AI, timers, collisions, screens, sounds, game loop. |
| `tests/run-scenarios.mjs` | Optional Node checks for game rules (see Testing). |

## Editing the art

Open `sprites.js`. Each sprite is 12 strings of 12 characters, one character per pixel. `PALETTE` maps letters to colors, and `.` means transparent. Change letters, save, refresh. If a row has the wrong length, the browser console shows a warning.

The maze is `MAZE_MAP` near the top of `game.js` (15 x 15): `#` wall, `.` crumb, `O` big cheese, `S` mouse start, `1` / `2` cat starts. If you move the cat box, also update `PEN_EXIT` and `PEN_DOOR`.

## Dev notes

- **`CHEATS_ON` must stay `false` for share builds.** When `true`, pressing C during play eats every crumb (handy for testing the win screen).
- **Win vs. collision order.** Each tick runs: timers, mouse, cats, collisions, and **then** the win check. If a cat catches you on the same tick you eat the last crumb and it was your last life, it's game over, not a win. If you still have lives left, you lose one and still win.
- **Scared cats and the pen.** Each cat has its own `scared` flag. An eaten cat goes back to its start tile, waits 2 s (`penTicks`), then walks out through the door **orange and dangerous**, even if the 6 s scared timer is still running. Cats in the box when a big cheese is eaten do not turn scared. Eating another big cheese restarts the 6 s timer.
- **One-way door.** Once a cat has left the box, the door tile counts as a wall for it, so cats don't wander back in.
- **Fixed tick.** Game logic runs at exactly 60 updates/sec. Drawing happens every frame. All timers count ticks, so speed is the same on every monitor.
- **Cat AI.** At every tile center a cat picks the exit closest to the mouse (Manhattan distance), never turns back unless it has to, and sometimes picks a random exit (cat 1: 15%, cat 2: 35%). Scared cats pick the exit farthest from the mouse.

## Testing

**Automated (optional, needs Node 18+):**

```
node tests/run-scenarios.mjs
```

This loads the real `sprites.js` and `game.js` with a fake page and checks: start screen and key handling, crumb scoring, lives and invincibility, eating scared cats, game over, play again reset, the win vs. collision order, a boxed-in cat not crashing, and `CHEATS_ON` being `false`. Exit code 0 means everything passed.

**Manual (in a browser):**

1. Open `index.html`. The start screen shows and nothing moves. Press any key to start.
2. Eat crumbs: +10 each with a short beep.
3. Let a cat catch you: lives go down, positions reset, the mouse blinks.
4. Eat a big cheese: cats turn blue and flash. Catch one for +200; it returns to the box and comes out orange about 2 s later.
5. Lose all lives: Game over screen with your score. Play again goes back to the start screen with everything reset.
6. Win: eat every crumb (or temporarily set `CHEATS_ON = true` and press C). The You win! screen shows.
7. Arrow keys never scroll the page, and the F12 console has no errors.
