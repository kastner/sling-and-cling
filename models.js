import * as T from 'three';

const ink = 0x24203e, plum = 0x543765, blue = 0x3866e8, sky = 0x74dbff, mint = 0x20d2b2;
const leaf = 0x179b70, lime = 0xa1df39, gold = 0xffbe16, lemon = 0xffeb63, orange = 0xff7526;
const red = 0xf1314c, rose = 0xff67a5, pink = 0xffb4bf, violet = 0x9956ed, wine = 0x9e2453;
const brown = 0x793e30, wood = 0xc47739, tan = 0xffbb75, cream = 0xffedc1, white = 0xfffaff;
const steel = 0x5c759a, silver = 0xb6cedf, ice = 0xc4f7ff;

const rad = Math.PI / 180;
const repeat = (n, fn) => Array.from({length: n}, (_, i) => fn(i));
const pair = fn => [-1, 1].map(fn);
const corners = fn => pair(i => pair(j => fn(i, j)));
const around = (n, fn) => repeat(n, i => {
  const a = i * 360 / n;
  return fn(Math.sin(a * rad), Math.cos(a * rad), a, i);
});

// Part coordinates are local to each toy. Angles are in degrees, roll first.
function part(geo, color, x, y, z, roll = 0, pitch = 0, yaw = 0) {
  geo.rotateZ(roll * rad).rotateX(pitch * rad).rotateY(yaw * rad).translate(x, y, z);
  return {geo, color};
}
const box = (c,x,y,z,w,h,d,...turn) => part(new T.BoxGeometry(w,h,d),c,x,y,z,...turn);
const ball = (c,x,y,z,w,h=w,d=w,n=8,m=4) => part(new T.SphereGeometry(1,n,m).scale(w,h,d),c,x,y,z);
const dot = (c,x,y,z,r) => ball(c,x,y,z,r,r,r,5,3);
const drum = (c,x,y,z,r,h,top=r,n=8,...turn) => part(new T.CylinderGeometry(top,r,h,n),c,x,y,z,...turn);
const ring = (c,x,y,z,r,t,pitch=0,yaw=0,arc=360,n=10) => part(new T.TorusGeometry(r,t,5,n,arc*rad),c,x,y,z,0,pitch,yaw);
function bar(c,x,y,z,u,v,w,r,top=r,n=6) {
  const dir = new T.Vector3(u-x,v-y,w-z);
  const geo = new T.CylinderGeometry(top,r,dir.length(),n);
  geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
  return part(geo,c,(x+u)/2,(y+v)/2,(z+w)/2);
}
const eyes = (x,y,z,r) => pair(i => dot(ink,i*x,y,z,r));
const flag = (x,y,z) => [drum(ink,x,y,z,.09,2,.09,4), box(red,x+.72,y+.6,z,1.5,.9,.16)];
const wheel = (x,y,z,r) => [drum(ink,x,y,z,r,r*.68,r,8,90), drum(cream,x,y,z,r*.54,r*.79,r*.54,4,90)];
const wheels = (x,y,z,r) => corners((i,j) => wheel(i*x,y,j*z,r));

// Build long vehicles in side view, then point their noses down +Z.
const profile = parts => parts.flat(Infinity).map(({geo,color}) => ({geo: geo.rotateY(-Math.PI/2), color}));
const roof = (c,y,r,d) =>
  part(new T.CylinderGeometry(r*1.15,r*1.15,d,3).scale(1,1,.55),c,0,y+r*.29,0,0,-90);

