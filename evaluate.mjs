// Simulated students, fixed seeds. Run: node evaluate.mjs
import { writeFileSync } from 'node:fs';
import { TOPICS, rng, infer, predict, nextQuestion, best, shouldStop, worksheet } from './engine.js';

const N = Number(process.argv[2] || 400), names = Object.keys(TOPICS);
const known = Object.fromEntries(names.map(n => { const hs = TOPICS[n].procedures.filter(h => !h.odd), sum = hs.reduce((a, h) => a + h.prior, 0); return [n, hs.map(h => ({ h, w: h.prior / sum }))]; }));
const draw = (t, r) => { let x = r(); for (const { h, w } of known[names.find(n => TOPICS[n] === t)]) if ((x -= w) <= 0) return h; return t.procedures[0]; };
const sheets = Object.fromEntries(names.map(n => [n, worksheet(n, 10)]));
const wild = (t, i, r) => { const c = t.pool[i].choices; return c ? c[+(r() < .5)] : String(Number.parseInt(t.right[i]) + 1 + Math.floor(r() * 9)); };

// Every simulated student has at least one wrong habit. `slip` is how often they stray from their own rule.
function trial(topic, seed, { slip = .07, choose = 'best', ask = 8, sees = {}, student } = {}) {
  const t = TOPICS[topic], r = rng(seed), seen = [];
  let who = student ? student(t, r) : draw(t, r);
  while (!student && !who.bugs.length) who = draw(t, r);
  let p = infer(topic, seen, sees), stopped = 0;
  for (let n = 0; n < ask; n++) {
    let i;
    if (choose === 'sheet') i = sheets[topic][n];
    else if (choose === 'best') i = nextQuestion(topic, seen, p, sees);
    else do i = Math.floor(r() * t.pool.length); while (seen.some(s => s.i === i));
    seen.push({ i, answer: r() < slip ? wild(t, i, r) : who.answers[i] });
    p = infer(topic, seen, sees);
    if (!stopped && shouldStop(p, sees)) stopped = n + 1;
  }
  const k = best(p), used = new Set(seen.map(s => s.i));
  // Fair test: only unseen questions that this student would get wrong. Guessing "right answer" scores zero here.
  let hit = 0, all = 0;
  t.pool.forEach((q, i) => {
    if (used.has(i) || who.answers[i] === t.right[i]) return;
    all++; hit += predict(topic, p, i, sees)[0].answer === who.answers[i];
  });
  return { hit, all, exact: t.procedures[k] === who, none: k === t.procedures.length || !!t.procedures[k].odd, sure: Math.max(...p) >= .95, stopped, bugs: who.bugs.length };
}
function run(o, topics = names) {
  const rows = topics.flatMap(topic => Array.from({ length: N }, (_, s) => trial(topic, s * 7919 + 13, o)));
  const f = (a, b) => Math.round(1000 * a / b) / 10, sum = k => rows.reduce((a, x) => a + Number(x[k]), 0);
  return { students: rows.length, predictsMistake: f(rows.reduce((a, x) => a + (x.all ? x.hit / x.all : 0), 0), rows.filter(x => x.all).length), namesExactRule: f(sum('exact'), rows.length), saysNoRule: f(sum('none'), rows.length), confidentlyWrong: f(rows.filter(x => x.sure && !x.exact && !x.none).length, rows.length) };
}
const out = { perTopic: N, procedures: Object.fromEntries(names.map(n => [n, known[n].length])) };
out.byQuestions = [1, 2, 3, 4, 5, 6, 8, 10, 12].map(ask => ({ ask, answers: run({ ask }).predictsMistake, random: run({ ask, choose: 'random' }).predictsMistake, ticks: run({ ask, sees: { ticksOnly: true } }).predictsMistake }));
out.eight = run({ ask: 8 });
out.byTopic = Object.fromEntries(names.map(n => [n, run({ ask: 8 }, [n])]));
out.slips = [0, .07, .15, .25].map(slip => ({ slip, ...run({ slip, ask: 8 }) }));
out.assumedSlip = [.02, .07, .15].map(a => ({ assumed: a, ...run({ ask: 8, sees: { slip: a } }) }));
out.flatPrior = run({ ask: 8, sees: { flat: true } });
// Students whose rule is not in the library at all.
const strange = {
  subtraction: q => String(q.n[0] - q.n[1] + 10), fractions: q => q.kind === 'whole' ? `${q.n[0] + q.n[2]}/${q.n[3]}` : `${q.n[0] + q.n[2] + 1}/${q.n[1] + q.n[3] + 1}`,
  decimals: q => q.choices ? q.choices[0] : String(Number((Number(q.n[0]) + 1.1).toFixed(3))), signs: q => String(q.n.reduce((a, b) => a + b, 0) + 1)
};
out.unknownRule = run({ ask: 8, slip: 0, student: t => { const n = names.find(x => TOPICS[x] === t); return { bugs: [1], answers: t.pool.map(strange[n]) }; } });
out.guessers = run({ ask: 8, slip: 1, student: t => ({ bugs: [1], answers: t.pool.map(() => 'x') }) });
// Harder: a student with one real wrong habit, and that habit deleted from what the engine knows.
const gone = names.flatMap(topic => TOPICS[topic].choices.flatMap(([key, os]) => os.map(o => [topic, `${key}.${o[0]}`])));
const missing = gone.flatMap(([topic, id]) => Array.from({ length: Math.ceil(N / 8) }, (_, s) => trial(topic, s * 7919 + 13, {
  ask: 8, sees: { without: id }, student: t => t.procedures.find(h => h.bugs.length === 1 && h.bugs[0].id === id) })));
out.missingHabit = { habits: gone.length, students: missing.length, confidentlyWrong: Math.round(1000 * missing.filter(x => x.sure && !x.none).length / missing.length) / 10, saysNoRule: Math.round(1000 * missing.filter(x => x.none).length / missing.length) / 10 };
out.sheetOfTen = run({ ask: 10, choose: 'sheet' });
// The stopping rule: when does it stop, and what if a wrong lesson costs more or less?
out.stopping = [5, 10, 20].map(wrongLesson => {
  const rows = names.flatMap(topic => Array.from({ length: N }, (_, s) => trial(topic, s * 7919 + 13, { ask: 20, sees: { wrongLesson } })));
  const done = rows.filter(x => x.stopped).map(x => x.stopped).sort((a, b) => a - b);
  return { wrongLesson, confidence: 1 - .5 / wrongLesson, median: done[done.length >> 1], stoppedWithin20: Math.round(1000 * done.length / rows.length) / 10 };
});
writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
