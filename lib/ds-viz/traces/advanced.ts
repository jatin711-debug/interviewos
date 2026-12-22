import type { GraphEdge, GraphNode, Panel, Tone, TraceRegistry, Visual } from "../types";
import { Recorder, array, tones, vars } from "../helpers";

// ---------------------------------------------------------------- skip list
/** The towers built by the lesson's simple code (seed 119): value -> height. */
const SKIP_HEIGHTS: Record<number, number> = { 10: 2, 20: 1, 30: 1, 40: 3, 50: 1, 60: 2, 70: 1 };
const SKIP_LANES = 3;

/** Draws the lanes as rows of linked nodes. `slots` fixes one column per value so nodes don't move when one is added. */
class SkipView {
  heights: Record<number, number>;
  slots: number[];
  constructor(heights: Record<number, number>, slots: number[]) { this.heights = { ...heights }; this.slots = slots; }
  /** Node keys on a lane, from the head ("H") to the end ("end"). */
  lane(lane: number): string[] {
    return ["H", ...this.slots.filter(value => (this.heights[value] ?? 0) > lane).map(String), "end"];
  }
  next(from: string, lane: number): string { const row = this.lane(lane); return row[row.indexOf(from) + 1]; }
  panel(nodeTones: Record<string, Tone> = {}, edgeTones: Record<string, Tone> = {}): Panel {
    const gap = 100 / (this.slots.length + 1);
    const x = (key: string) => (key === "H" ? 0 : key === "end" ? 100 : (this.slots.indexOf(Number(key)) + 1) * gap);
    const nodes: GraphNode[] = [], edges: GraphEdge[] = [];
    for (let lane = SKIP_LANES - 1; lane >= 0; lane--) {
      const row = this.lane(lane);
      row.forEach((key, i) => {
        const id = `${key}@${lane}`;
        nodes.push({ id, label: key, x: x(key), y: (SKIP_LANES - 1 - lane) * 13, tone: nodeTones[id] ?? (key === "end" ? "muted" : undefined) });
        if (i + 1 < row.length) edges.push({ from: id, to: `${row[i + 1]}@${lane}`, tone: edgeTones[id] });
        if (lane > 0 && key !== "end") edges.push({ from: id, to: `${key}@${lane - 1}`, tone: edgeTones[`${id}down`] ?? "muted" });
      });
    }
    return { type: "graph", title: "Lane 2 (top), lane 1, lane 0 (bottom). H = head", directed: true, nodes, edges };
  }
}

/** Record a search from the top lane down; returns the node where each lane stopped and the colours of the route. */
function skipSearch(r: Recorder, view: SkipView, target: number): { before: string[]; compared: number[]; nodeTones: Record<string, Tone>; edgeTones: Record<string, Tone> } {
  const nodeTones: Record<string, Tone> = {}, edgeTones: Record<string, Tone> = {}, compared: number[] = [], before: string[] = [];
  let at = "H";
  r.step(`Look for ${target}. Start at the head on the top lane, because the top lane makes the biggest jumps.`, view.panel({ [`H@${SKIP_LANES - 1}`]: "active" }), vars({ target, lane: SKIP_LANES - 1, comparisons: 0 }));
  for (let lane = SKIP_LANES - 1; lane >= 0; lane--) {
    for (;;) {
      const here = `${at}@${lane}`, next = view.next(at, lane), place = at === "H" ? "the head" : at;
      if (next === "end") {
        r.step(`Lane ${lane} has nothing after ${place}. ${lane > 0 ? `Go down to lane ${lane - 1} and continue from the same node.` : `So ${place === "the head" ? "the list is empty here" : `${place} is the last value before ${target}`}.`}`, view.panel({ ...nodeTones, [here]: "active" }, edgeTones), vars({ target, lane, comparisons: compared.length }));
        break;
      }
      compared.push(Number(next));
      if (Number(next) < target) {
        const bottom = view.lane(0), skipped = bottom.slice(bottom.indexOf(at) + 1, bottom.indexOf(next));
        r.step(`Lane ${lane}: the next value is ${next}, and ${next} < ${target}, so ride to it.${skipped.length ? ` That one step jumps over ${skipped.join(", ")}.` : ""}`, view.panel({ ...nodeTones, [here]: "active", [`${next}@${lane}`]: "compare" }, { ...edgeTones, [here]: "compare" }), vars({ target, lane, comparisons: compared.length }));
        nodeTones[here] = "path"; edgeTones[here] = "path";
        at = next;
        continue;
      }
      r.step(`Lane ${lane}: the next value is ${next}, which is not smaller than ${target}. ${lane > 0 ? `Riding there would pass the spot we want, so go down to lane ${lane - 1}.` : "This is lane 0, so the search ends here."}`, view.panel({ ...nodeTones, [here]: "active", [`${next}@${lane}`]: "compare" }, edgeTones), vars({ target, lane, comparisons: compared.length }));
      break;
    }
    before[lane] = at;
    nodeTones[`${at}@${lane}`] = "path";
    if (lane > 0) edgeTones[`${at}@${lane}down`] = "path";
  }
  return { before, compared, nodeTones, edgeTones };
}

