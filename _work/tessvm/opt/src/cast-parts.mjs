// The pieces of runtime/cast.js that build.mjs swaps: [what is there, what goes in].
// Each new piece gives the same answer as the old one for every input (casttest.mjs checks it
// against the untouched file, value for value); it only asks fewer questions on the way.
//
// What the answers rest on is unchanged: `readsBack(a, p)` — whether |a| written with p decimals
// reads back as the same double — is the original function, and it only ever turns from false to
// true as p grows. Everything below is a different order of asking it.

const T = '        ';      // where the stripped type annotations left their blanks

export const castEdits = [
    // 1. decimalsBelow: the same search, asked from the ends first
    [
`export function decimalsBelow(a${T}, limit${T})${T} {
  // A shorter tail reads back at every longer one, so the shortest is a search.
  let low = 1;
  let high = limit;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (readsBack(a, middle)) {
      high = middle;
    } else {
      low = middle + 1;
    }
  }
  return low;
}`,
`export function decimalsBelow(a${T}, limit${T})${T} {
  return shortest(a, 1, limit);
}
/**
 * The shortest tail of \`a\` from \`low\` up to \`high\`, where it is known to read
 * back. A shorter tail reads back at every longer one, so this is a search —
 * but what a work writes itself (0.1, 0.25) is a digit or two long and what its
 * trigonometry leaves fills the whole width, so the two ends are asked before
 * the middle is halved.
 */
function shortest(a${T}, low${T}, high${T})${T} {
  if (low >= high || readsBack(a, low)) {
    return low;
  }
  if (low + 1 >= high || readsBack(a, low + 1)) {
    return low + 1;
  }
  if (!readsBack(a, high - 1)) {
    return high;
  }
  let from = low + 2;
  let to = high - 1;
  while (from < to) {
    const middle = (from + to) >> 1;
    if (readsBack(a, middle)) {
      to = middle;
    } else {
      from = middle + 1;
    }
  }
  return from;
}
/** The shortest tail both \`a\` and \`b\` read back at, up to \`high\` where both do. */
function shortestBoth(a${T}, b${T}, high${T})${T} {
  if (high <= 1 || (readsBack(a, 1) && readsBack(b, 1))) {
    return 1;
  }
  if (high === 2 || (readsBack(a, 2) && readsBack(b, 2))) {
    return 2;
  }
  if (!(readsBack(a, high - 1) && readsBack(b, high - 1))) {
    return high;
  }
  let from = 3;
  let to = high - 1;
  while (from < to) {
    const middle = (from + to) >> 1;
    if (readsBack(a, middle) && readsBack(b, middle)) {
      to = middle;
    } else {
      from = middle + 1;
    }
  }
  return from;
}`,
    ],

    // 2. gridWall: by the binary exponent instead of a search
    [
`function gridWall(a${T})${T} {
  let low = 0;
  let high = DECIMAL_CAP;`,
`const WORDS = new Float64Array(1);
const HALVES = new Uint32Array(WORDS.buffer);
WORDS[0] = 1;
/** Which half of a double holds its exponent on this machine. */
const HIGH_HALF = HALVES[1] === 0x3ff00000 ? 1 : 0;
/**
 * \`gridWallSearch\` of the largest double of every binary exponent. The wall
 * only falls as a number grows, and across one exponent it moves by one step at
 * most, so the wall of any double is this or the next — one product tells which.
 * An exponent where that did not hold, and the one infinity and NaN share, is
 * marked -1 and searched.
 */
const WALLS = new Int8Array(2048).fill(-1);
for (let exponent = 0; exponent < 2047; exponent += 1) {
  HALVES[HIGH_HALF] = (exponent << 20) | 0xfffff;
  HALVES[1 - HIGH_HALF] = 0xffffffff;
  const least = gridWallSearch(WORDS[0]);
  HALVES[HIGH_HALF] = exponent << 20;
  HALVES[1 - HIGH_HALF] = 0;
  if (gridWallSearch(WORDS[0]) - least <= 1) {
    WALLS[exponent] = least;
  }
}
function gridWall(a${T})${T} {
  WORDS[0] = a;
  const least = WALLS[(HALVES[HIGH_HALF] >>> 20) & 0x7ff] ;
  if (least < 0) {
    return gridWallSearch(a);
  }
  if (least > DECIMAL_CAP) {
    return least;
  }
  return a * TENS[least]  >= EXACT_LIMIT ? least : least + 1;
}
function gridWallSearch(a${T})${T} {
  let low = 0;
  let high = DECIMAL_CAP;`,
    ],

    // 3. maxTail: whether both sides fit is asked before either tail is counted,
    //    and the two tails are then looked for together
    [
`  const left = ta >= 0 ? ta : tailOf(a, wall);
  if (left >= wall) {
    return DECIMAL_CAP;
  }
  const right = tb >= 0 ? tb : tailOf(b, wall);
  if (right >= wall) {
    return DECIMAL_CAP;
  }
  return left > right ? left : right;
}`,
`  // Whether a side fits under the wall is one question; counting its tail is
  // several. Both are asked the one question first, since either not fitting
  // settles the answer, and only the longer of the two tails is then looked for.
  const below = wall - 1;
  let left = ta;
  let right = tb;
  let absA = 0;
  let absB = 0;
  if (left >= 0) {
    if (left >= wall) {
      return DECIMAL_CAP;
    }
  } else if (Number.isInteger(a)) {
    left = 0;
  } else {
    absA = a < 0 ? -a : a;
    if (!readsBack(absA, below)) {
      return DECIMAL_CAP;
    }
  }
  if (right >= 0) {
    if (right >= wall) {
      return DECIMAL_CAP;
    }
  } else if (Number.isInteger(b)) {
    right = 0;
  } else {
    absB = b < 0 ? -b : b;
    if (!readsBack(absB, below)) {
      return DECIMAL_CAP;
    }
  }
  if (left < 0) {
    if (right < 0) {
      return shortestBoth(absA, absB, below);
    }
    if (right >= 1 && readsBack(absA, right)) {
      return right;
    }
    return shortest(absA, right + 1, below);
  }
  if (right < 0) {
    if (left >= 1 && readsBack(absB, left)) {
      return left;
    }
    return shortest(absB, left + 1, below);
  }
  return left > right ? left : right;
}`,
    ],

    // 4. sumTail: two tails that have to share the room under the wall
    [
`  const left = ta >= 0 ? ta : tailOf(a, wall);
  if (left >= wall) {
    return DECIMAL_CAP;
  }
  const right = tb >= 0 ? tb : tailOf(b, wall);
  if (right >= wall || left + right >= wall) {
    return DECIMAL_CAP;
  }
  return left + right;
}`,
`  // The two tails together have to stay under the wall, so what one takes is
  // what the other has left — and a side that cannot fit in what is left
  // settles the answer without its tail being counted.
  let left = ta;
  let right = tb;
  if (left < 0 && Number.isInteger(a)) {
    left = 0;
  }
  if (right < 0 && Number.isInteger(b)) {
    right = 0;
  }
  if (left >= 0 && right >= 0) {
    return left >= wall || right >= wall || left + right >= wall ? DECIMAL_CAP : left + right;
  }
  const absA = a < 0 ? -a : a;
  const absB = b < 0 ? -b : b;
  if (left >= 0 || right >= 0) {
    const known = left >= 0 ? left : right;
    const other = left >= 0 ? absB : absA;
    const room = wall - 1 - known;
    if (room < 1 || !readsBack(other, room)) {
      return DECIMAL_CAP;
    }
    return known + shortest(other, 1, room);
  }
  // Neither is an integer, so each tail is a digit at least and one of the two
  // is no longer than half the room. Two long decimals fail that at once.
  if (wall <= 2) {
    return DECIMAL_CAP;
  }
  const half = (wall - 1) >> 1;
  let short = absA;
  let long = absB;
  if (!readsBack(absA, half)) {
    if (!readsBack(absB, half)) {
      return DECIMAL_CAP;
    }
    short = absB;
    long = absA;
  }
  if (!readsBack(long, wall - 2)) {
    return DECIMAL_CAP;
  }
  const first = shortest(short, 1, half);
  const room = wall - 1 - first;
  if (!readsBack(long, room)) {
    return DECIMAL_CAP;
  }
  return first + shortest(long, 1, room);
}`,
    ],

    // 5. snap: round on the grid with arithmetic instead of through text
    [
`  if (Math.abs(result) * SPACING >= TENTHS[places] ) {
    return result;
  }
  return Number(result.toFixed(places));
}`,
`  if (Math.abs(result) * SPACING >= TENTHS[places] ) {
    return result;
  }
  return gridRound(result, places);
}
/**
 * \`Number(x.toFixed(places))\` without the text, where \`|x| * 10 ** places\`
 * is below \`EXACT_LIMIT\`: the rounding is the one \`readsBack\` decides, and an
 * integer over a power of ten is one correctly rounded division, which lands on
 * the double the text would parse to.
 */
function gridRound(x${T}, places${T})${T} {
  // \`Math.abs\`, so that -0 goes in as 0 and comes out as the 0 \`toFixed\` writes.
  const a = Math.abs(x);
  const ten = TENS[places] ;
  const scaled = a * ten;
  if (!(scaled < EXACT_LIMIT)) {
    return Number(x.toFixed(places));
  }
  const splitA = SPLIT * a;
  const highA = splitA - (splitA - a);
  const lowA = a - highA;
  const splitTen = SPLIT * ten;
  const highTen = splitTen - (splitTen - ten);
  const lowTen = ten - highTen;
  const error = ((highA * highTen - scaled) + highA * lowTen + lowA * highTen) + lowA * lowTen;
  let rounded = Math.floor(scaled);
  if (scaled - rounded - 0.5 + error >= 0) {
    rounded += 1;
  }
  // \`toFixed\` writes -0 as "0", so only a value below zero keeps its sign.
  return x < 0 ? -(rounded / ten) : rounded / ten;
}`,
    ],
];
