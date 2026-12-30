// Everything that can be rolled up, smallest to largest.
// r: half the largest dimension, in meters. foot: footprint radius as a share of r
// (tall thin things have a small foot). dens: weight for its size (1 is ordinary,
// popcorn is light, an anvil is heavy).
const T = `
button      Button           .016 .9  1
candy       Candy            .02  .7  1
strawberry  Strawberry       .025 .8  .8
popcorn     Popcorn          .03  .9  .3
cookie      Cookie           .035 .9  .8
egg         Egg              .038 .75 1
cupcake     Cupcake          .045 .8  .6
apple       Apple            .05  .9  .9
teacup      Teacup           .06  .8  1
donut       Donut            .065 .9  .6
jamjar      Jam jar          .075 .7  1.4
sandwich    Sandwich         .09  .8  .6
sodacan     Soda can         .09  .5  1.1
banana      Banana           .1   .6  .8
duck        Rubber duck      .11  .8  .3
teapot      Teapot           .13  .8  1.3
carrot      Carrot           .14  .45 .9
mushroom    Mushroom         .15  .75 .5
cake        Birthday cake    .17  .9  .6
melon       Watermelon       .19  .85 1.1
boot        Rain boot        .2   .6  .5
flowerpot   Flower pot       .22  .7  1.1
bird        Fat pigeon       .23  .7  .5
teddy       Teddy bear       .27  .75 .3
basket      Picnic basket    .3   .85 .6
gnome       Garden gnome     .33  .55 1.4
cat         Cat              .36  .6  .7
wateringcan Watering can     .38  .7  .6
pumpkin     Pumpkin          .42  .95 .9
beehive     Beehive          .45  .8  .5
cone        Traffic cone     .5   .6  .4
anvil       Anvil            .5   .8  3
dog         Dog              .56  .6  .8
hydrant     Fire hydrant     .6   .5  2
tire        Tractor tire     .7   .9  .7
trashcan    Trash can        .75  .65 .6
wheelbarrow Wheelbarrow      .8   .7  .6
mailbox     Mailbox          .85  .5  1.2
person      Person           .95  .4  .9
bike        Bicycle          1    .5  .3
bench       Park bench       1.1  .7  .6
sheep       Sheep            1.15 .75 .5
vending     Vending machine  1.25 .6  1.6
phonebooth  Phone booth      1.4  .5  .9
cow         Cow              1.5  .65 .9
haybale     Hay bale         1.6  .95 .4
umbrella    Beach umbrella   1.7  .7  .2
piano       Grand piano      1.8  .8  1.2
car         Car              2.2  .7  1
icecream    Ice cream truck  2.8  .65 .8
elephant    Elephant         3    .75 1
tree        Tree             3.3  .6  .4
tractor     Tractor          3.4  .75 1
hotdog      Hot dog stand    3.8  .8  .5
statue      Statue           4.5  .5  1.8
bus         School bus       5.2  .6  .8
house       House            6    .85 .5
balloon     Hot air balloon  7.5  .75 .15
silo        Silo             8    .5  .7
windmill    Windmill         9    .55 .5
barn        Barn             10   .85 .4
watertower  Water tower      12   .5  .8
circus      Circus tent      14   .9  .25
whale       Whale            16   .7  .9
airplane    Airplane         18   .7  .4
apartment   Apartment block  20   .6  .8
rollercoaster Roller coaster 24   .85 .3
ferris      Ferris wheel     28   .6  .3
lighthouse  Lighthouse       31   .4  1
crane       Tower crane      36   .5  .5
stadium     Stadium          42   .95 .4
skyscraper  Skyscraper       50   .4  .9
ship        Cruise ship      60   .65 .6
castle      Castle           68   .8  .8
robot       Giant robot      80   .55 1.3
pyramid     Pyramid          95   .95 1.2
kraken      Kraken           110  .85 .7
iceberg     Iceberg          130  .85 .7
cloud       Grumpy cloud     150  .9  .1
ufo         Flying saucer    180  .95 .6
island      Island           210  .95 .8
volcano     Volcano          260  .9  1.1
satellite   Space station    300  .8  .4
comet       Comet            350  .75 .6
mountain    Mountain         420  .9  1.1
moon        Moon             520  .95 .9
planet      Ringed planet    650  .85 .7
sun         Sleepy sun       800  .95 .4
`;
export const ITEMS = T.trim().split('\n').map(line => {
  const [, id, name, r, foot, dens] = line.match(/^(\S+)\s+(.+?)\s+(\S+)\s+(\S+)\s+(\S+)$/);
  return { id, name, r: +r, foot: +foot, dens: +dens };
});
// The posts of a rubber band gate. They always suit the hill around them, so r here is in steps.
export const POST = { id: 'post', name: 'Band post', r: 1.2, foot: .35, dens: .6 };
