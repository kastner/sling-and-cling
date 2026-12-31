# Sling & Cling

A phone game (portrait, touch). Pull back a slingshot, fling a sticky ball down an endless hill,
steer by dragging, and roll things up Katamari-style. Mass and size grow as you go. A nudge turns the
ball but never changes its speed. Distance pays coins, and so does everything rolled up, by size; coins buy Slingshot, Goo (stickiness), Core (density) and Coins (income) upgrades.
Time off the ground pays too, by hang time. Big airs close together are a combo that pays more each time, and
rolling things up in between feeds it. The longest air is kept as a record.
An ink puddle turns the picture into a pen drawing and the music into a silent movie piano for a few seconds. The posts of a rubber band gate roll up or bounce like anything else.
The banks are a halfpipe: outward speed turns into height at the lip and comes back on the way down.
Shiny stretches of lip, just after some of the bends, are ledges to grind. Run up the bank at a shallow angle, or too
slowly to jump, and the goo holds the ball on the lip; run up steeply and it jumps. A ledge has a line of small things to roll up. Steer in to drop back
into the pipe, steer out to jump off, or ride to the end for a launch that counts toward the combo.
Things get bigger the farther you go, from buttons to moons. The hill ends at a finish line, and the ball
flies off the last ramp to become a star. Runs end when momentum does.
The runs each hill takes are counted until it is finished, for bragging: fewer is better.
Finishing lets you start a new hill: upgrades and coins reset, coins are worth one more times as much, the
bends and landmarks change, and every star made stays in the sky.
Progress is kept in the browser. If the browser won't, a save code shows on the pull-back screen (and is always
in the start over menu).
Whimsical, chunky, blocky, bright. Three.js r170 from a CDN, plain ES modules, no build step.

Files
- code.js    turns a save into a short code to write down, and back. Runs in node.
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