function skipFind(target: number): Visual {
  const r = new Recorder();
  const slots = Object.keys(SKIP_HEIGHTS).map(Number);
  const view = new SkipView(SKIP_HEIGHTS, slots);
  const { before, compared, nodeTones, edgeTones } = skipSearch(r, view, target);
  const next = view.next(before[0], 0), found = Number(next) === target;
  const plain = slots.filter(value => value < target).length + (slots.some(value => value >= target) ? 1 : 0);
  r.step(found
    ? `The next node on lane 0 is ${next}, so ${target} is in the list. That took ${compared.length} comparisons (${compared.join(", ")}). A plain linked list would have needed ${plain}.`
    : `The next value on lane 0 is ${next}, not ${target}. Everything before it is smaller than ${target}, so ${target} is not in the list. That took ${compared.length} comparisons (${compared.join(", ")}). A plain linked list would have needed ${plain}.`,
  view.panel({ ...nodeTones, [`${next}@0`]: found ? "found" : "muted" }, edgeTones), vars({ target, found, comparisons: compared.length }));
  return r.visual(`Search for ${target}`, `The skip list from the code, with 7 values on 3 lanes. Watch how the search only ever moves right or down.`, { active: "Where we are", compare: "Next value being compared", path: "Route so far", found: "Found", muted: "End of a lane / link down" });
}

function skipInsert(): Visual {
  const r = new Recorder();
  const slots = [10, 20, 30, 35, 40, 50, 60, 70], value = 35, height = 2;
  const view = new SkipView(SKIP_HEIGHTS, slots);
  const { before, nodeTones, edgeTones } = skipSearch(r, view, value);
  const places = before.map((key, lane) => `${key === "H" ? "the head" : key} on lane ${lane}`);
  const stops: Record<string, Tone> = Object.fromEntries(before.map((key, lane) => [`${key}@${lane}`, "active" as Tone]));
  r.step(`We stopped at ${places[0]}, ${places[1]} and ${places[2]}. On each lane, that is the node that must point to ${value} if ${value} joins the lane.`, view.panel({ ...nodeTones, ...stops }, edgeTones), vars({ "before[0]": before[0], "before[1]": before[1], "before[2]": "head" }));
  r.step(`Now flip a coin for the height of ${value}. Say it shows heads, then tails: the height is ${height}, so ${value} goes on lane 0 and lane 1 but not on lane 2.`, view.panel(stops), vars({ flips: "heads, tails", height }));
  for (let lane = 0; lane < height; lane++) {
    const left = before[lane], right = view.next(left, lane);
    view.heights[value] = lane + 1;
    r.step(`Lane ${lane}: ${value} first points to ${right}, then ${left} points to ${value}. No other link on this lane changes.`, view.panel({ [`${left}@${lane}`]: "active", [`${value}@${lane}`]: "new", [`${right}@${lane}`]: "compare" }, { [`${left}@${lane}`]: "new", [`${value}@${lane}`]: "new" }), vars({ lane, height }));
  }
  r.step(`Done. ${value} is on ${height} lanes, and only the links right next to it changed. Nothing was shifted or rebalanced, which is the appeal of a skip list.`, view.panel({ [`${value}@0`]: "done", [`${value}@1`]: "done" }));
  return r.visual("Insert 35", "An insert is a search followed by one linked-list insert per lane. The gap between 30 and 40 is where 35 will go.", { active: "Last node before the spot", compare: "Next value being compared", path: "Route so far", new: "New node and links", done: "Inserted", muted: "End of a lane / link down" });
}

