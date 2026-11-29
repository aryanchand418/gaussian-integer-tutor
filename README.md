# Gaussian Integer Tutor

A free, static Gaussian-integer tutor with exact calculations, complete worked steps, Bézout coefficient updates, definitions, proofs, and practice.

## Version 1.5.0 — clearer navigation and a complete learning route

- **GCD & Bézout:** division with rounding, or the literal unit-subtraction method from Lecture 15, pages 5–6.
- **Factorization:** factor the norm, construct Gaussian-prime candidates, divide exactly, retain the unit, and verify the product.
- **Calculation continuity:** follow a proof and use **Return to your calculation** to recover your input, method, answer, and reading step in the same browser tab. Restored answers are recomputed and checked.
- **Visible worked examples:** choose one under **Start with an example** and press **Run this example**.
- **Readable long steps:** a compact reading bar and within-step links let you move directly to the part you need. The complete arithmetic stays visible.
- **Conventions beside Calculate:** input limits remain visible near the fields; the full conventions are immediately below the input form.
- **Six practice skills:** norms, division, Bézout certificates, Gaussian primality, prime candidate tests, and prime factorization. The 15 new factorization-related questions are labeled self-made.
- **Organized reference:** shared foundations, two GCD methods, shared normalization, factorization, conventions, and sources.
- **Light and Dark modes:** your theme choice is remembered across both pages. Local LaTeX typesetting is included.
- Plain-text/JSON calculation exports and printing remain available.

## Publish or update

Keep all site files together at the repository root, including `calculation-session.js` and `factor-practice.js`. Upload the extracted files, not the ZIP or its enclosing folder. An existing GitHub Pages setup using `main` and `/(root)` can stay as it is. The ZIP's `START_HERE.txt` explains the update click by click.

No dependency installation or build step is required. Open the site through HTTP or HTTPS; double-clicking `index.html` is not a supported preview method because the site uses JavaScript modules and a worker.

## Checks and limits

Run `npm test` with a recent Node.js installation for the automated checks. A normal visitor does not need Node.js.

GCD input coordinates accept up to 100 digits. Factorization coordinates have absolute value at most 1,000,000. The lecture method shows at most 200 literal subtractions; if that teaching limit is reached it reports no final answer and offers division. The full mathematical conventions are explained beside Calculate and on Definitions & Proofs.

Calculation continuity uses the browser's per-tab session storage, not an account or permanent calculation history. If storage is blocked, the calculator still works, but automatic return may be unavailable. Inputs edited after a calculation are kept separately from the values used for the displayed answer.

Created by Aryan Chand. Course sources are identified on Definitions & Proofs; self-made practice questions are labeled individually. See `README.txt` for the file map and editing notes.
