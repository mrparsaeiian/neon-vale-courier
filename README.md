# Neon Vale Courier

Original offline flight game for the make.fun best-flight-game bounty.

Fly a mail plane over a neon-green valley: take off from runway 36, thread 9 glowing rings, manage throttle, fuel and hull, then land back home. Cockpit and chase cameras, lit instruments, HUD altitude/speed/heading, compass, target guide, synthesized engine/wind sound.

Controls: SHIFT/CTRL throttle, W/S or arrows pitch, A/D roll, hold mouse to steer, wheel throttle, SPACE brake, C camera, P pause, M mute, R reset.

Run: `node serve.ts` then open http://localhost:8080 — or open `game/index.html` directly. No network needed.
Validate entry: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
