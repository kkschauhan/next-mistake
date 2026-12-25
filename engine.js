// Next Mistake: works out which wrong rule a student is following from the answers they give.
// Everything runs in the page. No server, no model calls, no network.

const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const frac = (n, d) => { const g = gcd(n, d) || 1; return d / g === 1 ? String(n / g) : `${n / g}/${d / g}`; };
const dec = x => String(Number(x.toFixed(6)));
const places = s => (s.split('.')[1] || '').length;

// Repeatable random numbers, so every reader gets the same questions and the same results.
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- the procedures students follow, right and wrong ----------

function subtract(a, b, r) {
  const t = [...String(a)].reverse().map(Number), low = [...String(b)].reverse().map(Number), out = [];
  for (let i = 0; i < t.length; i++) {
    const u = low[i];
    if (u === undefined) { out.push(t[i]); continue; }
    if (r.minusZero && u === 0) { out.push(0); continue; }
    if (t[i] === 0 && u > 0 && r.zeroTop) { out.push(r.zeroTop === 'copy' ? u : 0); continue; }
    if (t[i] >= u) { out.push(t[i] - u); continue; }
    if (r.borrow === 'flip') { out.push(u - t[i]); continue; }
    if (r.borrow === 'zero') { out.push(0); continue; }
    if (r.borrow !== 'free') {
      let j = i + 1;
      if (t[j] > 0) t[j]--;
      else if (r.borrow === 'nine') t[j] = 9;
      else {
        while (j < t.length && t[j] === 0) { if (r.borrow !== 'skip') t[j] = 9; j++; }
        if (j < t.length) t[j]--;
      }
    }
    out.push(t[i] + 10 - u);
  }
  return String(Number(out.reverse().join('')));
}

function fractions(q, r) {
  const [a, b, c, d] = q.n;
  if (q.kind === 'whole') return r.whole ? frac(a * c, a * d) : frac(a * c, d);
  if (q.kind === 'times') {
    if (r.times === 'common') return frac(a * c * (b * d / gcd(b, d)), b * d);
    if (r.times === 'cross') return frac(a * d, b * c);
    return frac(a * c, b * d);
  }
  if (r.add === 'straight') return frac(a + c, b + d);
  if (b !== d && r.add === 'bigger') return frac(a + c, Math.max(b, d));
  if (b !== d && r.add === 'multiply') return frac(a + c, b * d);
  return frac(a * d + c * b, b * d);
}

function decimals(q, r) {
  const [x, y] = q.n;
  if (q.kind === 'compare') {
    const px = places(x), py = places(y);
    if (px !== py && r.compare === 'longer') return px > py ? x : y;
    if (px !== py && r.compare === 'shorter') return px < py ? x : y;
    return Number(x) > Number(y) ? x : y;
  }
  if (q.kind === 'ten') return dec(r.ten ? Number(x) : Number(x) * 10);
  if (q.kind === 'times') {
    const whole = Number(x.replace('.', '')) * Number(y.replace('.', ''));
    return dec(whole / 10 ** (r.times ? Math.max(places(x), places(y)) : places(x) + places(y)));
  }
  const [xi, xf = '0'] = x.split('.'), [yi, yf = '0'] = y.split('.');
  if (r.add === 'parts') return dec(Number(`${Number(xi) + Number(yi)}.${Number(xf) + Number(yf)}`));
  if (r.add === 'right') return dec((Number(x.replace('.', '')) + Number(y.replace('.', ''))) / 10 ** Math.max(places(x), places(y)));
  return dec(Number(x) + Number(y));
}

function signs(q, r) {
  const [a, b, c] = q.n;
  switch (q.kind) {
    case 'mixed': return String(r.ltr ? (a + b) * c : a + b * c);
    case 'minusplus': return String(r.addFirst ? a - (b + c) : a - b + c);
    case 'negneg': return String(r.negNeg ? a + b : -a - b);
    case 'minusneg': return String(r.minusNeg ? a - b : a + b);
    case 'negplus': return String(r.negPlus ? -(a + b) : -a + b);
    case 'bracket': return String(r.bracket ? a * b + c : a * (b + c));
    case 'power': return String(r.power ? a * b : a ** b);
    default: return String(r.square ? (r.power ? 2 * a + 2 * b : a * a + b * b) : (r.power ? 2 * (a + b) : (a + b) ** 2));
  }
}

