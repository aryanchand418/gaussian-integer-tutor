GAUSSIAN INTEGER TUTOR
Ready-to-upload static website — version 1.4.0
Created by Aryan Chand

DARK / LIGHT MODE AND TWO GCD METHODS

The Light and Dark buttons at the top of both pages remember your choice in
your browser. Before you choose, the tutor follows your device preference.
Definitions remain yellow, theorems blue, proofs/checks sage, and strategy
lavender in light mode; dark mode uses subdued variants with readable text.
Printing uses the light palette.

Under GCD & Bézout, choose a GCD method:
- Division & rounding: the original quotient-based extended Euclidean algorithm.
- Lecture method: unit subtraction, from Lecture 15, pages 5–6.

The lecture method compares the two row norms, tries the four units 1,i,-1,-i,
selects the smallest candidate norm, and subtracts that single unit multiple.
It displays every candidate and both Bézout coefficient updates. Equal row
norms select A; equal candidate norms use the displayed unit order. No batched
subtractions, quotient rounding, or automatic switch of method is hidden.

To try it, expand Try a worked example, select Lecture 15 subtraction:
11 + 7i and 7 − 6i, click Load example, then Find GCD. There are six literal
subtractions and eleven teaching stages including setup and verification.
The canonical GCD is 1 + 2i, with s = -1 - i and t = -1 + 2i. The comparison
example uses the same inputs with three divisions.

Section 6A on Definitions & Proofs explains the norm-decreasing choice, common
divisors, coefficient invariants, termination, zero cases, and normalization.
It includes the exact lecture example and source pages.

Lecture mode displays up to 200 subtractions. If another subtraction is needed,
the calculation stops without a final result. Use the explicit button to
calculate the same inputs with division instead. This is a teaching limit,
not a failure of the termination theorem.

ORDERED WALKTHROUGHS AND REFERENCE ORGANIZATION

This version retains the simple Arial layout, with gentle labeled colors for
definitions, theorems, proofs/checks, and strategy explanations in both themes.

The main navigation has five destinations: Calculate, Learn & Understand,
Definitions & Proofs, Practice, and About. Learn & Understand has shared
foundations followed by separate GCD/Bézout and factorization paths. The detailed
Definitions & Proofs reference uses the same grouping and visible contents.

Both calculator walkthroughs now include the entire algorithm in chronological
order. Required arithmetic and reasoning appear directly in each step. The
optional lattice is a supporting picture; no necessary stage is hidden in it.
Use Next step, Previous step, the always-visible step selector, or Show all steps.

For long ordinary trial divisions, consecutive failed trials are grouped into
exact ranges. A long sum-of-squares search shows its first six and last six
comparisons and explicitly states how many repetitive middle comparisons are
omitted. Every candidate construction stage, every successful Gaussian division,
and every failed candidate test ending a multiplicity is still included.

When updating an existing site, upload the CONTENTS of UPLOAD_THESE_FILES
together, at the same level as the existing index.html. Include the new
subtraction.js, subtraction-teaching.js, subtraction-ui.js, theme.js and theme.css
files. The accompanying START_HERE.txt gives the exact upload steps.

WHAT YOU HAVE

This folder is a complete website. You do not need to write code to publish it.
It calculates Gaussian integer prime factorizations and extended GCDs, explains
its exact steps, verifies results, and includes practice exercises.

A Gaussian integer has the form a + bi, where a and b are whole numbers and
negative whole numbers, and i^2 = -1. Enter the two coordinates in separate boxes.

All calculation happens in the visitor's browser. There is no calculation server,
API key, paid API, login, package installation, or database. The hosting service
serves the static files. A modern browser with JavaScript and BigInt is required.

FASTEST FIRST TRY

After opening the published website, the four GCD coordinates are already filled
with 35, 5, 12, and -12. Click "Find GCD". You should see d = 1 + i and final
coefficients s = -4 + 3i, t = 10 + 3i. The walkthrough begins at step 1: original
inputs and goal. There are 9 stages for this example. Use Next step to see initial
coefficient records, all four divisions, stopping, normalization, and verification.

To try factorization, open "Try a worked example", choose
"Factor with a unit: -9 + 2i", click "Load example", then "Factor this number".
The answer is i(1 + 2i)(4 + i). Its 14-stage walkthrough includes factoring the norm
85 = 5 * 17, constructing the candidates, successful and failed exact tests,
the leading unit, collecting prime powers, and exact verification.

