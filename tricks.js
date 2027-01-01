// Everything the ball can do in the air, by swipe: up, down, left, right, or one right after another. Data only.
// worth is in seconds of big air. At the height of the trick the ball is stretched to `size` (across, up, along), what
// is stuck to it is flung `out` by that many radii, and a `ring` flattens that into a disc. `spin` is whole turns about each axis.
const ROUND = [1, 1, 1], STILL = [0, 0, 0];
const trick = (name, worth, { size = ROUND, out = 0, ring = 0, spin = STILL }) => ({ name, worth, size, out, ring, spin });
export const TRICKS = {
  U:  trick('Puffer Fish', .25, { size: [1.3, 1.3, 1.3], out: .5 }),
  D:  trick('Pancake', .25, { size: [1.5, .35, 1.5] }),
  L:  trick('Lefty Loosey', .25, { spin: [0, 0, -1] }),
  R:  trick('Righty Tighty', .25, { spin: [0, 0, 1] }),
  UU: trick('Yard Sale', .5, { out: 2.2, spin: [0, 1, 0] }),
  DD: trick('Flying Saucer', .5, { size: [1.7, .25, 1.7], spin: [0, 2, 0] }),
  LL: trick('Tumble Dryer', .5, { out: .6, spin: [0, 0, -3] }),
  RR: trick('Power Drill', .5, { size: [.6, .6, 1.9], spin: [0, 0, 4] }),
  LR: trick('Salad Spinner', .5, { size: [1.2, .8, 1.2], out: .7, spin: [0, 3, 0] }),
  RL: trick('Saturn', .5, { out: 1.1, ring: 1, spin: [0, 1, 0] }),
  UD: trick('Belly Flop', .5, { size: [1.3, .5, 1.6], spin: [1, 0, 0] }),
  DU: trick('Jack-in-the-Box', .5, { size: [.6, 2, .6], out: .8 }),
};
