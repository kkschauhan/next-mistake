// The worked example in MODEL.md: a student who always takes the smaller digit from the bigger one.
import { TOPICS, infer, information, nextQuestion, best, shouldStop } from './engine.js';
const t = TOPICS.subtraction, student = t.procedures.find(h => h.bugs.length === 1 && h.bugs[0].id === 'borrow.flip');
const seen = []; let p = infer('subtraction', seen);
for (let n = 1; n <= 2; n++) {
  const i = nextQuestion('subtraction', seen, p), bits = information('subtraction', p, i);
  seen.push({ i, answer: student.answers[i] }); p = infer('subtraction', seen);
  const top = Math.max(...p);
  console.log(`${n}. ${t.pool[i].text} = ${student.answers[i]}  expected ${bits.toFixed(2)} bits  ->  ${(100 * top).toFixed(1)}% "${t.procedures[best(p)].bugs[0].say}"  at stake ${(10 * (1 - top)).toFixed(2)} min  ${shouldStop(p) ? 'teach now' : 'ask again'}`);
}
