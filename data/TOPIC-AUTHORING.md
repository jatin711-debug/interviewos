# Writing CS fundamentals guides and Databases topics

Types: `data/topic-guide.ts`, `data/cs-guides/types.ts`, `data/databases.ts`. For tone and depth, read
`data/python-guides/essentials-values.ts` first: short sentences, everyday words, one idea per paragraph.

The reader knows some programming and is preparing for interviews, but may never have met the topic.

**Style**
- Say what it is, then why it exists, then how it works. Define every term the first time it appears, in `**bold**`.
- `` `code` `` and `**bold**` are rendered in every prose field. Nothing else is (no lists, links or headings).
- No em dashes, no hype ("ultra", "massive", "deep dive", "staff-level"), no Title Case sentences.
- About 600-1,000 words per topic, counting everything except code and diagrams.

**Facts**
- If you are not sure of a claim, check it by running something, or leave it out.
- Name the version or product when behaviour differs ("PostgreSQL", "Linux", "Go 1.2x"). Don't state a default you have not confirmed.
- No invented benchmark numbers or percentages. Orders of magnitude are fine when they are common knowledge and marked "about".
- When you rewrite an existing topic, check its claims too and fix what is wrong. Report what you fixed.

**Examples** show the idea happening, not just syntax: 15-50 lines, comments on the lines that matter, deterministic
output (no timings, addresses, random order or real network and file paths). Standard library only.
Prefer a small Python simulation when the real thing cannot run. `output` starts empty and `--write` fills it in: then read
it and make sure every note matches it. Go examples must be gofmt-style and stay vet-clean; Rust must compile without warnings.

**Interview questions**: 2-4 per topic, phrased as an interviewer would, with an answer you could say aloud in under a
minute (60-140 words) that names a trade-off.

**Diagrams** (optional): small Mermaid flowcharts or sequence diagrams, at most about 10 nodes. Quote labels.

    node scripts/verify-topics.mjs --only <id>[,<id>] [--write]
