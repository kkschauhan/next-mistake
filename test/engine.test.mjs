import test from 'node:test';
import assert from 'node:assert/strict';
import { TOPICS, infer, predict, nextQuestion, best, shouldStop, worksheet, read, information } from '../engine.js';

const only = (topic, id) => TOPICS[topic].procedures.find(h => h.bugs.length === 1 && h.bugs[0].id === id);
const says = (topic, id, q) => TOPICS[topic].run(q, only(topic, id).rules);

test('the right procedure is right on every question', () => {
  for (const q of TOPICS.subtraction.pool) assert.equal(TOPICS.subtraction.run(q, {}), String(q.n[0] - q.n[1]));
  for (const q of TOPICS.fractions.pool) {
    const [a, b, c, d] = q.n, v = q.kind === 'add' ? a / b + c / d : (a * c) / (b * d), [n, m = 1] = TOPICS.fractions.run(q, {}).split('/').map(Number);
    assert.ok(Math.abs(n / m - v) < 1e-9, q.text);
  }
  const js = { mixed: ([a, b, c]) => a + b * c, minusplus: ([a, b, c]) => a - b + c, negneg: ([a, b]) => -a - b, minusneg: ([a, b]) => a + b, negplus: ([a, b]) => b - a, bracket: ([a, b, c]) => a * (b + c), power: ([a, b]) => a ** b, square: ([a, b]) => (a + b) ** 2 };
  for (const q of TOPICS.signs.pool) assert.equal(Number(TOPICS.signs.run(q, {})), js[q.kind](q.n), q.text);
  for (const q of TOPICS.decimals.pool) {
    const [x, y] = q.n.map(Number), v = { compare: Math.max(x, y), add: x + y, times: x * y, ten: x * 10 }[q.kind];
    assert.ok(Math.abs(Number(TOPICS.decimals.run(q, {})) - v) < 1e-9, q.text);
  }
});
test('known wrong rules, worked by hand', () => {
  const s = (a, b) => ({ kind: 'column', n: [a, b] });
  assert.equal(says('subtraction', 'borrow.flip', s(41, 38)), '17');
  assert.equal(says('subtraction', 'borrow.zero', s(52, 49)), '10');
  assert.equal(says('subtraction', 'borrow.free', s(32, 5)), '37');
  assert.equal(says('subtraction', 'borrow.nine', s(205, 7)), '298');
  assert.equal(says('subtraction', 'borrow.skip', s(203, 8)), '105');
  assert.equal(says('subtraction', 'zeroTop.copy', s(50, 26)), '36');
  assert.equal(says('subtraction', 'zeroTop.zero', s(50, 26)), '30');
  assert.equal(says('fractions', 'add.straight', { kind: 'add', n: [1, 2, 1, 2] }), '1/2');
  assert.equal(says('fractions', 'times.cross', { kind: 'times', n: [1, 2, 1, 2] }), '1');
  assert.equal(says('decimals', 'add.parts', { kind: 'add', n: ['0.5', '0.5'] }), '0.1');
  assert.equal(says('decimals', 'add.right', { kind: 'add', n: ['2.5', '0.25'] }), '0.5');
  assert.equal(says('decimals', 'times.true', { kind: 'times', n: ['0.5', '0.5'] }), '2.5');
  assert.equal(says('signs', 'ltr.true', { kind: 'mixed', n: [2, 3, 5] }), '25');
});
test('every single habit is found by a perfectly steady student', () => {
  for (const [topic, t] of Object.entries(TOPICS)) for (const h of t.procedures.filter(x => x.bugs.length === 1 && !x.odd)) {
    const seen = []; let p = infer(topic, seen);
    while (!shouldStop(p) && seen.length < 20) { const i = nextQuestion(topic, seen, p); seen.push({ i, answer: h.answers[i] }); p = infer(topic, seen); }
    assert.equal(t.procedures[best(p)], h, `${topic} ${h.bugs[0].id}`);
  }
});
test('probabilities add up, and no question is expected to lose information', () => {
  for (const [topic, t] of Object.entries(TOPICS)) {
    const p = infer(topic, [{ i: 0, answer: t.right[0] }]);
    assert.ok(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-9);
    t.pool.forEach((q, i) => { assert.ok(information(topic, p, i) > -1e-9, q.text); assert.ok(predict(topic, p, i).reduce((s, x) => s + x.chance, 0) < 1 + 1e-9); });
  }
});
test('information matches a direct count, and is never negative as answers build up', () => {
  const o = { slip: .07, spread: 20, luck: .25 }, H = x => (x > 0 ? -x * Math.log2(x) : 0);
  for (const [topic, t] of Object.entries(TOPICS)) for (const h of [t.procedures[1], t.procedures.at(-1)]) {
    const seen = []; let p = infer(topic, seen);
    for (let n = 0; n < 6; n++) {
      t.pool.forEach((q, i) => {
        if (q.choices) return;
        const known = [...new Set([t.right[i], ...t.procedures.map(x => x.answers[i]).filter(a => a !== null)])], cells = [...known, ...Array(21 - known.length).fill('other')];
        const row = a => cells.map(c => (a === null ? (c === t.right[i] ? o.luck : (1 - o.luck) / o.spread) : c === a ? 1 - o.slip : o.slip / o.spread));
        const rows = [...t.procedures.map(x => row(x.answers[i])), row(null)];
        const mix = cells.map((_, c) => rows.reduce((s, r, k) => s + p[k] * r[c], 0)).reduce((s, x) => s + H(x), 0);
        const own = rows.reduce((s, r, k) => s + p[k] * r.reduce((a, x) => a + H(x), 0), 0), v = information(topic, p, i);
        assert.ok(Math.abs(v - (mix - own)) < 1e-9 && v > -1e-9, `${q.text} ${v}`);
      });
      const i = nextQuestion(topic, seen, p); seen.push({ i, answer: h.answers[i] ?? '777' }); p = infer(topic, seen);
    }
  }
});
test('nonsense answers are not blamed on a rule', () => {
  for (const topic of Object.keys(TOPICS)) {
    const p = infer(topic, worksheet(topic, 8).filter(i => !TOPICS[topic].pool[i].choices).map(i => ({ i, answer: '777' }))), h = TOPICS[topic].procedures[best(p)];
    assert.ok(!h || h.odd, topic);
  }
});
test('reads what people type', () => {
  assert.equal(read(' 2/4 '), '1/2'); assert.equal(read('−8'), '-8'); assert.equal(read('1 1/2'), '3/2'); assert.equal(read('.50'), '0.5'); assert.equal(read('1/0'), null); assert.equal(read('dog'), null);
  assert.equal(read('0.50', { choices: ['0.5', '0.35'] }), '0.5');
});