const toys = {
  post: () => [drum(rose,0,.95,0,.3,1.9,.22), ball(lemon,0,2,0,.42)],
  strap: () => box(lemon,0,0,0,10,.5,.2),
  button: () => [drum(red,0,0,0,5,1.2,5,12), ring(rose,0,.65,0,4.35,.55,90,0,360,12),
    corners((i,j) => drum(wine,1.3*i,.61,1.3*j,.78,.1,.78,7)),
    pair(i => bar(cream,-1.3,.85,i*1.3,1.3,.85,-i*1.3,.34))
  ],
  candy: () => [
    ball(rose,0,0,0,3,2.4,2.4), pair(i => [
      bar([sky,ice],2*i,0,0,5*i,0,0,.65,2.2,8), drum(lemon,1.5*i,0,0,2.18,.7,2.18,8,90)])
  ],
  strawberry: () => [drum(red,0,2,0,.9,5,3.7), ball(red,0,4.4,0,3.72,2.1,3.72),
    around(5,(x,z) => bar(leaf,0,6.6,0,3*x,5.7,3*z,1.1,0,4)),
    around(6,(x,z,a) => [box(lemon,3.35*x,4.57,3.35*z,.5,.68,.61,0,0,a), box(lemon,2.39*x,2.4,2.39*z,.4,.63,.5,0,26,a)])
  ],
  popcorn: () => [
    ball(gold,0,1,0,2.8,2,2.8), around(5,(x,z,a,i) => ball(i%2?cream:white,2*x,2+i%2,2*z,2.2,2,2,6,4)),
    ball(cream,0,4,0,2.5,2.3,2.5)
  ],
  cookie: () => [drum(wood,0,0,0,5,1.4,4.5,11), ball(brown,.4,.7,.2,.95,.5,.8),
    around(7,(x,z,a,i) => ball(i%3?brown:cream,3*x,.7,3*z,.7,.5,.8,5,3))
  ],
  egg: () => [ball(white,0,4,0,3.16,4.4,3.16,10,8), ball(cream,0,3,0,3.29,3.48,3.29,10,6),
    eyes(1,4.33,2.97,.39), box(gold,0,3.53,3.23,.78,.78,.47,45)
  ],
  cupcake: () => [drum([rose,pink],0,2,0,2.8,4,3.8,12), ball(cream,0,4.5,0,4,1.55,4),
    ball(pink,0,5.9,0,3,1.6,3), dot(red,0,7.9,0,1.2), bar(leaf,0,8,0,1,10,0,.19)
  ],
  apple: () => [pair(i => ball(red,i*1.45,4,0,3.25,4,4,8,5)), drum(brown,0,8,0,.4,3,.4,6,-12),
    bar(lime,0,8,0,-3.8,9.2,0,1.3,0,5), dot(pink,2.4,6,3,.65)
  ],
  teacup: () => [drum(sky,0,0,0,5,.55,5.4,12), drum(white,0,2.6,0,2.2,4.7,4,12),
    drum(brown,0,5,0,3.52,.1,3.52,12), ring(sky,3.85,3,0,1.65,.55),
    drum(rose,0,3.9,0,3.53,.75,3.82,12)
  ],
  donut: () => [ring(wood,0,0,0,3.3,1.95,90,0,360,12), ring(rose,0,.65,0,3.3,1.82,90,0,360,12),
    around(9,(x,z,a,i) => box([ice,lemon,white][i%3],x*3.3,2.36,z*3.3,1,.35,.44,0,0,a*2))
  ],
  jamjar: () => [drum(wine,0,3.68,0,3.2,7.36,3.2,10), drum([cream,red],0,7.76,0,3.8,1.4,3,12),
    drum(red,0,8.86,0,3.24,.95), drum(cream,0,3.6,0,3.25,3.73,3.25,10),
    dot(rose,0,3.57,3,1.27), box(leaf,.51,4.79,3.1,1.32,.61,.4,31), box(cream,0,9.38,0,3,.14,3,0,0,45)
  ],
  sandwich: () => [
    [tan,0,6,1.5], [leaf,1,6.6,.58], [gold,1.6,6.4,.58], [red,2.1,6,.58], [cream,3.1,6,1.5]
  ].map(([c,y,r,h],i) => drum(c,0,y,0,r,h,r,3,0,0,i*4)),
  sodacan: () => [drum(red,0,5,0,2.65,9,2.65,10), pair(i => drum(silver,0,5+4.7*i,0,2.55,.7,2.55,10)),
    box(ink,0,10.08,.9,1.35,.1,1.6), box(white,0,10.12,-.45,1.15,.22,2),
    pair(i => box(lemon,0,5+i,0,2.8,1.15,5.42,38))
  ],
  banana: () => [bar(gold,-4,3,0,-2,1,0,.75,1.48), bar(lemon,-2.28,1,0,1.38,1,0,1.46,1.5),
    bar(lemon,.84,.88,0,3.51,3.72,0,1.5,1.1), bar(gold,3.4,3.6,0,4,6,0,1.12,.5),
    bar(brown,4,5.9,0,4.3,7,0,.45), dot(brown,-4,3,0,.68)
  ],
  duck: () => [ball(gold,0,2.5,-.5,3.7,2.6,4.3), ball(lemon,0,5.7,1.7,2.8), eyes(1.4,6.2,4,.43),
    box(orange,0,5,4.8,3,.85,2.4), pair(i => ball(lemon,3*i,3,-1,1.1,1.5,2.7)), bar(gold,0,2,-3,0,5,-5,1.8,0)
  ],
  teapot: () => [ball(mint,0,3,0,3.8,3.4,3.8), ring(leaf,3.6,3,0,2.45,.54),
    drum(cream,0,6,0,2.9,1,1.7), dot(red,0,7,0,.77),
    bar(mint,-2,2,0,-5,3.4,0,1.7,1), bar(mint,-5,3.25,0,-6.5,6,0,1,1.25)
  ],
  carrot: () => [drum(orange,0,3,0,.18,7,2.13), ball(orange,0,6.25,0,2.16,1.4,2.16),
    around(3,(x,z) => bar(lime,0,7,0,1.7*x,10,1.7*z,.32,.92,4)),
    pair(i => box(red,.3*i,4.7+i,1.43+.25*i,1.36,.32,.35,0,16))
  ],
  mushroom: () => [drum(cream,0,2,0,2.35,5,1.7), eyes(.83,2,1.88,.31), ball(red,0,6.05,0,4,2.9,4),
    around(6,(x,z) => dot(white,3.25*x,7.07,3.25*z,.81)), ball(white,0,8.67,0,1.17,.41,1.17)
  ],
  cake: () => [
    drum(pink,0,2,0,5,4,5,12), drum(white,0,2,0,5.05,.76,5.05,12), drum(white,0,4.3,0,5.2,1,5.2,12),
    around(5,(x,z,a,i) => [drum(i%2?rose:sky,x*3,6,z*3,.34,2.6,.34,5), ball(gold,x*3,7.9,z*3,.52,.94,.52,5,3)])
  ],
  melon: () => [ball([leaf,lime],0,4,0,5,4,4.5,12,6), bar(brown,4.4,4,0,5.8,4.8,0,.3)],
  boot: () => [box(gold,0,4,0,4,8,4), box(gold,0,1.7,2,4.08,3.1,7), box(ink,0,.2,1.8,4.3,.85,7.9),
    box(orange,0,7.6,0,4.5,1.45,4.5), box(brown,0,8.35,0,3.5,.1,3.5)
  ],
  flowerpot: () => [drum(orange,0,2,0,2,4,3), drum(orange,0,4,0,3.36,1), drum(brown,0,4.51,0,2.94,.1),
    drum(leaf,0,6,0,.31,4), pair(i => bar(leaf,0,5,0,2.7*i,6.7,0,.46,.97,4)),
    around(6,(x,y) => dot(rose,1.6*x,9+1.6*y,0,1.18)), dot(lemon,0,9,.65,1.35)
  ],
  bird: () => [
    ball(silver,0,3,0,3.6,3.16,3.7), ball(mint,0,5.1,1,2.66,2.1,2.36), ball(steel,0,7.52,1.5,2.36),
    eyes(1.42,7.82,3.2,.4), bar(gold,0,7.1,3.4,0,7.1,5.12,.82,0,4),
    pair(i => [ball(steel,i*3,3,-1,1.23,1.85,3,6,3), box(gold,i*1.4,0,.6,1.36,.5,2.5)])
  ],
  teddy: () => [ball(wood,0,3,0,2.6,3,2), ball(wood,0,7,0,3.2,2.8,2.7), eyes(1.24,7.4,2.35,.4),
    ball(cream,0,6.32,2.34,1.47,1.09,.8,6,3), dot(brown,0,6.64,3,.48), box(red,0,4.6,1.9,3,.9,.79),
    pair(i => [dot(wood,i*2.38,9,0,1.36), dot(wood,i*2,1,1.48,1.55), bar(wood,1.8*i,4,0,3.9*i,2.4,0,1.1,.89)])
  ],
  basket: () => [box(wood,0,2,0,9,4,6), box(tan,0,3.8,0,9.6,.8,6.5), box(cream,0,4.4,0,9.5,.56,6.5),
    repeat(5,i => box(red,i*2-4,4.37,0,1,.7,6.6)), pair(i => ring(brown,0,4.4,i*1.95,4,.42,0,0,180,7))
  ],
  gnome: () => [
    drum(blue,0,2,0,3.1,4,2.28), ball(tan,0,5.32,0,2.47,2.38,2.38), drum(red,0,9.37,0,2.9,5.42,0),
    drum(white,0,3.08,1.6,0,3.57,2.32), eyes(1.18,5.69,2.05,.41), dot(red,0,5.03,2.66,.93),
    pair(i => [box(ink,i*1.3,0,.7,2.1,1,3), bar(blue,i*1.8,4,0,i*3.36,2.2,.41,.82)])
  ],
  cat: () => [
    ball(orange,0,3,0,2.54,3.2,2.4), ball(orange,0,6.39,.3,3.27,2.5,2.7), eyes(1.28,6.5,2.63,.52),
    pair(i => [drum(orange,2*i,8.6,.4,1.49,3,0,4,-14*i), dot(cream,i*.64,5.75,2.8,.77),
      dot(cream,i*1.33,.39,1.44,1.1)]),
    dot(rose,0,6,3.46,.35), bar(orange,1,1,-1,3.6,2,-2,.7), bar(cream,3.55,1.8,-2,4,4.8,-2,.71)
  ],
  wateringcan: () => [
    drum(mint,0,2.5,0,3,5), drum(leaf,0,5,0,2.51,.16), ring(mint,0,5,0,2.52,.41,0,0,180,7),
    ring(leaf,3.3,2.7,0,2,.49), bar(mint,-2,1,0,-6,5.6,0,1,.57), bar(gold,-6,5.6,0,-7,6.7,0,.6,1.45)
  ],
  pumpkin: () => [
    around(8,(x,z) => ball(orange,2.54*x,3.4,2.54*z,2.1,3.44,2.1,6,4)), drum(leaf,0,7,0,.91,3,.55,6,-16)
  ],
  beehive: () => [
    [3,4,4.35,4,3.12,1.8].map((r,i) => drum(i%2?gold:orange,0,i*1.45,0,r,1.55,r-.22,10)),
    ball(brown,0,2.74,4.01,1.25,1.47,.6)
  ],
  cone: () => [box(ink,0,.4,0,7,.8,7), drum(orange,0,2.4,0,3,3.2,2.2), drum(white,0,5,0,2.2,2,1.7),
    drum(orange,0,8,0,1.7,4,.7), drum(brown,0,10,0,.49,.1)
  ],
  anvil: () => [box(plum,0,.61,0,6,1.22,4), box(steel,0,2,0,3.6,3,2.7), box(plum,0,3.7,0,6.4,1.8,3.6),
    box(silver,0,5,0,7,.9,4), bar(steel,-3,4.1,0,-7.4,5,0,1.52,0), box(gold,0,2,1.39,1.2,1.2,.27,45)
  ],
  dog: () => [
    ball(tan,0,3,0,2.6,3.4,2.3), box(red,0,4.57,0,4.5,1,3.9), box(tan,0,6.9,.35,5.7,4.55,4.7),
    pair(i => [box(brown,i*2.86,7.3,.45,1.42,4,3.6,i*21), dot(cream,i*1.5,.6,1.7,1.32)]),
    eyes(1.38,7.32,2.72,.47), box(cream,0,5.98,3.3,3.6,2,2), dot(ink,0,6.49,4.31,.7),
    bar(brown,0,1,-1,2.72,4,-2.3,.55)
  ],
  hydrant: () => [drum(red,0,4,0,2,8), drum(wine,0,.5,0,2.7,1), drum(red,0,7.7,0,2.53,.72),
    ball(red,0,8,0,2,1.46,2), drum(gold,0,9.59,0,.73,.87), drum(red,0,5,0,1.29,6.8,1.29,8,90),
    drum(silver,0,5,2,1.35,1.44,1.35,8,0,90), box(ink,0,5,2.86,1.47,1.47,.71,45)
  ],
  tire: () => [
    ring(ink,0,0,0,3.4,1.64,90,0,360,12), around(12,(x,z,a) => box(plum,4.48*x,0,4.48*z,1.41,2.6,1.23,12,0,a)),
    ring(gold,0,1.14,0,2.47,.31,90,0,360,8)
  ],
  trashcan: () => [
    drum([steel,silver],0,4,0,2.6,8,3.33,12), drum(mint,0,8,0,3.73,1), drum(leaf,0,8.8,0,3.6,.67,2.7),
    box(ink,0,9.4,0,2.45,.88,.91), pair(i => box(ink,3.42*i,6.7,0,.93,.71,2.4))
  ],
  wheelbarrow: () => profile([
    wheel(5.46,1.23,0,2.05), box(steel,.6,2.8,0,8.68,.51,4.55), box(red,.34,4.35,0,7.2,3,5.74),
    box(wine,.34,5.84,0,6.48,.11,4.91), bar(steel,3,2.8,0,5.2,1,0,.46), pair(i => [
      box(cream,-1.96,2.54,2.13*i,12.38,.58,.64,-9), box(steel,-2,1,2.13*i,.6,3,.6,11)])
  ]),
  mailbox: () => [
    box(wood,0,3,0,1.15,6,1.15), box(blue,0,7,0,4,3,6), drum(blue,0,8.5,0,2,6,2,10,0,90),
    box(ink,0,8,3.03,2.8,.64,.15), box(red,2.15,9,0,.38,4,.45), box(red,2.15,10.72,1,.4,1.14,2.4)
  ],
  person: () => [
    box(blue,0,4.4,0,3.4,3.68,2), box(tan,0,7.84,0,3.5,3.47,3.2), eyes(.78,7.85,1.63,.27),
    box(red,0,9.65,0,3.82,1.31,3.66), box(red,0,9.1,1.7,4,.39,2.23),
    pair(i => [box(ink,.91*i,1.4,0,1.32,2.84,1.6), box(tan,2.35*i,4.71,0,1.14,3,1.45,i*17)])
  ],
  bike: () => profile([
    pair(i => [ring(ink,i*3,2,0,2.21,.36,0,0,360,8), bar(red,i*3,2,0,0,2,0,.25), bar(red,i*3,2,0,i*1.94,4.6,0,.25)]),
    bar(red,0,2,0,1.94,4.6,0,.27), bar(red,-1.94,4.6,0,1.94,4.6,0,.26),
    box(brown,-2,4.88,0,1.66,.5,1.32), box(ink,2,5,0,.47,.49,3.5), bar(red,-1.94,4.6,0,0,2,0,.24,.24,5)
  ]),
  bench: () => [
    repeat(3,i => box(wood,0,2.2,i*1.2-1.2,10,.55,1)), pair(i => [
      box(orange,0,4.5+i*.69,-1.74,10,1.18,.55), box(leaf,3.7*i,3,-1.9,.65,6,.6), box(leaf,3.7*i,1,1,.65,2,.6)])
  ],
  sheep: () => [
    corners((i,j) => [box(ink,i*1.86,1,j*2,.96,2,1), ball(white,i*1.42,3.5,j*1.67,2.4,2.39,2.6,6,3)]),
    ball(cream,0,4,0,3,2.95,3.9), ball(plum,0,4.31,4,2.04,2.17,1.82),
    pair(i => [box(ink,i*2.13,5,4,1.86,.83,.96,22*i), dot(white,i*.83,4.69,5.45,.46), dot(ink,i*.83,4.69,5.82,.24)])
  ],
  vending: () => [
    box(red,0,5,0,6,10,4), box(ink,0,6.7,0,5.3,5.4,4.31), box(ink,-.55,1.85,0,3.7,1.45,4.31),
    repeat(3,j => repeat(4,i => box([lemon,mint,red,sky][(i+j)%4],i*1.25-1.88,j*1.7+4.97,0,.9,1.26,4.64))),
    box(lemon,2.15,3.16,0,.64,.87,4.46), pair(i => box(lemon,i*3,5,0,.28,6,1.27,0,24))
  ],
  phonebooth: () => [
    box(red,0,5,0,4.8,10,4.8), box(wine,0,10,0,5.4,.7,5.4), ball(red,0,10.3,0,2.5,.86,2.5),
    repeat(3,i => [box(sky,0,2.8+2*i,0,3.9,1.64,4.9), box(sky,0,2.8+2*i,0,4.9,1.64,3.9)]),
    box(red,0,5,0,.38,7.4,5), box(red,0,5,0,5,7.4,.38), box(cream,0,8.95,0,4,.93,4.93)
  ],
  cow: () => [
    box(white,0,3.8,0,5.6,4.5,7.9), box(ink,.78,4,-1.41,4.13,4.18,4), box(ink,-1.6,5,1.85,2.57,2.42,2.5),
    corners((i,j) => box(ink,1.96*i,1,2.56*j,1.2,2.5,1.27)), box(white,0,5.8,4,5,4,3.55),
    pair(i => [box(ink,2.6*i,7,4,2.26,1,1,-i*17), drum(cream,i*1.77,8.36,4,.65,2,0,5,-16*i),
      dot(wine,i,4.79,7,.29)]), eyes(1.28,6.6,5.82,.4), box(pink,0,4.62,6,4.86,2.24,1.94)
  ],
  haybale: () => [
    drum(gold,0,4,0,4.24,9,4.24,12,90), pair(i => drum(brown,2.76*i,4,0,4.31,.73,4.31,12,90)),
    drum(orange,0,4,0,3.1,9.11,3.1,10,90), drum(lemon,0,4,0,2.21,9.22,2.21,10,90)
  ],
  umbrella: () => [drum(cream,0,3,0,.28,11.2), drum([red,white],0,8,0,5.5,2.7,0,12),
    around(12,(x,z,a,i) => box(i%2?white:red,5.26*x,6.44,5.26*z,2.82,.74,.31,0,0,a)), dot(gold,0,9.49,0,.49)
  ],
  piano: () => [
    box(ink,0,3,1,8.2,2.27,6), drum(ink,-.92,3,-2,3.2,2.25), box(ink,0,2.66,5.17,8,1.34,2.96),
    box(white,0,3.4,5.17,7.58,.35,2.8),[0,1,3,4,5,7,8].map(i => box(ink,i*.78-3.13,3.66,4.72,.41,.32,1.88)),
    pair(i => box(ink,3.35*i,1,3,.78,2.6,.78)), box(ink,-1,1,-3,.86,2.6,.86),
    box(plum,0,5.6,-.98,8.6,.46,7.38,22), box(gold,3,5.42,2,.25,3.11,.25)
  ],
  car: () => profile([
    wheels(2.94,1,2.49,1.37), box(red,0,2,0,9.7,2.18,4.77), box(sky,-.3,4,0,5.86,2,4.19),
    box(sky,-.3,3.94,0,6.21,1.69,3.44), box(red,-.3,5,0,6.35,.59,4.68), box(red,-.79,4,0,.6,2,4.44),
    pair(i => box(red,-.3+i*2.82,4,0,.48,2,4.33)),
    pair(i => [box(cream,4.86,2.09,1.39*i,.23,1,1.46), box(wine,-4.86,2,1.39*i,.24,1,1.24)])
  ]),
  icecream: () => profile([
    wheels(3.09,1,2.35,1.23), box(pink,0,2.9,0,10,3,4.8), box(cream,-1.65,5,0,6.7,3.51,4.9),
    box(sky,3.23,4.8,0,3.62,1.92,4.43), box(rose,3.16,5.87,0,3.45,.45,4.65),
    box(ink,-1.72,4.79,0,5,1.95,5.02), box(rose,-1.72,5.95,0,5.96,.53,6.48),
    box(ink,5,2.42,0,.32,.64,4), drum(cream,-1.55,7.51,0,.38,2.41,1.21,6), ball(rose,-1.55,9.27,0,1.67)
  ]),
  elephant: () => [
    ball(steel,0,4,-1,3.5,3.3,4), corners((i,j) => box(steel,i*2,1.64,j*2-1,2,3.28,2.24)),
    ball(silver,0,5,2.58,3.43,3.11,2.98), pair(i => [
      ball(steel,i*3.5,5,2,2,2.41,1.12,6,4), bar(cream,1.34*i,3.9,4,1.7*i,2.8,6.35,.61,0)]),
    eyes(1.34,5.38,5.06,.44), bar(silver,0,4.31,4.56,0,1.44,6,1.14,.72), bar(silver,0,1.53,5.7,0,2,7.8,.72,.89)
  ],
  tree: () => [drum(wood,0,2.76,0,1,5.52,.69), ball(leaf,0,6,0,3.61,3,3.5), ball(lime,0,8,0,2.87),
    around(6,(x,z) => dot(red,3.24*x,6.39,3.24*z,.68))
  ],
  tractor: () => profile([pair(i => [wheel(-2.86,2,2.25*i,2.05), wheel(3.85,1.29,2*i,1.35)]),
    box(leaf,.69,2.56,0,10.48,2.73,3.82), box(sky,-1.8,5,0,4,3.6,3.62), box(lime,-1.8,7,0,5,.57,4.61),
    box(ink,2.31,5,.91,.53,3.5,.53), box(cream,5.96,2.69,0,.29,1.85,2.97)
  ]),
  hotdog: () => [
    pair(i => [wheel(-2.35,1.15,i*2.22,1.49), box(ink,i*3.32,5,0,.31,6,.31)]), box(red,0,2.59,0,8,2.94,4),
    repeat(7,i => box(i%2?cream:red,(i-3)*1.4,7,0,1.4,1.17,6.2)),
    pair(i => box(tan,0,8.48,i,7.84,1.66,1.68)), drum(red,0,8.99,0,.89,9.34,.89,8,90), box(cream,0,9.86,0,7,.36,.48)
  ],
  statue: () => [box(steel,0,1,0,5,2,5), drum(mint,0,4.6,0,2.2,5.6,1.21,6), ball(mint,0,8.1,0,1.35),
    repeat(7,i => bar(leaf,0,8.15,0,2.49*Math.sin((i-3)*.51),8.15+2.49*Math.cos((i-3)*.51),0,.65,0,4)),
    bar(mint,-.86,6.6,0,-3,10,0,.78,.46), drum(leaf,-3,10,0,.46,1,1), ball(gold,-3,11.2,0,.76,1.35,.76),
    box(leaf,1.14,5.8,1,1.68,2,.71,-22), eyes(.51,8.1,1.24,.21)
  ],
  bus: () => profile([
    wheels(4.6,1,2.21,1.34), box(gold,0,2.33,0,13,2.49,4.58), box(gold,-.85,4.33,0,11.32,3.35,4.57),
    repeat(6,i => box(ink,i*1.77-5.21,4.58,0,1.41,1.74,4.67)), box(ink,0,2.46,0,13.08,.41,4.66),
    box(sky,-.85,4.68,0,11.51,1.71,3.95), pair(i => box(red,-6.58,5.41,i*1.5,.25,.6,.64))
  ]),
  house: () => [box(cream,0,2.84,0,8,5.68,7), roof(red,5.49,4.66,8),
    box(wood,0,1.66,3.55,2,3.32,.36), pair(i => box(sky,2.57*i,3.07,0,1.75,2,7.14)),
    box(brown,2.36,8,-1.8,1.41,4,1.53)
  ],
  balloon: () => [ball([rose,lemon],0,7,0,4.1,4.55,4.1,12,6), box(wood,0,.68,0,2.51,1.63,2.51),
    corners((i,j) => bar(brown,i,1,j,i*2.21,4.55,j*2.21,.117,.117,4)), drum(orange,0,2.88,0,1.69,1.48,2.47)
  ],
  silo: () => [drum(silver,0,4.6,0,2.78,9.2,2.78,10), drum(red,0,10,0,3.18,2.3,.75,10),
    repeat(3,i => drum(steel,0,1+i*3.6,0,2.85,.35,2.85,10)), box(brown,0,1.55,2.65,2,3.1,.32)
  ],
  windmill: () => [
    drum(cream,0,4,0,3,8,1.86), drum(red,0,9,0,2.58,3,0), box(brown,0,1.41,2.65,1.55,2.82,.56),
    around(4,(x,y,a) => box(wood,2*(x-y),7+2*(x+y),3,1.24,5.49,.42,45-a)),
    drum(gold,0,7,3,.91,1,.91,8,0,90)
  ],
  barn: () => [box(red,0,3,0,9,6,8), roof(ink,6,5.3,9), box(wine,0,2.4,4,5,4.8,.41),
    pair(i => [box(cream,2.5*i,2.4,4.28,.47,4.8,.35), box(cream,0,2.42,4.33,6.48,.36,.29,42*i)]),
    box(cream,0,4.95,4.26,5.49,.51,.4), box(gold,0,6.65,0,2,1.18,9.11), box(cream,0,4.06,-4.05,7,.52,.26)
  ],
  watertower: () => [drum(sky,0,8,0,3,4), drum(red,0,10.82,0,3.55,2,0), drum(white,0,8,0,3.09,.87),
    corners((i,j) => box(steel,1.73*i,3,1.73*j,.45,6,.45)),
    pair(i => [box(steel,0,3,1.73*i,4.9,.39,.36,42), box(steel,1.73*i,3,0,.35,.39,4.91,0,42)])
  ],
  circus: () => [
    drum([red,white],0,2,0,5.3,4,5.3,12), drum([red,white],0,6,0,6,4.62,0,12), flag(0,9,0),
    drum(gold,0,3.73,0,6.07,.53,6.07,12), box(plum,0,1.57,5.18,3,3.14,.5)
  ],
  whale: () => profile([ball(blue,0,3,0,5.36,3.22,3.3,10,5), ball(ice,.64,1.9,0,4.43,2.34,3.16),
    pair(i => [dot(ink,2.83,3.91,2.68*i,.53), bar(blue,-4,3,0,-6.4,5.26,i*2.84,.69,1.36),
      bar(sky,1,6.77,0,1,8.48,i*1.86,.39,.75), dot(sky,1,7.77,2.47*i,.49)]), drum(sky,1,6.32,0,.44,2)
  ]),
  airplane: () => [
    ball(white,0,2,0,1.52,1.47,7.8,8,6), box(blue,0,2,0,11.5,.7,2.72), box(red,0,2,-5.69,5.6,.54,1.71),
    box(red,0,3.1,-5.68,.61,3.26,1.71,0,-19), box(sky,0,2.6,5.9,2.14,1,.97),
    pair(i => drum(steel,i*3.48,1.16,.19,.8,3.51,.8,8,0,90))
  ],
  apartment: () => [
    box(orange,0,5,0,7,10,5.6), box(cream,0,10,0,7.46,.69,6), box(steel,1,10.7,-1,2.53,1,2),
    repeat(4,j => [repeat(3,i => box(i===j?lemon:sky,(i-1)*2.25,j*2.35+1.49,0,1.42,1.44,5.73)),
      box(cream,0,j*2.35+.49,0,7.22,.32,6.44)])
  ],
  rollercoaster: () => [ring(red,0,4,0,3.76,.47), box(gold,0,.43,0,13,.53,6.87),
    repeat(3,i => box(i%2?gold:blue,1.51*(i-1),6.86+(i%2)*.34,0,1.46,1.24,2.12,(1-i)*24)),
    pair(i => [box(red,i*5.3,2.35,0,4.86,.63,.97,i*41), box(red,0,.72,i*2.92,12,.36,.44),
      box(steel,6.56*i,1.98,0,.55,3.91,.58),
      pair(j => box(steel,i*2.42,3.4,1.29*j,.57,7,.62,0,-j*22))])
  ],
  ferris: () => [ring(rose,0,6,0,4.63,.36,0,0,360,8), dot(gold,0,6,0,1.05),
    around(8,(x,y,a,i) => [box([blue,gold,rose,mint][i%4],4.68*x,5.73+4.68*y,0,1.87,1.5,1.8),
      box(white,x*2.26,6+y*2.26,0,.3,4.61,.34,-a)]),
    corners((i,j) => box(blue,1.55*i,3,1.28*j,.56,6.85,.53,i*27))
  ],
  lighthouse: () => [repeat(5,i => drum(i%2?red:white,0,i*1.9,0,2.7-i*.29,1.9,2.41-i*.29)),
    drum(ink,0,8.69,0,2.18,.63), drum(lemon,0,10,0,1.36,2), drum(red,0,11.57,0,2.04,1.42,0),
    box(ink,0,.43,2.49,1.33,2.76,.5)
  ],
  crane: () => [
    box(gold,0,9,0,13,.91,1.36), box(steel,-5.4,8.29,0,2,2.6,2), box(sky,-.99,7.65,0,2.13,2.15,1.97),
    pair(i => box(gold,-2.4+i*.71,5.52,0,.47,11.04,1.43)),
    repeat(5,i => box(gold,-2.4,1+i*1.75,0,2.2,.44,.61,i%2?49:-49)),
    bar(ink,-2.4,11,0,6.41,9,0,.14), box(ink,5,6.63,0,.23,5,.22), box(red,5,4,0,1.14,1,1.16)
  ],
  stadium: () => [
    drum(white,0,1.23,0,4.83,2.46,5.74,12), drum([red,blue],0,2.71,0,5.75,.6,6,12), drum(lime,0,3,0,4.33,.13,4.33,12),
    box(white,0,3.1,0,.22,.1,8.32), ring(white,0,3.1,0,1.25,.14,90,0,360,8),
    pair(i => [box(white,i*3.46,3.57,0,.42,1,2.4), box(blue,i*4.82,3.84,0,.34,1.7,3)])
  ],
  skyscraper: () => [
    box(blue,0,6,0,5.2,12,5), box(steel,0,12.5,0,3.6,2.4,3.6), drum(lemon,0,14.77,0,.22,3),
    repeat(6,i => repeat(3,j => box([ice,sky,lemon][(i*j+i+j)%3],(j-1)*1.54,1+i*1.93,0,1.04,1.14,5.1))),
    repeat(5,i => box(sky,0,2+i*2,0,5.31,.77,3.8))
  ],
  ship: () => profile([box(red,0,.61,0,11.6,1.31,4.1), box(ink,0,1.81,0,13,1.52,4.91),
    repeat(3,i => [box(white,-.5,3+i,0,10-2*i,1.1,4.26-i*.34), box(sky,-.5,3+i,0,9-2*i,.52,4.34-i*.34)]),
    pair(i => [drum(red,-1+i*1.47,6,0,.79,2), drum(ink,-1+i*1.47,7,0,.84,.62)])
  ]),
  castle: () => [
    box(silver,0,2.29,0,8,4.58,7), box(silver,0,5,0,4.41,4.49,4), drum(blue,0,8,0,3.7,3,0,4,0,0,45),
    flag(0,10,0), flag(4,9,-3.41), corners((i,j) => [drum(cream,4*i,3,3.41*j,1.46,6), drum(red,4*i,7,3.41*j,1.77,3,0)]),
    box(ink,0,1.69,3.5,2.77,3.38,.63), drum(ink,0,3.12,3.5,1.38,.61,1.38,8,0,90)
  ],
  robot: () => [
    box(blue,0,4,0,4.76,4.16,2.98), box(silver,0,8,0,6,3.85,3.73), box(ink,0,8.27,1.92,5,1.92,.44),
    drum(ink,0,10.7,0,.19,1.97), dot(red,0,11.98,0,.78), box(red,0,4,1.52,2.46,1.69,.33),
    pair(i => [dot(mint,i*1.33,8.3,2.13,.6), box(ink,i*1.49,1,0,2.14,2.47,3.28),
      box(red,3.26*i,4,0,1.72,4,2.34,i*16), box(blue,i*3,8,0,1,2,2)])
  ],
  pyramid: () => [
    repeat(7,i => drum(i===6?gold:i%2?tan:cream,0,i*1.31,0,9-i*1.28,1.31,7.72-i*1.28,4,0,0,45)),
    box(brown,0,.76,5.72,2.5,2.83,1.09)
  ],
  kraken: () => [
    ball(violet,0,5.36,0,3.68,4.27,3.68,9,5), pair(i => [dot(white,i*1.55,5,3.11,1.07), dot(ink,i*1.4,5,3.94,.63)]),
    around(8,(x,z,a,i) => [bar(violet,x,3,z,x*5,1,z*5,1.41,.88,5), bar(rose,4.8*x,1,4.8*z,6*x,3+i%2,6*z,.97,.37,5)]),
    ring(wine,0,3.17,3.19,.74,.34,0,0,360,7)
  ],
  iceberg: () => [drum(sky,0,.73,0,5.61,1.6,5.27,7), drum(ice,0,3.8,0,4.57,6,1.64,5,-14),
    pair(i => drum(white,3.51*i,2.52,0,2.25,4.37,.67,5,-22*i)), drum(white,1,6.93,0,1.77,1.46,.77,5,-14)
  ],
  cloud: () => [
    ball(white,0,4,0,3.22,3.51,2.77), ball(ice,0,3,-1.8,3.41,2.68,2.45), pair(i => [ball(ice,3.15*i,3,0,2.87,2.64,2.58),
      dot(ink,1.32*i,3.53,2.53,.48), box(ink,1.42*i,4.43,2.6,2.33,.46,.45,i*25),
      box(ink,.5*i,2.23,2.32,1.31,.35,.41,-i*21)]),
    box(gold,.1,-.07,0,1.24,3.73,1,-34), box(gold,0,-1.26,0,2.92,1,1), box(gold,.18,-2.71,0,1.23,4.06,1,-34)
  ],
  ufo: () => [
    drum(violet,0,1,0,3,2,5.82,12), drum(silver,0,2.67,0,5.82,1.42,2.91,12), ball(mint,0,3.3,0,2.75,2.7,2.75),
    around(8,(x,z) => dot(lemon,5.18*x,2,5.18*z,.61))
  ],
  island: () => [drum(sky,0,.23,0,5.74,.54,5.74,10), drum(tan,0,.77,0,4.56,1.04,3.58),
    bar(wood,-1.8,1,0,0,6.19,0,.67,.38), around(7,(x,z,a,i) => bar(i%2?leaf:lime,0,6.24,0,4.37*x,5.4,z*4.37,1.21,0,4)),
    pair(i => dot(wood,.88*i,5.64,.7,.64))
  ],
  volcano: () => [
    drum(plum,0,3,0,6,6,2.53,9), drum(red,0,6,0,2.86,.83,2.26,9), drum(lemon,0,6.41,0,1.89,.21),
    around(5,(x,z,a,i) => bar(orange,x*2.33,6,z*2.33,x*(5.1-.6*(i%3)),1+i%3,z*(5.1-.6*(i%3)),.84,.28,5)),
    dot(orange,1,8.12,0,.76), dot(red,-.8,9.4,0,.5)
  ],
  satellite: () => [drum(white,0,0,0,1.57,6,1.57,8,0,90), box(gold,0,0,0,11,.63,1),
    pair(i => [box(blue,i*5,0,0,5.77,3.76,.61,27), repeat(3,j => box(sky,i*(3+j*2),0,0,.18,3.82,.68,27)),
      drum(steel,0,0,2*i,1.73,.79,1.73,8,0,90)]), drum(gold,0,0,3,.97,.65,.97,8,0,90)
  ],
  comet: () => [ball(orange,3,2,0,3), ball(lemon,3.79,2,0,2.6), bar(red,2,2,0,-7,6,0,2.43,0),
    pair(i => bar(gold,2,2,1.56*i,-4,5,2.78*i,1.32,0))
  ],
  mountain: () => [
    [-3,3,0].map((x,i) => [drum(i===2?steel:plum,x,i===2?3:2,i-1,i===2?5:3.9,i===2?6:4,1.74,6),
      drum(white,x,i===2?7.49:5.33,i-1,1.84,i===2?3:2.69,0,6)])
  ],
  moon: () => [
    ball(cream,0,0,0,5,5,5,12,8),[[2,2,3.48],[-2,-1,3.77],[-3,3,-1.2],[2,-2,-3.46],[.7,4.26,-1.45],[4.11,-2,0]].map(
      ([x,y,z]) => bar(tan,x*.85,y*.85,z*.85,x*1.14,y*1.14,z*1.14,1.5,1.24,7))
  ],
  planet: () => [ball(violet,0,0,0,3.46,3.46,3.46,12,6), ring(gold,0,0,0,5.25,.61,68,-40,360,16),
    drum(rose,0,.79,0,3.48,.89,3.26,12)
  ],
  sun: () => [
    ball(gold,0,0,0,4.11,4.11,4.11,10,6), around(12,(x,y) => bar(orange,3.76*x,3.76*y,0,5.84*x,5.84*y,0,1,0,5)),
    pair(i => [pair(j => box(ink,(1.48+.44*j)*i,.39,3.71,.99,.36,.41,22*i*j)), dot(rose,i*2.27,-.68,3.17,.61)]),
    dot(wine,0,-1.26,3.86,.65)
  ]
};