// ---------- questions ----------

const pick = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
function pool(make, count, seed) {
  const r = rng(seed), seen = new Set(), out = [];
  for (let tries = 0; out.length < count && tries < 9000; tries++) {
    const q = make(r, out.length);
    if (!q || seen.has(q.text)) continue;
    seen.add(q.text); out.push(q);
  }
  return out;
}

const subPool = pool((r, i) => {
  const wide = i % 4;
  let a = wide === 0 ? pick(r, 21, 98) : wide === 3 ? pick(r, 1001, 9300) : pick(r, 201, 990);
  if (wide === 2) a = Number(String(a)[0] + '0' + String(a)[2]);
  if (wide === 3 && i % 8 === 7) a = Number(String(a)[0] + '00' + String(a)[3]);
  let b = wide === 0 ? pick(r, 11, a - 2) : wide === 3 ? pick(r, 102, Math.min(a - 9, 5999)) : pick(r, 12, a - 9);
  if (i % 5 === 1) b = Math.floor(b / 100) * 100 + b % 10 || b;
  if (i % 7 === 2) b = Math.floor(b / 10) * 10;
  return b > 9 && a > b ? { kind: 'column', n: [a, b], text: `${a} − ${b}` } : null;
}, 72, 11);

const proper = r => { const d = pick(r, 2, 9); let n = pick(r, 1, d - 1); return gcd(n, d) === 1 ? [n, d] : null; };
const fracPool = pool((r, i) => {
  const p = proper(r), s = proper(r);
  if (!p || !s) return null;
  if (i % 3 === 0) {
    if (i % 6 === 0) { if (s[1] < 3 || s[0] < 2) return null; }
    const k = pick(r, 2, 6);
    return { kind: 'whole', n: [k, 1, ...s], text: `${k} × ${s[0]}/${s[1]}` };
  }
  if (i % 3 === 1) return { kind: 'times', n: [...p, ...s], text: `${p[0]}/${p[1]} × ${s[0]}/${s[1]}` };
  if (p[1] === s[1] && r() < .5) return null;
  return { kind: 'add', n: [...p, ...s], text: `${p[0]}/${p[1]} + ${s[0]}/${s[1]}` };
}, 60, 5);

const decPool = pool((r, i) => {
  const d = (k, big) => { const s = `${big ? pick(r, 0, 4) : 0}.${Array.from({ length: k }, (_, j) => pick(r, j === k - 1 ? 1 : 0, 9)).join('')}`; return s; };
  if (i % 5 < 2) {
    const x = d(pick(r, 1, 2)), y = d(pick(r, 1, 3));
    return Number(x) === Number(y) ? null : { kind: 'compare', n: [x, y], choices: [x, y], text: `Which is bigger, ${x} or ${y}?` };
  }
  if (i % 5 === 2) { const x = d(pick(r, 1, 2), 1), y = d(pick(r, 1, 2), 1); return { kind: 'add', n: [x, y], text: `${x} + ${y}` }; }
  if (i % 5 === 3) { const x = d(1), y = d(pick(r, 1, 2)); return { kind: 'times', n: [x, y], text: `${x} × ${y}` }; }
  const x = d(pick(r, 1, 2), 1); return { kind: 'ten', n: [x], text: `${x} × 10` };
}, 60, 3);

const KINDS = ['mixed', 'minusplus', 'negneg', 'minusneg', 'negplus', 'bracket', 'power', 'square'];
const signPool = pool((r, i) => {
  const kind = KINDS[i % 8], a = pick(r, 2, 9), b = pick(r, 2, 9), c = pick(r, 2, 9);
  const s = '−';
  if (kind === 'mixed') return { kind, n: [a, b, c], text: `${a} + ${b} × ${c}` };
  if (kind === 'minusplus') return { kind, n: [a + 9, b, c], text: `${a + 9} ${s} ${b} + ${c}` };
  if (kind === 'negneg') return { kind, n: [a, b], text: `${s}${a} ${s} ${b}` };
  if (kind === 'minusneg') return { kind, n: [a, b], text: `${a} ${s} (${s}${b})` };
  if (kind === 'negplus') return { kind, n: [a, b], text: `${s}${a} + ${b}` };
  if (kind === 'bracket') return { kind, n: [a, b, c], text: `${a} × (${b} + ${c})` };
  if (kind === 'power') { const e = pick(r, 2, 3); return a === 2 && e === 2 ? null : { kind, n: [a, e], text: `${a}${e === 2 ? '²' : '³'}` }; }
  return { kind, n: [a, b], text: `(${a} + ${b})²` };
}, 64, 9);

