// A save squeezed into a short code to write down, for browsers that won't store anything.
// Changing any of these numbers breaks codes people already have. Every code
// still loads: the first ones have nothing in front, U added the longest air, and U0 added the run counts.
import { END, MAX_LEVEL, UPGRADES, stepsAt, zAt } from './sim.js';

const DIGITS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // no I, L, O or U, so nothing is misread
const KEYS = Object.keys(UPGRADES);
const SLOTS = [32, 32, 32, 32, 2048, 64, 16], CHECK = 1024;  // four levels, best in steps, hills, spare stars. Coins go on top.
const AIR = 256;                                    // longest air, in tenths of a second
const SINCE = 16, TRIES = 128;                      // first hill with a full count, then the runs on each hill so far
const pack = (sizes, values, top) => sizes.reduceRight((n, size, i) => n * BigInt(size) + BigInt(Math.min(size - 1, values[i])), BigInt(top));
function checksum(n) { let h = 7; for (; n; n >>= 8n) h = (h * 131 + Number(n & 255n)) % 1021; return h; }

export function encodeSave({ coins, best, laps, stars, levels, air, tries, since }) {
  const steps = Math.floor(Math.min(END, stepsAt(best)) + 1e-6);  // the nudge keeps a decoded best from slipping a step
  const body = pack([...SLOTS, AIR, SINCE, ...tries.map(() => TRIES)], [...KEYS.map(k => levels[k]), steps, laps, Math.max(0, stars - laps), Math.round(air * 10), since, ...tries], coins);
  let n = pack([CHECK], [checksum(body)], body), text = '';
  for (; n; n >>= 5n) text = DIGITS[Number(n & 31n)] + text;
  return ('U0' + text).match(/.{1,4}/g).join('-');
}

// Gives back the saved fields, or null when the code has a typo in it.
export function decodeSave(text) {
  const typed = text.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  const [, mark, clean] = typed.match(/^(U?0?)(.*)$/);   // a code proper never starts with 0
  if (!clean || clean.length > 120 || [...clean].some(c => !DIGITS.includes(c))) return null;
  let n = [...clean].reduce((sum, c) => sum * 32n + BigInt(DIGITS.indexOf(c)), 0n);
  const take = size => { const value = Number(n % BigInt(size)); n /= BigInt(size); return value; };
  const check = take(CHECK);
  if (check !== checksum(n)) return null;
  const [sling, goo, core, coins, steps, laps, spare] = SLOTS.map(take), levels = { sling, goo, core, coins };
  if (steps > END || KEYS.some(k => levels[k] > MAX_LEVEL)) return null;
  const kept = { best: zAt(steps), laps, stars: laps + spare, levels };
  if (mark[0] === 'U') kept.air = take(AIR) / 10;
  if (mark === 'U0') { kept.since = take(SINCE); kept.tries = Array.from({ length: laps + 1 }, () => take(TRIES)); }
  return { ...kept, coins: Number(n) };
}
