# Gaussian Integer Tutor

A free, static Gaussian-integer tutor with exact GCD and factorization calculations, complete worked steps, Bézout coefficient updates, proofs, and practice.

## Included

- **GCD & Bézout:** choose division with rounding or the unit-subtraction method from Lecture 15, pages 5–6.
- **Factorization:** norm factorization, Gaussian-prime candidates, exact division, the remaining unit, and verification.
- **Light and Dark modes:** remembered across the calculator and reference pages.
- **Definitions & Proofs:** rigorous background and correctness arguments, including the subtraction algorithm's equal-norm case.
- Local LaTeX typesetting, step navigation, plain-text/JSON exports, and printing.

Open the hosted website through HTTP or HTTPS. No dependency installation or build step is required. Keep all files together at the repository root. See `README.txt` for setup and `npm test` for the automated checks.

The lecture mode displays up to 200 literal subtractions. If this teaching limit is reached, it reports no final answer and offers an explicit switch to division. All exact calculations use integer arithmetic.

Created by Aryan Chand. Course sources are identified on the Definitions & Proofs page.
