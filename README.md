# Gobble Dash — A Turkey's Great Escape

![make.fun](https://make.fun/badge/turkey-run-game-01.svg)
![reward](https://make.fun/badge/turkey-run-game-01/ayangg88/turkey-run-game-01-v3f/reward.svg)

A 3-lane runner for the make.fun bounty **turkey-run-game-01** ("Make the
best turkey escape game"). Gobble the turkey must run 3,000 metres — from
the farmyard at day, through the barn at dusk, into the kitchen at night —
and burst out of the kitchen window into the dawn woods, with Farmer Bram
running right behind him the whole way.

## How to play

- **← → / A D** — switch lanes (three lanes: far, mid, near)
- **↑ / W / Space** — jump (over fences and rolling pumpkins)
- **↓ / S** — slide (under hay carts)
- **Shift** — dash (a short burst, drains the sprint meter)
- **P / Esc** — pause, **M** — mute, **R** — run again
- Mouse: on-screen lane arrows, JUMP / SLIDE / DASH buttons, and a START
  button — fully playable with mouse alone.

## The run

Hazards arrive in waves and never block all three lanes — there is always
a survivable line, and every hazard is telegraphed: fences to jump, hay
carts to slide under, rolling pumpkins to dodge or jump, swinging carving
knives to time (they only bite while the blade is down), and kitchen oven
doors that rattle and glow before bursting flames across a lane. Speed
rises steadily with distance, and the waves come faster near the end.

The farmer gap meter is the chase: every stumble lets Bram close in, and a
clean streak pushes him back. If he catches Gobble, a heart is lost and
Gobble is knocked forward with brief invulnerability. Three hearts, then
the platter. Corn lines reward risky lane picks, a feather grants a shield
that absorbs one hit, and a pie slice restores a heart. The combo
multiplier grows with clean dodges and resets on a hit.

## Tech

- 2D canvas, vanilla JavaScript, no build step, no network requests, no
  audio files — all sound is synthesized with WebAudio.
- Deterministic: seeded random, fixed 1/60 s steps.
- `node serve.ts`, then open http://localhost:8080.
- Screenshots are real renders of the game's own code in headless Chrome
  (`shots.json` lists the `?shot=` scenes).

## Files

- `game/src/config.js` — tuning numbers, zones and palette
- `game/src/random.js` — seeded random
- `game/src/input.js` — keyboard and on-screen buttons
- `game/src/audio.js` — WebAudio synth effects
- `game/src/player.js` — Gobble: lane, jump, slide, dash
- `game/src/farmer.js` — Bram: the gap meter, the chase, the catch
- `game/src/hazards.js` — fences, carts, pumpkins, knives, ovens
- `game/src/world.js` — lanes, zones, spawns, pickups, distance, score
- `game/src/render.js` — the world, painted
- `game/src/hud.js` — score, combo, distance, hearts, sprint, farmer gap
- `game/src/screens.js` — title, pause, escaped and caught screens
- `game/src/shots.js` — the screenshot scenes and their autopilot
- `game/src/main.js` — boot and the game loop
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  the dossier with `vendor/makefun-game.ts`

Referral code: `ye9vf8mj`

## License

MIT — see `LICENSE`.
