# Sling & Cling

A phone game (portrait, touch). Pull back a slingshot, fling a sticky ball down an endless hill,
steer by dragging, and roll things up Katamari-style. Mass and size grow as you go. A nudge turns the
ball but never changes its speed. Distance pays coins, and so does everything rolled up, by size; coins buy Slingshot, Goo (stickiness), Core (density) and Coins (income) upgrades.
The banks are a halfpipe: outward speed turns into height at the lip and comes back on the way down.
Things get bigger the farther you go, from buttons to moons. The hill ends at a finish line, and the ball
flies off the last ramp to become a star. Runs end when momentum does.
Finishing lets you start a new hill: upgrades and coins reset, coins are worth one more times as much, the
bends and landmarks change, and every star made stays in the sky.
Whimsical, chunky, blocky, bright. Three.js r170 from a CDN, plain ES modules, no build step.

Files
- items.js   catalogue of everything collectable (size, footprint, density). Data only.
- models.js  what each item looks like. Three geometry only.
- sim.js     physics, terrain, spawning, economy. Pure JS, no three, no DOM, runs in node.
- world.js   terrain, landmarks and sky.
- finish.js  the home stretch: countdown gates, finish line, last ramp and the star.
- sling.js   the launching slingshot and its rope physics.
- post.js    full-screen shader: goo splats on the lens, queasy warp, speed streaks.
- audio.js   all sound and music, synthesised with WebAudio.
- main.js    scene, camera, input, UI, save.

Code rules: as little code as does the job well. Small data tables over branches. No classes
unless they earn it, no options nobody passes, no defensive code for impossible states, comments
only for the non-obvious. Readable, not golfed. 60 fps on an iPhone.
