# Integration-by-parts line grammar (P1.1)

What `checkIbpLine(ctx, latex)` accepts. The handwriting recognizer (M1.2) and the typed math field (M2.1) must produce these forms. Anything else returns `unsupported` with `unsupported_form`, and the app says "I can't check this form yet". The checker never guesses.

## One line, one step

Each pad line is one of these kinds (`classifyLine`):

| Kind | Looks like | Checked against |
| --- | --- | --- |
| Assignment | `u = x`, `dv = e^{2x}\,dx`, `du = dx`, `v = \tfrac12 e^{2x}` | u · (dv part) = integrand; du = u′ dx; v′ = dv part |
| Continuation | `= \tfrac12 x e^{2x} - \int \tfrac12 e^{2x}\,dx` | its derivative equals the integrand, treating the ∫ term as a function whose derivative is its integrand |
| Final | `= \tfrac12 x e^{2x} - \tfrac14 e^{2x} + C` | F′ = integrand, and `+ C` is present (indefinite) |
| Scratch | empty | not checked |

- **Several assignments on one line** are fine, separated by a comma, a semicolon, `\quad`, or just a space before the next name: `u = x,\ dv = e^{2x}\,dx`.
- **The leading `=` is optional** on continuation and final lines.
- **A restated integral on the left** is ignored: `\int x e^{2x}\,dx = \tfrac12 x e^{2x} - \ldots` is checked from the `=` on.
- **Earlier lines are context.** The pad keeps an `IbpContext` and calls `applyLine(ctx, latex)` after each line, so `du` is checked against the `u` written above it.
- **Second round.** After an `=` line with an integral left, a new `u = …, dv = …` may split either the original integrand or that remaining integral, so `∫ x² sin x dx` can be worked in two rounds.

## Where `dx` goes

- In `dv` and `du`, a trailing `dx` (also `d x`, `\,dx`, `\mathrm{d}x`) is removed before checking. `du = dx` means du = 1·dx.
- In a continuation line, the integrand runs from `\int` to the first `dx` after it. A constant may sit before the `\int`: `- \frac12 \int e^{2x}\,dx`.
- Only one `\int` per line.

## Notation

| Accepted | Notes |
| --- | --- |
| `e^{2x}`, `e^{-x}`, `\exp(2x)` | |
| `\ln x`, `\ln(x)`, `\log x` | sample points are positive when a log or root appears |
| `\sin`, `\cos`, `\tan`, `\sin^2 x` | `\sin 3x` means sin(3x) |
| `\frac{a}{b}`, `\tfrac12`, `\dfrac{1}{2}`, `x/2` | |
| Implicit multiplication: `2xe^{2x}`, `x\cos x` | `\cdot` and `\times` also work |
| `\left( \right)`, `\Big[ \Big]` brackets | sizing commands are dropped |
| `+ C` at the end | required on the final line of an indefinite integral |

## Not supported yet (returns `unsupported_form`)

- Evaluated brackets inside a step: `\Big[\ldots\Big]_0^1`, `\left.\ldots\right|_0^1`. For a definite integral, write the antiderivative steps, then the final number, which is checked against the integral's value.
- Two or more `\int` on one line.
- Symbols other than the variable, constants e, π and the final `C`.

## How a check works

All checks differentiate and compare numerically (`numeric.ts`): 8 seeded random points in [−2, 3], or [0.2, 3] when a log or root appears, a relative tolerance of 10⁻⁶, and points where either side is undefined skipped. With fewer than 5 usable points the answer is `unsupported`. A definite integral's value is checked against Simpson's rule on the integrand; the checker never searches for an antiderivative.