// ---------- the wrong rules, in words a teacher would use ----------
// `odds` is a starting guess at how common each one is. Sensitivity to these is tested in evaluate.mjs.

export const TOPICS = {
  subtraction: {
    name: 'Subtraction', pool: subPool, run: (q, r) => subtract(q.n[0], q.n[1], r),
    choices: [
      ['borrow', [
        ['flip', .14, 'Takes the smaller digit from the bigger one, whichever is on top', 'Ask for 41 − 38, then ask them to count up from 38 to 41. Their rule says 17. Counting says 3.'],
        ['zero', .05, 'Writes 0 when the top digit is too small', 'Ask for 52 − 49, then 52 − 48. Both come out as 10 under their rule, even though 48 is smaller than 49.'],
        ['free', .10, 'Borrows ten but never takes it from the next column', 'Ask for 32 − 5, then 27 + 5. Their rule gives 37, so taking 5 away made the number bigger.'],
        ['nine', .06, 'Turns a zero into 9 when borrowing, and forgets to keep borrowing', 'Ask for 205 − 7. Their rule says 298, which is more than they started with.'],
        ['skip', .06, 'Skips over a zero to borrow from the next digit, and leaves the zero as it was', 'Ask for 203 − 8 and have them add 8 back on to check.']]],
      ['zeroTop', [
        ['copy', .07, 'Thinks 0 take away a number is that number', 'Ask: you have 0 sweets and I take 6. How many do you have? Then look at 50 − 26.'],
        ['zero', .06, 'Thinks 0 take away a number is 0', 'Ask for 50 − 26 and 50 − 29. Their rule gives 30 both times.']]],
      ['minusZero', [[true, .04, 'Thinks a number take away 0 is 0', 'Ask: you have 7 sweets and I take none. How many are left?']]]]
  },
  fractions: {
    name: 'Fractions', pool: fracPool, run: fractions,
    choices: [
      ['add', [
        ['straight', .22, 'Adds the tops and adds the bottoms', 'Ask for 1/2 + 1/2. Their rule says 2/4, which is a half. So half a pizza and another half make half a pizza.'],
        ['bigger', .08, 'Adds the tops and keeps the bigger bottom', 'Ask for 1/2 + 1/4 with a folded strip of paper. Their rule says 2/4, which is only the half they started with.'],
        ['multiply', .06, 'Multiplies the bottoms but forgets to change the tops', 'Ask for 1/2 + 1/3. Their rule says 2/6, which is a third. Adding a half made nothing.']]],
      ['times', [
        ['common', .10, 'Finds a common bottom, then multiplies only the tops', 'Ask for half of a half. Their rule for 1/2 × 1/2 says 1/2.'],
        ['cross', .08, 'Cross-multiplies when multiplying', 'Ask for 1/2 × 1/2. Their rule says 1. Is half of a half a whole one?']]],
      ['whole', [[true, .12, 'Multiplies the top and the bottom by the whole number', 'Ask for 2 × 1/2. Their rule says 2/4, so two halves would still be a half.']]]]
  },
  decimals: {
    name: 'Decimals', pool: decPool, run: decimals,
    choices: [
      ['compare', [
        ['longer', .18, 'Thinks a longer decimal is always bigger', 'Ask which is more money, 0.5 or 0.35 of a pound. Write 0.50 underneath 0.5.'],
        ['shorter', .08, 'Thinks a shorter decimal is always bigger', 'Ask which is bigger, 0.3 or 0.87, and mark both on a number line.']]],
      ['add', [
        ['parts', .14, 'Adds each side of the point as if they were separate numbers', 'Ask for 0.5 + 0.5. Their rule says 0.10. Two halves should make a whole.'],
        ['right', .08, 'Lines up the last digits instead of the points', 'Ask for 2.5 + 0.25 as money. Their rule says 0.50, less than they started with.']]],
      ['times', [[true, .16, 'Keeps the same number of decimal places when multiplying', 'Ask for half of a half as 0.5 × 0.5. Their rule says 2.5.']]],
      ['ten', [[true, .10, 'Multiplies by ten by putting a zero on the end', 'Ask for ten lots of 1.5 litres. Their rule says 1.50, the same as one lot.']]]]
  },
  signs: {
    name: 'Signs and order', pool: signPool, run: signs,
    choices: [
      ['ltr', [[true, .16, 'Works from left to right and ignores that × comes first', 'One £2 coin and three £5 notes: 2 + 3 × 5. Their rule says £25.']]],
      ['addFirst', [[true, .10, 'Does every + before any −', 'You have 10, spend 4, then find 3: 10 − 4 + 3. Their rule says 3.']]],
      ['negNeg', [[true, .14, 'Uses “two minuses make a plus” when nothing is being multiplied', 'It is −3° and gets 5° colder. Their rule for −3 − 5 says 8°.']]],
      ['minusNeg', [[true, .12, 'Ignores the second minus when subtracting a negative', 'Go down the pattern 4 − 2, 4 − 1, 4 − 0, 4 − (−1). The answers go 2, 3, 4, and then?']]],
      ['negPlus', [[true, .10, 'Adds the sizes and keeps the minus sign', 'You owe 7 and pay back 2: −7 + 2. Their rule says you now owe 9.']]],
      ['bracket', [[true, .12, 'Multiplies only the first number in the brackets', 'Three bags, each with 2 apples and 4 pears: 3 × (2 + 4). Their rule counts pears from one bag.']]],
      ['power', [[true, .12, 'Reads a power as “times”', 'Draw a square 5 dots wide and count the dots. Their rule for 5² says 10.']]],
      ['square', [[true, .14, 'Squares each number separately in (a + b)²', 'Ask for (1 + 1)². Their rule says 2. Now work out 2².']]]]
  }
};

