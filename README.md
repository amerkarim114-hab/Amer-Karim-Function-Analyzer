<!-- ak-author -->
<p align="center">
  <a href="https://eng-amer-karim.vercel.app"><img src="author.png" width="88" height="88" alt="Eng. Amer Karim"></a><br>
  <a href="https://eng-amer-karim.vercel.app"><b>Eng. Amer Karim</b> — Senior 2027 · One Day or Day One</a>
</p>

---

# Amer Karim — Function Analyzer

Type a function of x and read it five ways: a value table, the slope and the
tangent line at a point, the area under it, its roots in an interval, and its
limit at a point. Built for the Thanawiya calculus work, where the graph is the
answer and the numbers have to agree with it.

Live page: <https://amerkarim114-hab.github.io/Amer-Karim-Function-Analyzer/>

## What you can type

`x`, `pi`, `e`, numbers, `+ - * / ^`, brackets, and `sin cos tan asin acos atan
sqrt abs exp ln log floor ceil`. Implicit multiplication works the way it is
written: `2x`, `3(x+1)`, `x sin(x)`. A degree mode switches the trig functions
and their inverses to degrees.

## What each card does, and how honest it is

| Card | Method | What to watch |
| --- | --- | --- |
| Value table | evaluates your function at evenly spaced x | undefined values show as "undefined", not as 0 |
| Slope and tangent | central difference with Richardson extrapolation | good to about 7 digits; at a corner the number means nothing, so do not trust it there |
| Area | Simpson's rule with 2000 strips | exact for cubics and below; approximate for anything else |
| Roots | scans the interval for a sign change, then bisects | a root that only touches zero without crossing is missed, and the page says so |
| Limit | samples each side at shrinking distances and checks the values settle | a heuristic, not a proof; it says "does not exist" when the two sides disagree or never settle |

Nothing here pretends to be symbolic. It is numeric, it tells you which method
it used, and it says when it cannot answer.

## Why the numbers can be trusted

`lib.js` holds the maths and is loaded by both the page and the test suite. The
suite checks the parser against hand-computed values (including precedence,
right-grouping powers, and `-x^2`), the degree mode, every known derivative, the
exact integrals `x^2` on 0 to 3, `sin` on 0 to pi and `x^3` on 0 to 1, roots of
`x^2 - 4` and `sin(x)`, the one-sided limits of `1/x` at 0, and the refusals.

## Run it

```sh
git clone https://github.com/amerkarim114-hab/Amer-Karim-Function-Analyzer.git
cd Amer-Karim-Function-Analyzer
node --test        # 12 tests, Node 18 or newer
```

Open `index.html` in a browser for the page. No build step, no network calls.

## Files

- `lib.js` — the expression parser and every numeric method (UMD: `require("./lib.js")` in Node, `FuncLib` in the browser).
- `index.html` — the page: five cards and the plot.
- `test/function-analyzer.test.mjs` — maths tests and page-wiring checks.
- `.github/workflows/ci.yml` — runs the suite on Node 18, 20 and 22.

## Licence

MIT. See `LICENSE`.

Built by Amer Karim.
