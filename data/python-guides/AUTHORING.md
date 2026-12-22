# Writing Python lesson guides

A guide is the teaching layer of a Python lesson. The reader knows a little programming, is preparing for
interviews, and found the old lesson (three dense bullets, then code) too thin. After your guide they should be
able to explain the idea to someone else. `essentials-values.ts` is the reference for tone, depth and format.

## Words
- Plain English, short sentences, "you". Define each term in **bold** the first time it appears.
- Say *why*, not just *what*. Every rule needs its reason or its consequence.
- Build in order: what problem this solves, how it works, a concrete case, then the edge cases.
- Concrete beats abstract: use real values and say what they produce.
- No hype, filler or pep talk ("powerful", "simply", "just", "let's dive in"). No em dashes.
- About 450-750 words of prose per guide. Beginner topics need patience, not length.
- `code` and **bold** are the only markup. No links, headings or lists inside strings.

## Facts
- Every claim must be true for Python 3.13 (the browser runtime is 3.14). Say so when something is a CPython detail.
- If you are unsure, run it. Never state an output, exception type or complexity you have not checked.

## Fields
- `analogy`: an everyday picture that actually matches the mechanism. Don't stretch it.
- `explain`: 4-6 paragraphs that stand on their own without the code.
- `simpleCode`: under about 35 lines, commented, deterministic (no hash order, times or ids). It must be a
  *different, smaller* program than the lesson's own `code`. Plain `browser` code wherever the idea allows; set
  `simpleRuntime: "local"` only if it needs real threads, processes or `asyncio.run`, "pydantic" for pydantic.
- `codeNotes`: 3-5 items explaining `simpleCode`. `exampleNotes`: 3-6 items explaining the lesson's `code`.
- `mistakes`: 2-4 real ones. Give `wrong` and `right` snippets (1-6 lines each) whenever code shows it best.
- `takeaways`: 3-5 one-line facts. `interview`: a question that really gets asked and a 2-5 sentence spoken answer.
- `solutionNotes`: 3-5 items explaining the challenge's `solution`, including why the edge cases work.

## Checking
    node scripts/verify-python-guides.mjs --only <lesson-id>,<lesson-id>   # add --write to fill in simpleOutput
