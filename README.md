# PROTOCOL ZERO

First-person cyberpunk parkour and melee combat in the browser, solo or with up to 8 players over shareable links.
Every model, texture, animation and sound is generated in code.

## Run it

Needs Node 20.19+ or 22.12+.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ locally
```

`npm run build:single` writes one self-contained `dist-single/index.html`.

## Controls

| Key | Action |
| --- | --- |
| Mouse | Look |
| W A S D | Move. Holding W builds up to top speed |
| Space | Jump, double jump, kick off a wall |
| C / Shift | Slide (under red lasers; faster on landing) |
| E | Dash (30 energy) |
| Right mouse, hold | Grapple-burst toward where you look (drains energy) |
| Left mouse | Jab, hook, uppercut |
| Q / F | Parry when timed, block while held |
| R | Restart after a solo game over |
| Esc | Release the mouse (pauses solo runs) |
| H / M | Hide the controls panel / mute |

Wall-runs start by themselves: jump beside a neon wall while holding W.
Amber lasers are low (jump), red lasers are high (slide).

## Characters

Pick on the start screen, in the lobby, or under **ALL CHARACTERS**. Your pick is saved, sets your first-person arms,
and is the body other players see. All five move and hit the same, so races stay fair.

The Protagonist (Runner), Shadow (Assassin), Zenith (Hacker), Vex (Guardian), Nexus (AI Unit).

| Enemy | Behaviour |
| --- | --- |
| Security Drone | Hovers and fires bolts. Parry sends the bolt back |
| Combat Bot | Lunges with its fists. One hit at full speed breaks it |
| Titan Bot | Slow, eight health, heavy slam. Stand and combo it, or parry to stagger it |
| Elite Hunter | Sidesteps once, then a fast sword lunge from further away |

Titans and hunters start appearing about 300 m in.

## Phones and tablets

The game switches to touch controls by itself: left thumb moves (the stick appears where you touch), right thumb
drags to look, and six buttons cover jump, slide, dash, punch, parry and grapple. Dragging off a button also turns.
It plays in landscape; tablets with a keyboard and mouse get the desktop controls back.

To try it on your phone, put it on the same Wi-Fi as your computer, run `npm run dev:phone`, and open the "Network"
address it prints (for example http://192.168.1.5:5173). Invite links made from that address work on the same Wi-Fi.
Once hosted on HTTPS, "Add to Home Screen" installs it with its own icon and no browser bars.

## Android app

Every push to `main` builds `protocol-zero.apk` on GitHub and attaches it to a new entry on the Releases page.
Download it on an Android 7+ phone, open it, and allow installs from that source. These are test builds signed with
a throwaway key, so uninstall the old one before installing a newer one. In the app, players share the room code
instead of a link.

To build it yourself, install Android Studio, run `npm run android:sync`, and open the `android` folder.

## Test multiplayer on one computer

1. `npm run dev`, then open http://localhost:5173 and choose **HOST MULTIPLAYER**.
2. Press **COPY INVITE LINK** and open it in a second browser **window**, placed side by side with the first.
   It joins by itself.
3. Press **START RACE** in the host window. After the countdown, click the other window to control that player.
   Press Esc to free the mouse and switch.

Use two visible windows rather than two tabs in one window: browsers pause drawing in hidden tabs, so a hidden
player stands still until you return to it.

To play with friends on other computers, host `dist/` on any static HTTPS site and open the game from there. Links
copied from `localhost` only work on your own machine.

## How multiplayer works

- The host's browser is the hub. Guests connect to it directly over WebRTC and it relays everyone's state at 20 Hz.
- The host sends one `worldSeed`; each browser builds identical rooftops from it.
- PeerJS's free public broker introduces the players. To use your own, run `npx peerjs --port 9000 --path /` and
  start the game with `VITE_PEER_HOST=localhost VITE_PEER_PORT=9000 npm run dev`.
- Some strict company or mobile networks block direct connections. Fixing that needs a TURN relay server, added
  through `config.iceServers` in `peerOptions()` in `src/network/multiplayer.ts`.

## Layout

```
src/store/gameStore.ts        HUD, menu and lobby state
src/audio/synthAudio.ts       synthesised music and effects
src/network/multiplayer.ts    rooms, relay, sync, disconnects
src/game/levelGenerator.ts    seeded endless rooftops
src/game/playerSim.ts         parkour physics        <- PlayerController.tsx
src/game/enemySim.ts          enemies, combat, combo <- EnemySystem.tsx
src/game/runtime.ts, fx.ts    allocation-free shared state and effect pools
src/game/characters.ts        roster, colours, arm finishes
src/game/bodies.ts, rig.ts    sculpted characters and enemies, shared skeleton
src/game/figures/             the cast: sculpt.ts (modelling toolkit, skeleton, PBR material), parts.ts (anatomy,
                              cloth, hair), playable.ts + heavy.ts (nine models), poses.ts (animation), lighting.ts
src/game/characters.ts        names, roles, colours, first-person arm finishes
src/game/models.ts, shaders.ts, art.ts   city props, materials, signage
src/game/*.tsx                renderers (world, gauntlets, rivals, scene)
src/components/HUD.tsx        HUD, menus, lobby, results
```