export function buildModel(id) {
  const positions = [], colors = [];
  for (const {geo, color} of [toys[id]()].flat(Infinity)) {
    const pos = geo.toNonIndexed().attributes.position;
    positions.push(...pos.array);
    const palette = [color].flat().map(hex => new T.Color(hex));
    // Longitude repeats every row of vertices, including the duplicated seam. Caps fan out one triangle per stripe.
    const stride = (geo.parameters.radialSegments || geo.parameters.widthSegments) + 1;
    for (let i = 0; i < pos.count; i += 3) {
      let stripe = 0;
      if (palette.length > 1) {
        const idx = geo.index.array;
        stripe = geo.groups.length && i >= geo.groups[0].count
          ? (i / 3) % palette.length
          : Math.min(idx[i] % stride, idx[i+1] % stride, idx[i+2] % stride) % palette.length;
      }
      const {r,g,b} = palette[stripe];
      colors.push(r,g,b,r,g,b,r,g,b);
    }
  }
  const model = new T.BufferGeometry();
  model.setAttribute('position', new T.Float32BufferAttribute(positions,3));
  model.setAttribute('color', new T.Float32BufferAttribute(colors,3));
  model.computeBoundingBox();
  const center = model.boundingBox.getCenter(new T.Vector3());
  const scale = 2 / Math.max(...model.boundingBox.getSize(new T.Vector3()));
  model.translate(-center.x,-model.boundingBox.min.y,-center.z).scale(scale,scale,scale);
  model.computeVertexNormals();
  return model;
}