// ---------------------------------------------------------------- bloom filter
/** Positions computed by the lesson's simple code (sha256, 16 bits, 3 hashes). */
const BLOOM_POSITIONS: Record<string, number[]> = { apple: [8, 9, 3], banana: [0, 15, 1], mango: [7, 15, 10], fig: [13, 12, 14], peach: [10, 2, 8], lime: [15, 0, 9] };
const BLOOM_WORDS = ["apple", "banana", "mango"];

function bloomAdd(r: Recorder, bits: number[], word: string): void {
  const positions = BLOOM_POSITIONS[word], already = positions.filter(p => bits[p] === 1);
  for (const p of positions) bits[p] = 1;
  r.step(`add("${word}"): the three hashes give positions ${positions.join(", ")}. Set those bits to 1.${already.length ? ` Bit ${already.join(" and ")} was already 1 (another word set it), and it simply stays 1.` : ""}`,
    array(bits, { title: "Bits", tones: tones(positions, "new", already, "compare") }), vars({ word, positions: positions.join(", "), "bits set": bits.filter(Boolean).length }));
}

function bloomCheck(r: Recorder, bits: number[], word: string, yes: string, no: string): void {
  const positions = BLOOM_POSITIONS[word], stop = positions.findIndex(p => bits[p] === 0);
  const seen = stop < 0 ? positions : positions.slice(0, stop);
  if (stop < 0) r.step(`Is "${word}" in there? Its bits ${positions.join(", ")} are all 1, so the answer is "probably yes". ${yes}`, array(bits, { title: "Bits", tones: tones(positions, "found") }), vars({ word, answer: "probably yes" }));
  else r.step(`Is "${word}" in there? Its positions are ${positions.join(", ")}. ${seen.length ? `Bit ${seen.join(" and ")} is 1, but bit` : "Bit"} ${positions[stop]} is 0, so the answer is "no". ${no}`, array(bits, { title: "Bits", tones: tones(seen, "compare", [positions[stop]], "removed") }), vars({ word, answer: "no" }));
}

function bloomMain(): Visual {
  const r = new Recorder(), bits: number[] = Array(16).fill(0);
  r.step("The filter is 16 bits, all 0. It will never store a word, only switch bits on.", array(bits, { title: "Bits" }), vars({ size: 16, hashes: 3, "bits set": 0 }));
  for (const word of BLOOM_WORDS) bloomAdd(r, bits, word);
  bloomCheck(r, bits, "banana", "That is correct: we did add it. An added word can never get a no.", "");
  bloomCheck(r, bits, "fig", "", "This is certain, because adding fig would have set that bit. The other two positions need no check.");
  bloomCheck(r, bits, "peach", "", "Some of its bits were set by other words, but a single 0 is enough proof.");
  bloomCheck(r, bits, "lime", "But we never added lime! Banana set bits 15 and 0, and apple set bit 9. This is a false positive.", "");
  r.step("8 of the 16 bits are 1, so a word that was never added finds three 1s by chance about (8/16)³ = 1 time in 8. A real filter uses more bits per item to make this rare: about 10 bits and 7 hashes give roughly 1 in 100.", array(bits, { title: "Bits", tones: tones(bits.flatMap((bit, i) => (bit ? [i] : [])), "done") }), vars({ "bits set": bits.filter(Boolean).length, "false positive chance": "1/8" }));
  return r.visual("Add and check", "16 bits and 3 hash functions. We add apple, banana and mango, then ask about four words. Watch which bits decide the answer.", { new: "Bit switched on", compare: "Already 1", found: "All three bits are 1", removed: "A 0 bit: proof of absence", done: "Bits that are 1" });
}