PUBLISH IT FOR FREE ON GITHUB PAGES

These steps use GitHub's currently free public-repository Pages hosting.
A GitHub account is needed by you, the publisher. Visitors do not need an account.
The files are ordinary static files and can also be moved to another static host.

1. Keep a complete backup of this folder on your computer. Extract the ZIP if you
   received this folder inside one. Upload the extracted files, not the ZIP.

2. Sign in to https://github.com/ and create a new repository. Choose the name
   gaussian-integer-tutor. Set its visibility to Public. You may initialize it
   with a README so that the main branch exists. Create the repository.

3. Open the repository's Code tab. Choose Add file > Upload files (on a new empty
   repository, use the "uploading an existing file" link if shown). Upload the
   CONTENTS of this site folder. index.html must be visible at the repository's
   top level, beside app.js, styles.css, worker.js, and gaussian.js. Do not put all
   the files inside an extra site/ or gaussian_website/ folder in the repository.
   Commit the uploaded files to main. A message such as "Add Gaussian tutor"
   is sufficient. Include practice.js; the application imports it.

4. If your existing Pages site already publishes successfully, keep that setup.
   For a new static site, an empty .nojekyll file at the same level as index.html
   can disable Jekyll processing. It is optional for these ordinary filenames.

5. Open the repository's Settings, then Pages in the left sidebar. Under
   Build and deployment, choose Source: Deploy from a branch. Choose the branch
   main and the folder /(root). Click Save. You do not need to write a workflow
   or enter a build command for this project.

6. Wait for deployment. GitHub says publication can take up to 10 minutes. Return
   to Settings > Pages and use the displayed Visit site link. You can inspect
   the repository's Actions tab if a deployment fails.

7. Your usual project address is:
   https://YOUR-USERNAME.github.io/gaussian-integer-tutor/
   Replace YOUR-USERNAME with your actual account name. Use the actual Visit site
   address shown by GitHub. This is different from the repository's github.com
   address. Keep HTTPS enabled; a custom domain is optional and unnecessary.

8. Open the live address in a fresh browser tab. Run the initial GCD and the
   factorization example above. Try Practice, a wrong input such as 1.5, Copy
   transcript, Download .txt, and Print. While a larger factorization is running,
   Cancel stops it; then run another calculation. The final hosted copy must be
   checked even if your local copy worked.

9. Share the live address. To update the site later, upload or edit files in the
   same repository and commit to main. Wait for deployment and refresh the page.
   Keep the account, repository name, publishing folder, and backup stable.
   No hosting service can be promised to remain free or available forever.

Official GitHub instructions (checked November 27, 2026):
https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site
https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https

CUSTOMIZE ONLY WHAT YOU WANT TO CHANGE

You can publish the site without editing any code.

- AUTHOR CREDIT: Open index.html in a plain-text code editor. Search for the
  comment EDIT AUTHOR CREDIT HERE. Change "Created by Aryan Chand" if needed.
  The same credit is at the top of this README.
- SITE NAME: In index.html, the browser title follows EDIT SITE TITLE HERE.
  Search for "Gaussian Integer Tutor" to update the visible header and footer
  too. Change the transcript heading in walkthrough.js if you rename the project.
- EXAMPLES: In app.js, search for EDIT EXAMPLE LABELS / COORDINATES HERE.
  Example coordinates must remain quoted strings, such as ['35','5'].
- COLORS: In styles.css, the first :root block defines the color variables.
- ACKNOWLEDGMENTS: The About section of index.html describes the source materials. 
   Keep the acknowledgments accurate when adapting it.

Use a plain-text editor, not Microsoft Word. Preserve filenames and extensions.
In particular, index.html must not accidentally become index.html.txt.

OPTIONAL LOCAL PREVIEW BEFORE UPLOADING

A local preview does not publish your website. It runs only on your computer.
Do not double-click index.html: JavaScript modules and workers need an HTTP or
HTTPS address. If Python 3 is installed:

1. Open a terminal in this site folder (the folder containing index.html).
2. On macOS/Linux, run:
   python3 -m http.server 8000 --bind 127.0.0.1
   On Windows, if the Python launcher is installed, run:
   py -m http.server 8000 --bind 127.0.0.1
   On systems where Python 3 is named python, use python instead of python3.
