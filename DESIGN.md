# Sling & Cling

A phone game (portrait, touch). Pull back a slingshot, fling a sticky ball down an endless hill,
steer by dragging, and roll things up Katamari-style. Mass and size grow as you go. A nudge turns the
ball but never changes its speed. Distance pays coins, and so does everything rolled up, by size; coins buy Slingshot, Goo (stickiness), Core (density) and Coins (income) upgrades.
Time off the ground pays too, by hang time. Big airs close together are a combo that pays more each time, and
rolling things up in between feeds it. The longest air is kept as a record.
An ink puddle turns the picture into a pen drawing and the music into a silent movie piano for a few seconds. The posts of a rubber band gate roll up or bounce like anything else.
The banks are a halfpipe: outward speed turns into height at the lip and comes back on the way down.
Arrow ramps down the middle speed the ball up and throw it off the end: about half are low kickers, the rest tall quarter pipes for more air. About half lead to a rail to land on.
Striped rails to grind lie along the lip at the bends and down the middle of the track. Nothing leads up to them: line the ball up at a
shallow angle, or land on one, and the goo takes hold. Come at the lip steeply and the ball jumps, cross a middle rail steeply and it bumps over.
On a rail the ball tips back toward the side it came from, slowly in the green part of the arc above it and faster past that. The thumb moves the dot directly: swipe away from the fall. Flick up to hop, and landing back on the rail
raises the combo, but the ball keeps tipping in the air. Swipe the dot right off the end to jump off. Falling off ends the combo, riding to the end adds to it. Rails have a line of small things to roll up. A combo tops out at x10.
Swipes in the air, on a jump or a hop, are tricks: up, down, left and right are small ones, and one right after another makes a bigger one.
A trick pays at once, like a short big air, and half as much each time it is repeated in the same combo. The first time in a combo
a bigger one also raises the combo. The ball squashes and spins and what is stuck to it flies out. Tricks also leave the goo glowing and extra sticky for a few seconds after landing, to catch up on the growing missed while in the air. Tricks are only for show: they never change where the ball goes.
The trick book lists the swipes, and names the ones done so far.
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
- tricks.js  the swipes and what each trick does to the ball. Data only.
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