function bloomDelete(): Visual {
  const r = new Recorder(), bits: number[] = Array(16).fill(0), counters: number[] = Array(16).fill(0);
  for (const word of BLOOM_WORDS) for (const p of BLOOM_POSITIONS[word]) { bits[p] = 1; counters[p] += 1; }
  const mango = BLOOM_POSITIONS.mango;
  r.step(`The filter holds apple, banana and mango. Can we remove mango by clearing its bits ${mango.join(", ")}?`, array(bits, { title: "Bits", tones: tones(mango, "active") }));
  for (const p of mango) bits[p] = 0;
  r.step("The three bits are 0 now, and mango is gone. But bit 15 was not only mango's: banana needs it too.", array(bits, { title: "Bits", tones: tones(mango, "removed") }));
  bloomCheck(r, bits, "banana", "", "That is wrong, because banana was added. Clearing bits breaks the one promise a Bloom filter makes.");
  r.step("The fix is a counting Bloom filter: keep a small counter at each position instead of a bit. Position 15 holds 2, because banana and mango both use it.", array(counters, { title: "Counters", tones: tones([15], "active") }));
  for (const p of mango) counters[p] -= 1;
  r.step("Removing mango now subtracts 1 at each of its positions. Position 15 goes from 2 to 1, not to 0.", array(counters, { title: "Counters", tones: tones(mango, "removed") }));
  r.step(`Banana's counters at ${BLOOM_POSITIONS.banana.join(", ")} are all still above 0, so banana is still found. You build this version in the challenge.`, array(counters, { title: "Counters", tones: tones(BLOOM_POSITIONS.banana, "found") }));
  return r.visual("Why you can't clear bits", "The same three words. We try to remove mango, once with bits and once with counters. Watch position 15, which two words share.", { active: "Look here", removed: "Cleared, or lowered by 1", compare: "Bit is 1", found: "All above 0" });
}

