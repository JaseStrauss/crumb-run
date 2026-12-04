# Crumb Run

A small maze game made for a game jam. You are a mouse collecting cheese crumbs while two cats chase you. Grab the big cheese and the cats get scared, so you can chase them back.

Plain HTML, CSS and JavaScript. No libraries, no npm, no build step. All art is pixel art defined in code, and all sounds are beeps made with the Web Audio API.

## How to run

Double-click `index.html` (or open it in any modern browser). That's it. It works from `file://`, no server needed. On narrow windows and phones the game shrinks to fit and the HUD wraps onto two lines (it is keyboard-only, so a phone is just for looking; landscape works best).

## How to play

| | |
| --- | --- |
| **Maps** | Five different mazes. Which one you get is a surprise: the page opens on a random map, and the game never says which one it is. Each map has 100 crumbs (5 gold), 4 big cheese, one mouse hole pair and its own cat box. |
| **Move** | Arrow keys or WASD. Press a turn early and the mouse takes it at the next opening. |
| **Crumbs** | +10 each (a little "+10" floats up). Eat every crumb to **win**. |
| **Gold crumbs** | Five rare shiny gold crumbs are hidden around the maze. +50 each (gold popup), and Cheese Rush multiplies them too (x2 gives `+100 x2`). They count as crumbs, so you need them to win. |
| **Cheese Rush** | Eat the next crumb within 1 s and the multiplier goes up: x2, x3, up to x5 (so a crumb can be worth 20, 30, 40, 50). The HUD shows `Rush: x3` and the popup shows `+30 x3`. Wait too long or get caught and it drops back to x1. |
| **Cats** | Two cats: a striped ginger tabby (chases harder) and a round-eared cat with a grey belly (wanders more). Touching one costs a life. You start with 3. Everyone goes back to their start spots and you blink for 2.5 s (safe). |
| **Big cheese** | Four on every map (where they sit depends on the map). Cats turn blue, flash and slow down for 6 s. Touch a blue cat for **+200**. It goes back to the box for 2 s, then comes out again. The HUD shows `Power: Ns` while it lasts. |
| **Mouse holes** | The two dark holes on each map are a pair. Walk into one and you pop out of the other, still moving the same way. You blink for a moment (about 0.4 s of safety). Cats walk over holes but can't use them. |
| **Game over** | At 0 lives. Getting caught makes the screen flash red briefly (a bit longer on game over). The win and game-over screens show your **Best Rush** this game (left out if you never got past x1). |
| **Play again** | On the win or game-over screen: **Play again** (or R, Enter, Space) replays the same map; **New map** (or N) switches to a random different map (never the one you just played). Either way you go back to the start screen. |
| **Pause** | Press P during play to pause, P again to continue. Does nothing on the start, win or game-over screens. |
| **Mute** | Press M (any time, even paused) to turn all music and sound effects off or on. |
| **Best score** | Saved in your browser (`localStorage`), so it survives a refresh. Shows as `Best` in the HUD. If the browser blocks saving (some do for `file://`), it shows `-`. |

Sound: a start jingle and a quiet looping bass line play during the game (all made with Web Audio, no files). The loop stops on pause, win, game over and the start screen; win and game over each play their own tune. Browsers block sound until you press a key, so the start screen is silent.

## Files

| File | What's in it |
| --- | --- |
| `index.html` | Page layout: HUD (score, best, power, mute, lives), canvas, start / win / game-over overlay. |
| `style.css` | Dark theme, 2x pixel-art scaling, overlay panel. |
| `sprites.js` | **All pixel art** plus the sprite drawing helper. Loaded first. |
| `game.js` | Maze map, movement, cat AI, timers, collisions, screens, sounds, game loop. |
| `tests/run-scenarios.mjs` | Optional Node checks for game rules (see Testing). |

## Editing the art

Open `sprites.js`. Each sprite is 12 strings of 12 characters, one character per pixel. `PALETTE` maps letters to colors, and `.` means transparent. Change letters, save, refresh. If a row has the wrong length, the browser console shows a warning.

The mazes are the `LEVELS` array near the top of `game.js`: each entry has a `name` (only for the code and tests, never shown to the player), a 15 x 15 `map`, and the cat box's `penDoor` (the gap) and `penExit` (the open tile just outside it). Map letters: `#` wall, `.` crumb, `*` gold crumb, `O` big cheese, `S` mouse start, `1` / `2` cat starts, `a` / `b` mouse hole pair (`c` / `d` and `e` / `f` work too). Each hole letter must appear exactly once with its partner; the console warns if not. If you move a cat box, also update that level's `penExit` and `penDoor`. Keep every map at 95 crumbs + 5 gold = 100 and 4 big cheese (the tests check this, plus that every crumb is reachable and both cats get out of the box). The layouts are intentionally asymmetric so they do not read as a classic arcade maze: Pantry has its cat box off to the right with a side door, Cellar has it at the top with the door facing down, Garden has it low on the left with the door facing right, Attic has it at the bottom with the door facing up, and Shed has it on the right with the door facing up. Adding a map is just adding an entry: page load and New map pick from all of them.

