# The model

## The decision

A teacher has a student who keeps getting a topic wrong. After each answer there are two choices: **ask one more question**, or **stop and teach a particular lesson**. Asking costs half a minute. Teaching the wrong lesson wastes about ten.

The objective is to lose as few minutes as possible.

## What's in it

| Symbol | Meaning | Value |
|---|---|---|
| *h* | One complete procedure, right or wrong | 284 with known rules, plus 320 that include one unknown habit |
| *P(h)* | How likely that procedure is before any answers | Product of the odds of its habits, listed in `engine.js` |
| *ε* | Chance a student slips and strays from their own rule | 0.07 |
| *S* | Number of different wrong answers a slip could produce | 20 |
| *u* | Chance of "no rule I know" at the start | 0.06 |
| *g* | Chance of being right when following no known rule | 0.25 |
| *c* | Cost of one more question | 0.5 min |
| *L* | Cost of teaching the wrong lesson | 10 min |

The habit odds are my estimates, not measured rates. That's why they're tested below.

## The equations

**How well a procedure explains an answer.** If procedure *h* gives answer *h(q)* to question *q*:

    P(a | h) = 1 − ε      if a = h(q)
             = ε / S      otherwise

For "which is bigger" there are only two answers, so a slip has probability ε. When following no known rule, the right answer has probability *g* and each wrong one (1 − g) / S.

**After each answer**, Bayes' rule:

    P(h | answers) ∝ P(h) × Π P(aᵢ | h)

**The prediction in the envelope** is the answer with the highest total:

    P(next = a) = Σₕ P(h | answers) × P(a | h)

**Which question to ask.** The one with the highest expected information, in bits, where H is entropy:

    I(q) = H(next answer) − Σₕ P(h | answers) × H(answer | h)

The first part is how unsure we are about the answer. The second is the noise that would be left even if we knew the procedure. The difference is what the answer can teach us, and it can't be negative.

**When to stop.** If we teach for the likeliest procedure, with probability *p*, the expected loss is L(1 − p). Even a question that revealed everything could save no more than that. So once

    L(1 − p) ≤ c

no further question can pay for itself. With these costs, that means stopping at p ≥ 0.95. The rule is cautious: it may ask one more than needed, but it never stops while a perfect question would still be worth its time.

## A worked example you can rerun

The student takes the smaller digit from the bigger one in every column. Run `node example.mjs`.

| Question | They write | Expected information | Chance of the true rule | Minutes at stake | Decision |
|---|---|---|---|---|---|
| 7005 − 620 | 7625 | 1.85 bits | 64.6% | 3.54 | Ask again |
| 1004 − 218 | 1214 | 1.26 bits | 99.5% | 0.05 | Teach now |

One answer isn't enough. 7625 also fits a student who has a separate habit with zeros. The second question separates them.

## Does it hold up?

`node evaluate.mjs 400` uses fixed seeds and writes `results.json`. There are 1,600 students in each row unless stated. The score is the share of unseen questions the student would get wrong where the exact wrong answer is predicted.

**Against baselines, after 4 questions**

| Method | Mistakes predicted |
|---|---|
| Always predict the right answer | 0% |
| Same engine, told only right or wrong, choosing its own best questions | 64.8% |
| Reads the answers, questions picked at random | 62.6% |
| Reads the answers, picks its own questions | **86.4%** |

**If students slip more than assumed** (8 questions)

| They slip | Mistakes predicted | Confidently wrong |
|---|---|---|
| 0% | 100% | 0% |
| 7% | 99.3% | 0% |
| 15% | 96.6% | 0.3% |
| 25% | 90.7% | 0.3% |

**If my assumptions are off** (8 questions)

| Change | Mistakes predicted | Names every habit exactly |
|---|---|---|
| As built | 99.3% | 98.1% |
| Assume 2% slips instead of 7% | 98.4% | 94.5% |
| Assume 15% slips | 99.4% | 98.6% |
| Ignore my odds, treat every procedure as equally likely | 98.8% | 91.1% |

The predictions hardly depend on my odds. Naming every habit does, a little.

**If the costs change**

| A wrong lesson costs | Stop at | Typical number of questions |
|---|---|---|
| 5 min | 90% | 5 |
| 10 min | 95% | 6 |
| 20 min | 97.5% | 7 |

Doubling the cost of a wrong lesson adds about one question, so a teacher doesn't need to get these costs exactly right.

## Recommendation

- **One student:** ask until 95% sure, usually 5 to 7 questions, then teach that one lesson.
- **A class:** use the fixed sheet of ten. It predicts 98% of mistakes without needing a different sheet for each student.
- **Change your mind if** a new lesson costs almost nothing, such as a two-minute chat. Then L is small, and it's better to teach sooner and see.

## When it would mislead you

- **A habit it doesn't know.** I deleted each of the 28 habits in turn and tested students who had it (1,400 in all). It was confidently wrong 11% of the time, and said "I don't recognise this" 62% of the time. My first version was confidently wrong 50% of the time. Giving it an "odd with this kind of question" option fixed most of that.
- **Students who change rules halfway.** The model assumes one steady procedure.
- **Real classrooms.** Every number here comes from simulated students built from the same list of rules. That tests the reasoning. It doesn't test whether the list matches real students.

The next test is one teacher, one class and ten questions. Seal a prediction for each student, ask two more questions, then count.