// ---------------------------------------------------------------- sorted list
function sortedList(): Visual {
  const r = new Recorder(), limit = 4;
  const chunks: number[][] = [[]];
  const show = (toneOf: (value: number) => Tone | undefined = () => undefined, slots: Record<number, Tone> = {}): Panel => ({
    type: "buckets", title: `Chunks (at most ${limit} items each)`, mode: "chain", tones: slots,
    buckets: chunks.map(chunk => chunk.map(value => ({ label: String(value), tone: toneOf(value) }))),
  });
  const lasts = (t: Record<number, Tone> = {}) => array(chunks.filter(chunk => chunk.length).map(chunk => chunk[chunk.length - 1]), { title: "Last item of each chunk", tones: t, empty: "(none yet)" });
  const locate = (value: number) => { const i = chunks.findIndex(chunk => chunk.length > 0 && chunk[chunk.length - 1] >= value); return i < 0 ? chunks.length - 1 : i; };
  const list = (values: number[]) => (values.length < 2 ? values.join("") : `${values.slice(0, -1).join(", ")} and ${values[values.length - 1]}`);

  r.step("Start with one empty chunk. Its items will stay sorted, and it may hold at most 4 of them.", show(), lasts());
  for (const value of [40, 10, 30, 20, 50, 25, 60, 35]) {
    const i = locate(value), chunk = chunks[i], several = chunks.length > 1, last = chunk[chunk.length - 1];
    if (several) r.step(`add(${value}): find the chunk first. ${last >= value ? `Chunk ${i} is the first one whose last item (${last}) is not smaller than ${value}.` : `${value} is bigger than every last item, so it goes into the last chunk, chunk ${i}.`}`, show(() => undefined, { [i]: "active" }), lasts({ [i]: "compare" }));
    const moved = chunk.filter(item => item > value);
    chunk.push(value); chunk.sort((a, b) => a - b);
    const intro = several ? `Insert ${value} into chunk ${i}.` : `add(${value}): there is only one chunk, so insert it there.`;
    const effect = moved.length ? `${list(moved)} ${moved.length === 1 ? "shifts" : "shift"} one place to make room.` : chunk.length > 1 ? "It goes at the end, so nothing shifts." : "It is the first item.";
    r.step(`${intro} ${effect}${several ? ` The other ${chunks.length === 2 ? "chunk is" : "chunks are"} not touched.` : ""}`, show(item => (item === value ? "new" : moved.includes(item) ? "compare" : undefined), { [i]: "active" }), lasts());
    if (chunk.length > limit) {
      const middle = Math.floor(chunk.length / 2), right = chunk.splice(middle);
      chunks.splice(i + 1, 0, right);
      r.step(`That chunk had 5 items, which is over the limit of 4. Cut it in half: ${list(chunk)} stay, and ${list(right)} become a new chunk right after it.`, show(item => (chunk.includes(item) || right.includes(item) ? "done" : undefined), { [i]: "active", [i + 1]: "active" }), lasts());
    }
  }
  const target = 35, where = locate(target);
  r.step(`contains(${target}): the last items tell us that only chunk ${where} can hold it. A binary search in that one chunk finds it. The other chunks are never opened.`, show(item => (item === target ? "found" : undefined), { [where]: "active" }), lasts({ [where]: "compare" }));
  let index = 5, at = 0;
  const skipped: number[] = [];
  while (index >= chunks[at].length) { skipped.push(chunks[at].length); index -= chunks[at].length; at++; }
  const answer = chunks[at][index];
  r.step(`item_at(5): skip whole chunks. The first ${skipped.length} hold ${skipped.join(" + ")} = ${skipped.reduce((a, b) => a + b, 0)} items, so we need index ${index} in chunk ${at}, which is ${answer}.`, show(item => (item === answer ? "found" : chunks.slice(0, at).some(chunk => chunk.includes(item)) ? "muted" : undefined), { [at]: "active" }), vars({ "index left": index, chunk: at, result: answer }));
  return r.visual("Insert, split, look up", "We add 40, 10, 30, 20, 50, 25, 60 and 35 with at most 4 items per chunk. Watch how few items have to shift.", { new: "Just inserted", compare: "Shifted, or the chosen last item", active: "Chunk in use", done: "Split into two chunks", found: "Found", muted: "Skipped" });
}

// ---------------------------------------------------------------- choosing structures
function chooseByNeeds(): Visual {
  const r = new Recorder();
  const needs = ["add", "find key", "remove key", "by position"];
  const names = ["list", "deque", "dict", "heap", "sorted list"];
  const fast: Record<string, string[]> = { list: ["add", "by position"], deque: ["add"], dict: ["add", "find key", "remove key"], heap: ["add"], "sorted list": ["find key", "by position"] };
  const ok = (name: string, need: string) => fast[name].includes(need);
  const panel = (upTo: number, focus: Record<string, Tone> = {}): Panel => {
    const cellTones: Record<string, Tone> = {};
    names.forEach((name, row) => needs.forEach((need, col) => {
      if (col > upTo) return;
      const out = needs.slice(0, col).some(earlier => !ok(name, earlier));
      cellTones[`${row},${col}`] = out ? "muted" : ok(name, need) ? "done" : "removed";
    }));
    return { type: "grid", title: "Fast (O(log n) or better)?", rowLabels: names, colLabels: needs, cells: names.map(name => needs.map((need, col) => (col > upTo ? null : ok(name, need) ? "yes" : "no"))), tones: { ...cellTones, ...focus } };
  };
  const left = (upTo: number) => names.filter(name => needs.slice(0, upTo + 1).every(need => ok(name, need))).join(", ") || "nobody";
  r.step("A raffle must add a name, find a name, remove a name, and draw the name at a random position. Write down these four needs before thinking about any structure.", panel(-1), vars({ "still in": names.join(", ") }, "Candidates"));
  r.step("Need 1, add: a list, a deque, a dict and a heap all do this quickly. A sorted list has to shift items to keep its order, so it is out.", panel(0), vars({ "still in": left(0) }, "Candidates"));
  r.step("Need 2, find by name: a list, a deque and a heap must look at every item. Only the dict is left.", panel(1), vars({ "still in": left(1) }, "Candidates"));
  r.step("Need 3, remove by name: the dict does this too.", panel(2), vars({ "still in": left(2) }, "Candidates"));
  r.step("Need 4, read by position: a dict has no positions, so the last candidate is out. No single structure covers all four needs.", panel(3), vars({ "still in": left(3) }, "Candidates"));
  r.step("Look for a pair that covers the row of needs together. The dict covers three of them, and the list adds the missing one: position. Next, see how to keep the two in step.", panel(3, { "2,0": "found", "2,1": "found", "2,2": "found", "0,3": "found" }), vars({ choice: "dict + list" }, "Decision"));
  return r.visual("Pick by elimination", "The raffle from the code. Each column is something it must do fast. Watch the candidates drop out one need at a time.", { done: "Fast, still in", removed: "Too slow: out", muted: "Already out", found: "Covered by the pair" });
}