// Each choice can also hold a habit that isn't in the list. The engine can then say "something odd happens
// with this kind of question" instead of forcing it into a rule it knows. ODD: how likely that is to start with.
const ODD = .04;
const AREAS = {
  subtraction: { borrow: ['borrowing', q => borrows(q.n)], minusZero: ['taking away zero', q => zeros(q.n)] },
  fractions: { add: ['adding fractions', q => q.kind === 'add'], times: ['multiplying two fractions', q => q.kind === 'times'], whole: ['multiplying a fraction by a whole number', q => q.kind === 'whole'] },
  decimals: { compare: ['comparing decimals', q => q.kind === 'compare'], add: ['adding decimals', q => q.kind === 'add'], times: ['multiplying decimals', q => q.kind === 'times'], ten: ['multiplying by ten', q => q.kind === 'ten'] },
  signs: Object.fromEntries([['ltr', 'mixed', 'a mix of + and ×'], ['addFirst', 'minusplus', 'a − followed by a +'], ['negNeg', 'negneg', 'subtracting from a negative'], ['minusNeg', 'minusneg', 'subtracting a negative'],
    ['negPlus', 'negplus', 'adding to a negative'], ['bracket', 'bracket', 'brackets'], ['power', 'power', 'powers'], ['square', 'square', 'squared brackets']].map(([key, kind, say]) => [key, [say, q => q.kind === kind]]))
};
function columns([a, b]) { const x = [...String(a)].reverse(), y = [...String(b)].reverse(); return y.map((u, i) => [+x[i], +u]); }
function borrows(n) { return columns(n).some(([t, u]) => t < u); }
function zeros(n) { return columns(n).some(([t, u]) => u === 0 && t > 0); }

// Every combination of one option per choice is a full procedure a student could be following.
for (const [name, t] of Object.entries(TOPICS)) {
  let all = [{ rules: {}, bugs: [], prior: 1 }];
  for (const [key, options] of t.choices) {
    const none = 1 - options.reduce((s, o) => s + o[1], 0);
    all = all.flatMap(h => [{ ...h, prior: h.prior * none },
      ...options.map(([value, odds, say, clash]) => ({ rules: { ...h.rules, [key]: value }, bugs: [...h.bugs, { id: `${key}.${value}`, say, clash }], prior: h.prior * odds })),
      ...(AREAS[name][key] && !h.odd ? [{ ...h, odd: AREAS[name][key][1], prior: h.prior * ODD, bugs: [...h.bugs, { id: `${key}.odd`, odd: true, say: `Does something I don’t recognise with ${AREAS[name][key][0]}`, clash: `Sit with them and ask them to talk through one question on ${AREAS[name][key][0]}. This isn’t a rule I know, so listen before teaching.` }] }] : [])]);
  }
  // null means "no idea what they'd write here", which is the honest prediction for an unknown habit.
  for (const h of all) h.answers = t.pool.map(q => (h.odd?.(q) ? null : t.run(q, h.rules)));
  // Two procedures that agree on every question can't be told apart, so keep the simpler one.
  const kept = new Map();
  for (const h of all.sort((a, b) => a.bugs.length - b.bugs.length)) {
    const sig = h.answers.join('|');
    if (kept.has(sig)) kept.get(sig).prior += h.prior; else kept.set(sig, h);
  }
  t.procedures = [...kept.values()];
  t.right = t.procedures[0].answers;
}

