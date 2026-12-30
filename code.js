// A save squeezed into a short code to write down, for browsers that won't store anything.
// Changing SLOTS or DIGITS breaks every code people already have.
import { END, MAX_LEVEL, UPGRADES, stepsAt, zAt } from './sim.js';

const DIGITS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // no I, L, O or U, so nothing is misread
const KEYS = Object.keys(UPGRADES);
const SLOTS = [32, 32, 32, 32, 2048, 64, 16], CHECK = 1024;  // four levels, best in steps, hills, spare stars. Coins go on top.
const pack = (sizes, values, top) => sizes.reduceRight((n, size, i) => n * BigInt(size) + BigInt(Math.min(size - 1, values[i])), BigInt(top));
function checksum(n) { let h = 7; for (; n; n >>= 8n) h = (h * 131 + Number(n & 255n)) % 1021; return h; }

export function encodeSave({ coins, best, laps, stars, levels }) {
  const steps = Math.floor(Math.min(END, stepsAt(best)) + 1e-6);  // the nudge keeps a decoded best from slipping a step
  const body = pack(SLOTS, [...KEYS.map(k => levels[k]), steps, laps, Math.max(0, stars - laps)], coins);
  let n = pack([CHECK], [checksum(body)], body), text = '';
  for (; n; n >>= 5n) text = DIGITS[Number(n & 31n)] + text;
  return text.match(/.{1,4}/g).join('-');
}

// Gives back the saved fields, or null when the code has a typo in it.
export function decodeSave(text) {
  const clean = text.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (!clean || clean.length > 24 || [...clean].some(c => !DIGITS.includes(c))) return null;
  let n = [...clean].reduce((sum, c) => sum * 32n + BigInt(DIGITS.indexOf(c)), 0n);
  const take = size => { const value = Number(n % BigInt(size)); n /= BigInt(size); return value; };
  const check = take(CHECK);
  if (check !== checksum(n)) return null;
  const [sling, goo, core, coins, steps, laps, spare] = SLOTS.map(take), levels = { sling, goo, core, coins };
  if (steps > END || KEYS.some(k => levels[k] > MAX_LEVEL)) return null;
  return { coins: Number(n), best: zAt(steps), laps, stars: laps + spare, levels };
}