3. Open http://127.0.0.1:8000/ in your browser.
4. Leave the terminal running while previewing. Press Ctrl+C in that terminal
   when finished. Do not share the 127.0.0.1 address as your public website.

No Python is needed by the final hosted website. Python is only an optional local
preview server; Node.js is only needed if you want to run the automated tests.

RUN THE TESTS (OPTIONAL FOR PUBLISHING, RECOMMENDED AFTER CODE CHANGES)

With a supported Node.js installed, open a terminal in this folder and run:

npm test

There are no packages to install. package.json sets type=module
for the .js files. The website itself does not read package.json.

The arithmetic tests cover 8,112 division pairs,
6,561 GCD pairs, 624 nonzero factorization inputs, and edge cases. The walkthrough
tests additionally check chronological stages, all candidate tests, exact
coefficient updates, negative/tied rounding, zero/unit cases, 100-digit inputs,
compressed trial traces, and bounded storage for long sum-of-squares searches.
New tests additionally cover the literal lecture trace, 2,401 subtraction-input
pairs, tie/zero/unit cases, corrupted-trace rejection, the teaching limit, worker
dispatch, complete text exports, and theme preferences. The other tests cover
teaching helpers, practice, and LaTeX rendering. Run the browser interface after
publication as well as the automated checks.

WHAT IS IMPLEMENTED

- Exact BigInt arithmetic; no floating-point arithmetic in mathematical results.
- Extended Euclidean algorithm, canonical GCD, Bezout coefficients, every division
  identity, remainder norm decrease, and common-divisibility certificate.
- Literal unit-subtraction GCD with all four choices, exact Bézout coefficient
  updates, a chronological transcript, and complete correctness proofs.
- Dark/Light controls across both pages, persistent preference, keyboard access,
  a text/checkmark selected state, and light-mode printing.
- Prime factorization with the leading unit, rational norm factorization, split/
  inert/ramified cases, successful exact divisions, and exact reconstruction.
- Complete ordered stages with Previous step, Next step, Go to any step, and
  Show all steps. The optional GCD lattice uses approximate positions and exact
  coordinate labels. Essential calculations are visible directly in each stage.
- Course examples, unit and zero behavior, and a larger bounded example.
- Dedicated background worker, responsive cancellation, fresh worker after cancel,
  and request IDs that keep stale answers from overwriting current work.
- Norm, Euclidean-division, and GCD/Bezout practice: 5 fixed questions per skill,
  targeted feedback, two-stage hints, and worked solutions. Alternative valid
  quotients, associate GCDs, and different valid coefficients are accepted.
- Copy a complete plain-text transcript, download TXT or JSON, and print the full
  trace even if some steps were hidden on screen.
- Persistent labels, error focus, status announcements, keyboard controls,
  responsive layout, reduced-motion styling, and printable calculation views.

A general factorization-answer practice checker is not included. The factorization
calculator and its full explanation are included. There is no saved progress,
account system, automatic question generator, or service-worker/offline install.

LIMITS AND MATHEMATICAL CONVENTIONS

Input: signed decimal integers only, with at most 100 digits per coordinate.
GCD: both inputs may be zero; the display convention is gcd(0,0)=0.
Lecture subtraction: at most 200 updates; longer runs return no final answer.
Choose division explicitly for such inputs. The mathematical method terminates
for every finite Gaussian-integer pair; the cap only bounds the teaching trace.
Factorization: each coordinate has absolute value at most 1,000,000. This bound
keeps the transparent trial-division and sum-of-two-squares searches practical.
Zero has no Gaussian-prime factorization. A unit has an empty prime product.

Canonical associate: positive real part, nonnegative imaginary part. The positive
real axis is included, and the positive imaginary axis is excluded.
Worked rounding: exact half-integer ties go toward positive infinity; for example,
1/2 rounds to 1, -1/2 to 0, and -3/2 to -1. Practice accepts any quotient whose
remainder satisfies the exact division identity and the strict norm bound.

In division mode, step s,t values certify that step's REMAINDER. In subtraction
mode, each row has its own s,t coefficients certifying that row's current value.
Final normalized s,t values certify the normalized GCD. The plot converts only
bounded local offsets to Number; those approximations never enter the arithmetic.
Worker messages preserve BigInt by structured clone. JSON exports convert exact
integers to decimal strings and identify that encoding in the exported object.