// ---------- the reasoning ----------

export const DEFAULTS = { slip: .07, noRule: .06, spread: 20, luck: .25, wrongLesson: 10, question: .5 };

const like = (match, choices, o) => choices ? (match ? 1 - o.slip : o.slip) : (match ? 1 - o.slip : o.slip / o.spread);
const likeNone = (right, choices, o) => choices ? .5 : (right ? o.luck : (1 - o.luck) / o.spread);

// Bayes' rule over every procedure, plus one extra option: "no rule I know".
export function infer(topic, seen, options = {}) {
  const o = { ...DEFAULTS, ...options }, t = TOPICS[topic];
  const flat = o.flat ? 1 / t.procedures.length : 0;
  const p = t.procedures.map(h => (1 - o.noRule) * (flat || h.prior));
  if (o.without) t.procedures.forEach((h, k) => { if (h.bugs.some(b => b.id === o.without)) p[k] = 0; });
  p.push(o.noRule);
  for (const { i, answer } of seen) {
    const c = t.pool[i].choices, right = answer === t.right[i];
    for (let k = 0; k < t.procedures.length; k++) {
      if (o.ticksOnly) { // sees only whether the answer was right, as a normal mark would
        const a = t.procedures[k].answers[i], luck = c ? .5 : o.luck;
        p[k] *= a === null ? (right ? luck : 1 - luck) : (a === t.right[i]) === right ? 1 - o.slip : o.slip;
      } else { const a = t.procedures[k].answers[i]; p[k] *= a === null ? likeNone(right, c, o) : like(a === answer, c, o); }
    }
    p[p.length - 1] *= o.ticksOnly ? (c ? .5 : right ? o.luck : 1 - o.luck) : likeNone(right, c, o);
  }
  const sum = p.reduce((a, b) => a + b, 0);
  return p.map(x => x / sum);
}

// What will they write next? A probability for each possible answer to question i.
export function predict(topic, p, i, options = {}) {
  const o = { ...DEFAULTS, ...options }, t = TOPICS[topic], c = t.pool[i].choices, out = new Map();
  let none = p[p.length - 1];
  for (let k = 0; k < t.procedures.length; k++) {
    const a = t.procedures[k].answers[i];
    if (a === null) none += p[k]; else out.set(a, (out.get(a) || 0) + p[k]);
  }
  for (const [a, m] of out) out.set(a, m * (1 - o.slip) + none * likeNone(a === t.right[i], c, o));
  return [...out].map(([answer, chance]) => ({ answer, chance })).sort((a, b) => b.chance - a.chance);
}

// How many bits question i is expected to tell us about which procedure this is.
export function information(topic, p, i, options = {}) {
  const o = { ...DEFAULTS, ...options }, t = TOPICS[topic], c = t.pool[i].choices, m = new Map();
  const H = x => (x > 0 ? -x * Math.log2(x) : 0);
  let none = p[p.length - 1];
  for (let k = 0; k < t.procedures.length; k++) if (t.procedures[k].answers[i] === null) none += p[k];
  const rules = 1 - none, luck = c ? .5 : o.luck;
  if (o.ticksOnly) {
    let right = 0;
    for (let k = 0; k < t.procedures.length; k++) if (t.procedures[k].answers[i] === t.right[i]) right += p[k];
    const tick = right * (1 - o.slip) + (rules - right) * o.slip + none * luck;
    return H(tick) + H(1 - tick) - rules * (H(o.slip) + H(1 - o.slip)) - none * (H(luck) + H(1 - luck));
  }
  for (let k = 0; k < t.procedures.length; k++) { const a = t.procedures[k].answers[i]; if (a !== null) m.set(a, (m.get(a) || 0) + p[k]); }
  if (!m.has(t.right[i])) m.set(t.right[i], 0);
  let mix = 0, used = 0;
  const size = m.size; // the possible answers are the right one plus `spread` wrong ones
  if (c) for (const a of c) { const x = m.get(a) || 0; mix += H(x * (1 - o.slip) + (rules - x) * o.slip + none * .5); }
  else {
    for (const [a, x] of m) { const y = x * (1 - o.slip) + (rules - x) * o.slip / o.spread + none * likeNone(a === t.right[i], c, o); mix += H(y); used += y; }
    const rest = Math.max(0, 1 - used), n = Math.max(1, o.spread + 1 - size);
    mix += n * H(rest / n);
  }
  const each = c ? H(1 - o.slip) + H(o.slip) : H(1 - o.slip) + o.spread * H(o.slip / o.spread);
  const noneH = c ? 1 : H(luck) + o.spread * H((1 - luck) / o.spread);
  return mix - rules * each - none * noneH;
}