## Dev notes

- **Win vs. collision order.** Each tick runs: timers, mouse, cats, collisions, and **then** the win check. If a cat catches you on the same tick you eat the last crumb and it was your last life, it's game over, not a win. If you still have lives left, you lose one and still win.
- **Scared cats and the pen.** Each cat has its own `scared` flag. An eaten cat goes back to its start tile, waits 2 s (`penTicks`), then walks out through the door **orange and dangerous**, even if the 6 s scared timer is still running. Cats in the box when a big cheese is eaten do not turn scared. Eating another big cheese restarts the 6 s timer.
- **Cheese Rush.** `COMBO_WINDOW_TICKS` (1 s, which is 4 tiles of mouse travel: a crumb row chains, but 4+ empty tiles break it; 2 s was too forgiving) and `COMBO_MAX` (5) in `game.js`. Each crumb: if the window from the last crumb is still open, multiplier +1 (capped), else x1; then the window restarts. Points = 10 x multiplier. Reset on losing a life, on play again, and when the window runs out. Big cheese, eating cats, mouse holes and pause do not touch it (pause freezes the window). Gold crumbs (`GOLD_CRUMB_POINTS`, 50) use the same rule with a base of 50 instead of 10.
- **Mouse holes.** A jump happens only when the mouse **arrives** on a hole by moving, never while standing on one, so popping out of a hole can't send you back. After a jump there are 24 ticks (about 0.4 s) of grace with no new jump (`HOLE_GRACE_TICKS`) and the same time of safety from cats (`HOLE_INVINCIBLE_TICKS`; the mouse blinks). Holes count as floor, not walls, and not as crumbs.
- **One-way door.** Once a cat has left the box (reached its map's `penExit`), the door tile counts as a wall for it, so cats don't wander back in.
- **Cat art.** `catA1`/`catA2` (tabby) and `catB1`/`catB2` (round ears) are the two walk frames of each cat; `cat.catKind` picks the pair. Scared cats share `scaredCat`.
- **High score key.** `localStorage` key `crumbRunBest`. It is only saved when a game ends (win or game over). To reset it, run `localStorage.removeItem("crumbRunBest")` in the F12 console.
- **Fixed tick.** Game logic runs at exactly 60 updates/sec. Drawing happens every frame. All timers count ticks, so speed is the same on every monitor.
- **Cat AI.** At every tile center a cat picks the exit closest to the mouse (Manhattan distance), never turns back unless it has to, and sometimes picks a random exit (tabby: 15%, round-eared cat: 35%). Scared cats pick the exit farthest from the mouse.

## Testing

**Automated (optional, needs Node 18+):**

```sh
node tests/run-scenarios.mjs
```

This loads the real `sprites.js` and `game.js` with a fake page and checks: start screen and key handling, hit flash and Best Rush on end screens, Cheese Rush (multiplier, cap, window, resets), gold crumbs, music start/stop and mute, pause, score popups, power countdown, high score saving (and blocked storage), mouse holes (both directions, no bounce, grace, cats don't teleport), crumb scoring, lives and invincibility, eating scared cats, game over, play again reset, the win vs. collision order, all five maps (size, 100 crumbs, holes, every crumb reachable, cats leave the box), random boot map with no map label, Play again vs. New map / N (same map vs. always a different one), and a boxed-in cat not crashing. Exit code 0 means everything passed.

**Manual (in a browser):**

1. Open `index.html`. The start screen shows and nothing moves. Press any key to start.
2. Eat crumbs: +10 each with a short beep. Keep eating along a row: `Rush: x2`, `x3`... appears, popups show `+20 x2`, `+30 x3`, and the beep climbs in pitch. Stop for about 1 s (or walk back over empty tiles) and Rush disappears. Eat one of the 5 gold crumbs (bigger, shiny, with a sparkle): a gold `+50` pops up (`+100 x2` mid-rush).
3. Let a cat catch you: lives go down, positions reset, the mouse blinks.
4. Eat a big cheese: cats turn blue and flash, and `Power: 6s` counts down in the HUD. Catch one for a floating +200; it returns to the box and comes out orange about 2 s later.
5. Walk left into the dark hole at the end of the long top-left corridor (or up into the one low on the right edge): you hear a whoosh, see WHOOSH, and pop out of the other hole still moving the same way. Try both directions.
6. Press P: everything freezes, a Paused panel shows and the music stops. P again continues.
7. Lose all lives: Game over screen with your score (and "New best score!" on a record). Refresh: `Best` still shows it. Play again goes back to the start screen with everything reset, same map.
8. On an end screen press N (or click New map): back on the start screen with a different maze behind it, and no map name anywhere. Refresh a few times: the first map varies.
9. Win: eat every crumb. The You win! screen shows.
10. Arrow keys never scroll the page, and the F12 console has no errors.