TROUBLESHOOTING

- Loading message stays visible: do not use file://. Check that app.js, practice.js,
  worker.js, gaussian.js, subtraction.js, subtraction-teaching.js, subtraction-ui.js,
  walkthrough.js, walkthrough-ui.js, teaching.js,
  teaching-ui.js, math.js, and katex.mjs were uploaded beside index.html
  with exact case.
- The public address shows 404: check Settings > Pages, main and /(root), and make
  sure index.html is at the top level rather than inside a nested site folder.
- Page appears without its style: verify styles.css and theme.css.
- Theme controls are absent: verify theme.js was uploaded beside index.html.
- Worker cannot load: verify worker.js, gaussian.js, and subtraction.js. Do not remove type=module
  from the script tag or worker constructor. Use the public HTTPS site address.
- Errors mention a JavaScript MIME type: in browser developer tools, inspect the
  failed file request. A wrong filename often returns an HTML 404 page instead
  of JavaScript. Renaming only one file without updating its imports causes this.
- GitHub project paths: keep ./ relative paths. Replacing ./app.js with /app.js
  would look at the account domain root rather than the project subdirectory.
- Copy does not work: the site exposes a selected transcript below the buttons
  so you can copy it manually. Download .txt is another option.
- Changes do not appear: wait for the Pages deployment, refresh the site, then
  check the Actions tab for a deployment error. A hard refresh may clear an older
  cached copy. The current project has no service worker to manage.
- A larger factorization takes time: choose Cancel, then try a smaller input.
  Keep the existing factorization bound. A worker keeps the page usable; it does
  not turn trial division into an unlimited high-performance factorizer.

FILES

index.html             Main page structure, learning paths, author credit.
proofs.html            Detailed definitions, theorem statements, proofs, sources.
styles.css             Shared styling, semantic colors, responsive/print rules.
proofs.css             Reference-page layout and grouped contents.
theme.js / theme.css   Remembered theme choice and complete light/dark styling.
app.js                 Inputs, examples, result navigation, lattice, exports.
walkthrough.js         Exact chronological stage model and text transcripts.
walkthrough-ui.js      Visible explanation of each ordered stage.
worker.js              Background calculation; sends raw BigInt results.
gaussian.js            Exact Gaussian-integer arithmetic engine.
subtraction.js         Literal unit-subtraction algorithm and exact verifier.
subtraction-teaching.js Chronological stages and complete subtraction transcript.
subtraction-ui.js      Four-candidate tables and visible coefficient updates.
teaching.js            Exact rounding and coefficient explanation helpers.
teaching-ui.js         Supporting lattice and earlier teaching renderers.
practice.js            Practice questions, feedback, hints, worked solutions.
math.js                Safe local LaTeX formatting helpers.
math-bootstrap.js      Typesets static math on both HTML pages.
katex.mjs / katex.css  Packaged local typesetter and embedded fonts.
KATEX_LICENSE.txt      KaTeX license.
MATH_RENDERING.txt     Editing instructions for mathematical expressions.
gaussian.test.mjs      Arithmetic tests.
practice.test.mjs      Practice tests.
teaching.test.mjs      Exact explanation helper tests.
math.test.mjs          Static/practice typesetting tests.
walkthrough.test.mjs   Chronology, invariants, edge cases, and export tests.
subtraction.test.mjs   Exact literal method and 2,401 comparison cases.
subtraction-teaching.test.mjs  Subtraction chronology, exports, and rendered math.
worker.test.mjs        Both GCD methods, factorization, and error dispatch.
theme.test.mjs         Device preference, saved choice, and cross-tab behavior.
package.json           Enables ES modules in Node and defines npm test.
README.md              Short repository introduction.
README.txt             These instructions.

SOURCES AND ASSISTANCE

Created by Aryan Chand.
Course mathematical sources: supplied Lectures 15 (Gaussian integers),
20 (Euclidean domains), and 21 (unique factorization); Homework 7; Quiz 4;
and Midterm 2 preparation. The website contains new explanations and calculated
examples, not uploaded copies of the course handouts or exam submissions.

Browser implementation references:
https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt
https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules/Modules_on_the_web
https://developer.mozilla.org/en-US/docs/Web/API/Worker/Worker
https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Structured_clone_algorithm
https://developer.mozilla.org/en-US/docs/Web/API/Worker/terminate