export function nextQuestion(topic, seen, p, options = {}) {
  const used = new Set(seen.map(s => s.i));
  let best = -1, top = -Infinity;
  TOPICS[topic].pool.forEach((q, i) => {
    if (used.has(i)) return;
    const v = information(topic, p, i, options);
    if (v > top + 1e-12) { top = v; best = i; }
  });
  return best;
}

export const best = p => p.reduce((b, x, k) => (x > p[b] ? k : b), 0);

// Stop asking when even a perfect answer couldn't pay for the time the next question takes.
// Minutes at stake = (minutes lost to a wrong lesson) x (chance the best explanation is wrong).
export function shouldStop(p, options = {}) {
  const o = { ...DEFAULTS, ...options };
  return o.wrongLesson * (1 - Math.max(...p)) <= o.question;
}

// Chance that each single wrong habit is present, added up over every procedure that includes it.
export function habits(topic, p) {
  const m = new Map();
  TOPICS[topic].procedures.forEach((h, k) => h.bugs.forEach(b => m.set(b.id, { ...b, chance: (m.get(b.id)?.chance || 0) + p[k] })));
  return [...m.values()].sort((a, b) => b.chance - a.chance);
}

// The fixed worksheet for a whole class: pick questions one by one that best split the procedures still undecided.
export function worksheet(topic, count = 10) {
  const t = TOPICS[topic], sheet = [];
  let groups = [t.procedures.map((h, k) => k)];
  const w = t.procedures.map(h => Math.sqrt(h.prior));
  while (sheet.length < count) {
    let top = -1, at = -1, split = null;
    t.pool.forEach((q, i) => {
      if (sheet.includes(i)) return;
      let score = 0; const next = [];
      for (const g of groups) {
        const m = new Map();
        for (const k of g) { const a = t.procedures[k].answers[i]; if (!m.has(a)) m.set(a, []); m.get(a).push(k); }
        const total = g.reduce((s, k) => s + w[k], 0);
        for (const part of m.values()) { const x = part.reduce((s, k) => s + w[k], 0); score -= x * Math.log2(x / total); next.push(part); }
      }
      if (score > top + 1e-9) { top = score; at = i; split = next; }
    });
    if (top <= 1e-9) { // everything is separated, so repeat the most useful kinds as a check against slips
      let far = -1; at = -1;
      t.pool.forEach((q, i) => {
        if (sheet.includes(i)) return;
        const v = new Set(t.procedures.map(h => h.answers[i])).size - 3 * sheet.filter(j => t.pool[j].kind === q.kind).length;
        if (v > far || at < 0) { far = v; at = i; }
      });
      split = groups;
    }
    groups = split; sheet.push(at);
  }
  return sheet;
}

// Turn what someone typed into the form the engine compares.
export function read(text, q) {
  const s = String(text).trim().replace(/[−–—]/g, '-').replace(/,/g, '').replace(/\s*\/\s*/, '/');
  if (q?.choices) return q.choices.find(c => Number(c) === Number(s)) ?? null;
  const mixed = s.match(/^(-?)(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed && +mixed[4]) return frac((mixed[1] ? -1 : 1) * (mixed[2] * mixed[4] + +mixed[3]), +mixed[4]);
  const f = s.match(/^(-?\d+)\/(\d+)$/);
  if (f) return +f[2] ? frac(+f[1], +f[2]) : null;
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? dec(Number(s)) : null;
}
