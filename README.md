# Next Mistake

**It knows the wrong answer you'll give next.** Try it: https://kkschauhan.github.io/next-mistake/

![A sealed prediction, opened: the student wrote 281 and so did the envelope](docs/trick.gif)

Two students get 7 out of 10 on fractions. One finds a common bottom and multiplies only the tops. The other cross-multiplies. The mark is the same, and the lesson they need isn't.

Wrong answers are rarely random. A student who writes 41 − 38 = 17 is usually following a rule, just not the right one. Next Mistake works out which rule it is, then proves it understood by writing down that student's next wrong answer before they give it.

## Try to fool it

1. Pick a topic and make up a wrong rule. If you can't think of one, ask for one.
2. Answer a few questions with your rule.
3. Once it's fairly sure, it seals your next answer in an envelope. A SHA-256 fingerprint goes on screen before you type, so you can check it didn't change its mind.

## Mark a class

Give everyone the same ten questions and paste what they wrote. You get the class sorted by reason, what each group would get wrong next, and one question to ask that makes their rule look silly to them.

## How it works

It holds 284 complete procedures across subtraction, fractions, decimals, and signs and order. Four of those are correct. The rest come from combining 28 single wrong habits. Each procedure can answer any question, so Bayes' rule can weigh them against what the student wrote. The next question is the one expected to tell it most.

There's no language model, server or account, and nothing you type leaves the page. [MODEL.md](MODEL.md) has the maths, a worked example, the stopping rule and the sensitivity tests.

## How well it works

On 1,600 simulated students per row:

| Questions asked | Reads the answers | Same engine, only told right or wrong |
|---|---|---|
| 2 | 66.8% | 43.5% |
| 4 | 86.4% | 64.8% |
| 8 | 99.3% | 79.9% |

The score is the share of unseen mistakes it predicts exactly.

**It has not been tested with real students.** These ones were built from rules it already knows, which is the easiest case. If a student's habit is missing from its list, it still confidently names the wrong one 11% of the time.

## Run it

```
python3 -m http.server     # then open localhost:8000
node --test                # tests
node example.mjs           # the worked example in MODEL.md
node evaluate.mjs 400      # rebuilds results.json, about two minutes
```

No dependencies. Needs Node 20 or later for the last three.

## Credit

The idea that a wrong answer is a right answer to a different procedure comes from John Seely Brown and Richard Burton's work on BUGGY, "Diagnostic Models for Procedural Bugs in Basic Mathematical Skills" (Cognitive Science, 1978).

MIT licence.
