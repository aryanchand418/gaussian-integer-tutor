GAUSSIAN INTEGER TUTOR
Ready-to-upload static website — version 1.5.0
Created by Aryan Chand

WHAT CHANGED

1. Follow a proof, then use Return to your calculation. In the same tab, the
   calculator restores the input fields, algorithm/method, last answer, selected
   teaching step, Show all choice, and open supporting panels. It recomputes and
   verifies the answer; it does not trust a saved result. Edited-but-not-submitted
   input fields remain separate from the inputs used for the last answer.

2. Start with an example is always visible near the top of Calculate. Choose an
   example and press Run this example. It fills the fields and calculates in one
   action. An example with zero factorization intentionally shows an explanation
   instead of a prime factorization.

3. Long steps have Within this step links and a compact reading bar. The full
   calculations and reasoning remain visible. Show all stays open while you use
   within-step links or the reading bar.

4. Conventions & limits sits immediately below the input form. Short input limits
   remain visible beside the fields. The panel separates Input limits from
   Mathematical conventions. Practice coverage is explained in Practice.

5. Gaussian-prime definitions and classification come before the factorization
   recipe in Learn & Understand. About is short again. The existing site title
   is the page's main heading; no large introductory banner has been added.

6. Definitions & Proofs now follows this route:
   A — shared foundations;
   B — division method, unit-subtraction method, then shared normalization;
   C — prime property, integer factors, classification, candidate construction,
       factorization and uniqueness;
   D — conventions and exact arithmetic;
   Sources — course materials, mathematical references and optional source code.
   Existing section links still work. The former Section 6A is now B4.

7. Practice has six skills, each with five questions: Norm, Division, Bézout
   certificate, Gaussian primality, Prime candidate tests, and Prime factorization.
   The three new skills contain self-made questions, each with two hints and a
   complete solution. Factor answers accept a different order or associated
   primes when the leading unit makes the product correct.

DARK / LIGHT MODE AND EXACT ARITHMETIC

The Light and Dark buttons remain at the top of both pages. Before a manual
choice, the tutor follows the device preference. Printing uses the light palette.
Definitions are yellow, theorems blue, proof/check panels sage, and strategy
panels lavender in light mode; dark mode uses subdued matching colors.

All arithmetic used to decide answers uses integers and exact fractions. A
lattice picture is an illustration; its approximate drawing does not determine
an answer. Mathematical expressions are rendered locally with KaTeX.

Under GCD & Bézout choose Division & rounding or Lecture method: unit subtraction.
The lecture mode compares the row norms, tries units 1,i,-1,-i, chooses a minimum
candidate norm, and subtracts one unit multiple. Equal row norms select A; equal
candidate norms follow the stated unit order. Every coefficient update is shown.
It stops without an answer if another subtraction would exceed the 200-step
teaching limit. You may then explicitly calculate the same inputs by division.

BROWSER SESSION CONTINUITY

Restoration is for the same browser tab/session. It is not a permanent saved
history and is not shared between devices. It uses sessionStorage. If storage
is blocked or unavailable, calculation still works, but return-to-calculation
restoration may be unavailable. Invalid saved data is ignored. Results are
always recomputed and verified before they are displayed as restored.

The theme preference is stored separately, so light/dark mode can persist across
visits. Practice answers and question progress are not saved as a history.

QUICK EXAMPLES

- Gaussian GCD: 35+5i and 12-12i. The displayed canonical GCD is 1+i, with
  s=-4+3i and t=10+3i. There are four divisions and nine teaching stages.
- Lecture subtraction: 11+7i and 7-6i. There are six literal subtractions and
  eleven teaching stages. The canonical GCD is 1+2i; s=-1-i, t=-1+2i.
- Factor with a unit: -9+2i. The factorization is i(1+2i)(4+i), with fourteen
  teaching stages. They include norm factorization, candidate construction,
  exact candidate tests, the remaining unit, and product verification.

PUBLISH OR UPDATE

Use the accompanying START_HERE.txt for the existing website's upload steps.
Upload the CONTENTS of UPLOAD_THESE_FILES at the repository root. Include every
file, especially the new calculation-session.js and factor-practice.js. Keep the
existing main-branch/root GitHub Pages settings. No new repository, custom domain,
workflow, dependency installation, or build command is required for this update.

The site files are static and can be moved to another static host if needed.
Visitors do not need an account. Keep a backup; no host can be promised to remain
available or free forever.

FILE MAP FOR FUTURE EDITING

index.html                Main page, navigation, learning notes, About, conventions.
proofs.html               Definitions, theorems, rigorous proofs and sources.
styles.css / proofs.css   Layout and shared teaching panel styles.
theme.css / theme.js       Light/dark colors, choice controls and remembered theme.
app.js                    Calculator inputs, examples, rendering and navigation.
calculation-session.js    Validates and stores same-tab input/view snapshots.
gaussian.js               Exact Gaussian arithmetic, division, GCD and factorization.
worker.js                 Runs calculations off the main page thread; cancellation.
walkthrough.js            Ordered GCD and factorization teaching stages.
walkthrough-ui.js         Renders those teaching stages and complete arithmetic.
teaching.js               Supporting derivations and explanations.
teaching-ui.js            Supporting explanations and the quotient lattice picture.
subtraction.js            Exact literal unit-subtraction GCD and coefficient records.
subtraction-teaching.js   Subtraction teaching stages and transcripts.
subtraction-ui.js         Renders subtraction teaching stages.
practice.js               Practice selector, fields, feedback and existing skills.
factor-practice.js        New primality, candidate-test and factorization practice.
math.js / math-bootstrap.js  Consistent mathematical rendering helpers.
katex.mjs / katex.css     Included renderer and embedded fonts; keep both files.
KATEX_LICENSE.txt         License notice for the included KaTeX renderer.
site-ui.js                Reference-link navigation and print handling.
*.test.mjs / package.json  Automated checks for maintainers; not visitor setup.

The arithmetic source code is optional reading in the reference Sources section.
Removing its link does not affect calculation. Removing gaussian.js would break
calculation, because the application imports it.

EDITING NOTES

Change visible prose in index.html or proofs.html while preserving HTML tags,
IDs and file paths. Change examples in app.js near EDIT EXAMPLE LABELS / COORDINATES.
Use a plain-text editor, not a word processor. Keep filenames and capitalization:
index.html must not become index.html.txt. Keep source acknowledgments accurate.

OPTIONAL LOCAL PREVIEW AND TESTS

Publishing this update does not require a terminal. For a developer preview,
serve this folder using an HTTP server; for example, if Python 3 is installed:
  python3 -m http.server 8000 --bind 127.0.0.1
Then open http://127.0.0.1:8000/ and leave the server running while viewing it.
Double-clicking index.html directly is not a supported way to run modules/workers.

With a recent Node.js installation, run:
  npm test
No npm install is required. Tests cover exact arithmetic, bounds, teaching traces,
worker behavior, rendering, themes, practice checks and validated session state.

OFFICIAL HOSTING INSTRUCTIONS

https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository
https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site
