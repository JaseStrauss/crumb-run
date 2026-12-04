# Crumb Run

A small maze game from a game jam. You are a mouse collecting cheese crumbs while two cats chase you. Eat big cheese and the cats get scared — then you can chase them for bonus points.

Open `index.html` in any browser. No install, no server. Works from `file://`.

Each visit starts on one of **five different mazes** (chosen at random). The game doesn't tell you which one it is until you win — same maze when you **Play again**, a new surprise when you pick **New map**.

## Quick controls

| Key                            | What it does                                              |
| ------------------------------ | --------------------------------------------------------- |
| **Arrows** or **WASD**         | Move (you can queue a turn at the next opening)           |
| **P**                          | Pause / resume (only while playing)                       |
| **M**                          | Mute / unmute music and sounds                            |
| **Any key**                    | Start from the title screen                               |
| **R**, **Enter**, or **Space** | Play again — same maze (win or game over screen)          |
| **N**                          | New map — random different maze (win or game over screen) |

On phones the board shrinks to fit, but the game is **keyboard-only** — landscape is easiest if you just want to watch.

The start screen in the game summarizes the goal and a few tips; this page is the full rule set.

## Goal

Eat **every** crumb on the map — regular crumbs and five hidden **gold** crumbs (100 bites total). When nothing is left, you win.

## Crumbs and score

|                 |                                                                                                                                                                                                                                                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Crumbs**      | +10 each. A little "+10" floats up when you eat one.                                                                                                                                                                                                                                                                   |
| **Gold crumbs** | Five per map, shinier and worth **+50**. They count toward the win. Cheese Rush multiplies them too (for example x2 shows `+100 x2`).                                                                                                                                                                                  |
| **Cheese Rush** | Eat the next crumb within about **1 second** and the multiplier goes up: x2, x3, up to **x5**. The HUD shows `Rush: x3`; popups show things like `+30 x3`. Wait too long or get caught and it drops back to x1. Your best multiplier this run appears on the win and game-over screens (only if you ever got past x1). |
| **Best score**  | Saved in your browser so it survives a refresh (`Best` in the HUD). Some browsers block saving when you open the file directly from disk — then `Best` shows `-`.                                                                                                                                                      |

## Cats and lives

Two cats patrol the maze: a striped ginger tabby (chases harder) and a round-eared cat with a grey belly (more random). You start with **3 lives**. The HUD shows three little mouse icons; while you are playing they walk in place and hop in a short wave (turns off if you prefer reduced motion).

Touch a cat and you lose a life. Everyone resets to their starting spots and you **blink for about 2.5 seconds** (you cannot be caught during that time). The screen flashes red briefly when you are hit; game over uses a slightly longer flash.

At **0 lives**, it's game over.

## Big cheese (power mode)

Each map has **four** big cheese pieces (where they sit changes per maze).

When you eat one:

- All cats turn **blue**, flash, and slow down for **6 seconds**.
- The HUD shows `Power: 6s` counting down.
- Touch a scared cat for **+200** — it goes back to its box for about 2 seconds, then comes out **orange and dangerous** again.
- Eating another big cheese while power is active restarts the 6 second timer.

Cats already in the box when you eat cheese do not turn scared until they are out.

## Mouse holes

Every map has **two dark holes** linked as a pair.

Walk into one and you pop out of the other, still moving the same direction. You get a short moment of safety (about **0.4 s**). Cats can walk over holes but cannot teleport through them.

Hole positions are different on each maze — look for the dark tiles as you explore.

## After a game

|                |                                                                                                       |
| -------------- | ----------------------------------------------------------------------------------------------------- |
| **Play again** | Button or **R** / **Enter** / **Space** — same maze, back to the title screen.                        |
| **New map**    | Button or **N** — a **different** random maze (never the one you just played), then the title screen. |

## Sound

A short jingle plays when you start; a quiet bass loop runs during play (all synthesized in the browser — no audio files). The loop stops on pause, win, game over, and the title screen; win and game over each play their own tune.

Browsers require a key press before audio, so the title screen is silent until you start.

**M** toggles all music and sound effects anytime, even while paused.

## Hacking (jam friends)

Plain HTML/CSS/JS, no build step. **Art:** `sprites.js` (12×12 letter grids + `PALETTE`). **Favicon:** `node tools/bake-favicon.mjs` writes `favicon.png` from `mouse1` (re-run if the mouse sprite or palette changes). **Maps:** `LEVELS` at the top of `game.js` — each entry has a `name` (shown on the win screen, e.g. "Pantry secured"), 15×15 `map`, and `penDoor` / `penExit` for the cat box. Tiles: `#` wall, `.` crumb, `*` gold, `O` big cheese, `S` mouse, `1`/`2` cats, `a`/`b` hole pair. Keep **100** crumbs (95 `.` + 5 `*`), **4** cheese, one hole pair, both cats able to leave the pen. **Checks:** `node tests/run-scenarios.mjs` (Node 18+).