function raffle(): Visual {
  const r = new Recorder();
  const names: string[] = [], where: Record<string, number> = {};
  const show = (toneOf: Record<string, Tone> = {}): Panel => array(names, { title: "names (list): position to name", ids: names, tones: Object.fromEntries(names.flatMap((name, i) => (toneOf[name] ? [[i, toneOf[name]]] : []))), empty: "(empty)" });
  const dict = (): Panel => vars({ ...where }, "where (dict): name to position");
  for (const name of ["Ana", "Ben", "Cho", "Dev"]) { where[name] = names.length; names.push(name); }
  r.step("Four names are in the raffle. The list gives each one a position, and the dict remembers that position. Both hold the same names.", show(), dict());
  r.step(`remove("Ben"): the dict says Ben is at position ${where.Ben}, so there is no need to search the list.`, show({ Ben: "active" }), dict());
  r.step("Deleting in the middle would shift every later name, and all their positions in the dict would be wrong. Instead, take the last name, Dev, to fill the hole.", show({ Ben: "removed", Dev: "compare" }), dict());
  names.pop(); names[1] = "Dev"; delete where.Ben;
  r.step("Dev leaves the end of the list and takes Ben's place. Nothing else moved. But the dict still says that Dev is at position 3, so the two halves disagree.", show({ Dev: "active" }), dict());
  where.Dev = 1;
  r.step("Update the dict: Dev is at position 1. Both halves tell the same story again, and the removal took a fixed number of steps for any number of names.", show({ Dev: "done" }), dict());
  r.step(`remove("Cho"): the dict says position ${where.Cho}, which is the last one. There is no hole to fill, so just take it off the end.`, show({ Cho: "removed" }), dict());
  names.pop(); delete where.Cho;
  r.step("Cho is gone from both halves. The code checks for this case first. Without the check, it would try to write to position 2, which no longer exists.", show(), dict());
  r.step("To draw a winner, pick a random position and read it from the list, for example position 1: Dev. To check a name, ask the dict. Each question goes to the half that answers it quickly.", show({ Dev: "found" }), dict(), vars({ position: 1, winner: "Dev" }, "Draw"));
  return r.visual("Combine: list + dict", "A list for positions and a dict for finding names. We remove Ben, then Cho. Watch both halves change together.", { active: "Working on it", compare: "Will fill the hole", removed: "Being removed", done: "Both halves agree", found: "Drawn" });
}

export const ADVANCED_TRACES: TraceRegistry = {
  "skip-list": () => [skipFind(70), skipFind(45), skipInsert()],
  "bloom-filter": () => [bloomMain(), bloomDelete()],
  "sorted-list": () => [sortedList()],
  "choosing-structures": () => [chooseByNeeds(), raffle()],
};
