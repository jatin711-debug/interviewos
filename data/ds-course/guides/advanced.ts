import type { DsGuide } from "../types";

const py = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const ADVANCED_GUIDES: Record<string, DsGuide> = {
  "skip-list": {
    level: "Advanced",
    analogy: "Think of a train line with express and local trains. The express stops at only a few stations. To reach a small station you ride the express as far as you can without passing it, then change to the local train for the last few stops. A skip list gives a sorted linked list its own express trains.",
    explain: [
      "In a sorted **linked list** you can only walk from one node to the next, so finding a value means visiting everything before it. That's O(n). Binary search doesn't help, because you can't jump to the middle.",
      "A **skip list** adds extra **lanes** on top. Lane 0 at the bottom links every node. Lane 1 links only some of them, and lane 2 fewer still. A step on a high lane jumps over many nodes at once.",
      "**To search**, start at the top lane. While the next value is still smaller than what you want, ride along. When the next value is not smaller, go down one lane and continue from the same node. On lane 0, the next node is either your value or proof that it isn't there.",
      "Which nodes get to be on the upper lanes? Each new node **flips a coin**: heads means one lane higher, tails means stop. So about half of the nodes reach lane 1, a quarter reach lane 2, and so on. Nobody ever has to reorganize the lanes, which is what makes a skip list simpler than a balanced tree.",
      "Because the upper lanes thin out by half each time, there are about log2(n) useful lanes and only a few steps on each. Search, insert and delete are **O(log n) expected**, which means on average over the coin flips. Very unlucky flips would make it slower, but for large n that is extremely rare.",
    ],
    simpleCode: py`
# A skip list: a sorted linked list with extra "express lanes" on top.
import random

class Node:
    def __init__(self, value, height):
        self.value = value
        self.next = [None] * height        # next[i] = the next node on lane i


class SkipList:
    MAX_HEIGHT = 3                         # plenty for this small demo

    def __init__(self, seed):
        self.head = Node(None, self.MAX_HEIGHT)   # a dummy start node on every lane
        self.random = random.Random(seed)         # seeded, so every run is the same

    def pick_height(self):
        height = 1                                # every node is on lane 0
        while height < self.MAX_HEIGHT and self.random.random() < 0.5:
            height += 1                           # heads: one lane higher. tails: stop
        return height

    def find_before(self, value):
        """On every lane, find the last node that is smaller than value."""
        before = [None] * self.MAX_HEIGHT
        compared = []                             # the values we looked at on the way
        node = self.head
        for lane in range(self.MAX_HEIGHT - 1, -1, -1):     # top lane first
            while node.next[lane] is not None:
                compared.append(node.next[lane].value)
                if node.next[lane].value >= value:
                    break                         # too far: go down one lane
                node = node.next[lane]            # still smaller: ride along
            before[lane] = node
        return before, compared

    def add(self, value):
        before, _ = self.find_before(value)
        node = Node(value, self.pick_height())
        for lane in range(len(node.next)):        # link it into each of its lanes
            node.next[lane] = before[lane].next[lane]
            before[lane].next[lane] = node
        return len(node.next)

    def contains(self, value):
        before, compared = self.find_before(value)
        node = before[0].next[0]                  # the first value that is not smaller
        found = node is not None and node.value == value
        print(f"contains({value}) = {found}, compared with {compared}")
        return found

    def show(self):
        for lane in range(self.MAX_HEIGHT - 1, -1, -1):
            values, node = [], self.head.next[lane]
            while node is not None:
                values.append(str(node.value))
                node = node.next[lane]
            print(f"  lane {lane}:", " -> ".join(values) or "(empty)")


numbers = SkipList(seed=119)
for value in [30, 10, 50, 20, 70, 40, 60]:
    print(f"add({value}) gets height {numbers.add(value)}")
numbers.show()
numbers.contains(70)
numbers.contains(45)
`,
    simpleOutput: `add(30) gets height 1
add(10) gets height 2
add(50) gets height 1
add(20) gets height 1
add(70) gets height 1
add(40) gets height 3
add(60) gets height 2
  lane 2: 40
  lane 1: 10 -> 40 -> 60
  lane 0: 10 -> 20 -> 30 -> 40 -> 50 -> 60 -> 70
contains(70) = True, compared with [40, 60, 70]
contains(45) = False, compared with [40, 60, 50]`,
    codeNotes: [
      "`node.next` is a list with one link per lane. A node of height 2 has `next[0]` and `next[1]`. The `head` is a dummy node that exists on every lane, so each search has a place to start.",
      "`pick_height` flips the coin. `random.Random(119)` is a generator with a fixed **seed**, so it gives the same \"random\" flips on every run. In the output, 40 is the only node that reached lane 2.",
      "`find_before` is the search. It goes from the top lane down, rides while the next value is smaller, and remembers the last node on each lane. `compared` only exists so that we can print the work.",
      "`add` uses those remembered nodes: on each of its lanes, the new node takes over the old link, and the node before it points at the new node. That's an ordinary linked list insert, done once per lane.",
      "`contains(70)` needs 3 comparisons (40, 60, 70), where a plain linked list would look at all 7 values. The saving is small here, but it grows quickly with the number of items.",
      "`contains(45)` ends in front of 50. Every value before that point is smaller than 45 and 50 is bigger, so 45 can't be in the list.",
    ],
    takeaways: [
      "A sorted linked list plus express lanes; lane 0 holds every node.",
      "Search: ride while the next value is smaller, otherwise go down a lane.",
      "Coin flips choose the heights, so there is no rebalancing.",
      "O(log n) expected for search, insert and delete; O(n) in the worst case.",
      "In Python, prefer `bisect` or `sortedcontainers`; know the idea for interviews.",
    ],
  },

  "bloom-filter": {
    level: "Intermediate",
    analogy: "Picture a wall with 16 light switches, all off. Each guest who arrives flips on the same three switches that their name tells them to. Later someone asks, \"Was Lime here?\" If one of Lime's switches is off, Lime was certainly not here. If all three are on, Lime was probably here, but other guests may have switched them on.",
    explain: [
      "A Python `set` can tell you exactly whether you've seen something, but it has to store every item. With hundreds of millions of URLs, that can be more than your memory holds. A **Bloom filter** answers the same question with about 10 **bits** per item (a bit is a single 0 or 1), because it never stores the items.",
      "It is a row of bits that starts as all 0s. A **hash function** turns an item into a number that looks random but is always the same for the same item. We use a few of them to pick a few positions. **Adding** an item sets the bits at its positions to 1.",
      "**Checking** an item looks at the same positions. If any bit is 0, the item was definitely never added, because adding it would have set that bit. So there are no **false negatives**: the filter never forgets an item.",
      "If all the bits are 1, the answer is only \"probably\". Other items may have set those bits between them. That mistake is called a **false positive**. More bits per item make it rarer: about 10 bits per item with 7 hashes gives roughly 1 wrong answer in 100.",
      "This is useful as a cheap first check in front of something slow. A database asks the filter before it reads a file from disk. After \"definitely no\" it skips the read. After \"probably yes\" it reads the file and finds out for sure.",
    ],
    simpleCode: py`
# A Bloom filter: a row of bits that remembers "I have seen this" in very little space.
import hashlib

class BloomFilter:
    def __init__(self, size, hashes):
        self.size = size                 # how many bits
        self.hashes = hashes             # how many bits each word sets
        self.bits = [0] * size           # a list keeps it readable; real code packs the bits

    def positions(self, word):
        """Turn a word into a few bit positions. The same word always gives the same ones."""
        result = []
        for i in range(self.hashes):
            digest = hashlib.sha256(f"{i}:{word}".encode()).hexdigest()
            result.append(int(digest, 16) % self.size)     # a huge number -> 0..size-1
        return result

    def add(self, word):
        for position in self.positions(word):
            self.bits[position] = 1      # may already be 1, and that's fine

    def might_contain(self, word):
        for position in self.positions(word):
            if self.bits[position] == 0:
                return False             # a 0 here proves the word was never added
        return True                      # all 1s: probably added, but not certainly


seen = BloomFilter(size=16, hashes=3)
print("empty: ", seen.bits)
words = ["apple", "banana", "mango"]
for word in words:
    seen.add(word)
    print(f"add {word:7}", seen.positions(word))
print("bits:  ", seen.bits)

added = set(words)                       # the exact answer, to check the filter against
for word in ["banana", "fig", "peach", "lime"]:
    answer = "probably yes" if seen.might_contain(word) else "definitely no"
    print(f"{word:6} bits {seen.positions(word)} -> {answer} (really added: {word in added})")
`,
    simpleOutput: `empty:  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
add apple   [8, 9, 3]
add banana  [0, 15, 1]
add mango   [7, 15, 10]
bits:   [1, 1, 0, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1]
banana bits [0, 15, 1] -> probably yes (really added: True)
fig    bits [13, 12, 14] -> definitely no (really added: False)
peach  bits [10, 2, 8] -> definitely no (really added: False)
lime   bits [15, 0, 9] -> probably yes (really added: False)`,
    codeNotes: [
      "`bits` is a list of 16 zeros, so you can see it when it's printed. The full version below packs 8 bits into each byte to get the real memory savings.",
      "`positions` puts a different number `i` in front of the word for each hash, which gives three different results from one hash function. We use `hashlib` because Python's own `hash()` gives different numbers for the same string each time you start Python.",
      "`add` only ever switches bits on. Banana and mango share position 15, so 9 positions were set but only 8 bits are 1. Sharing is normal, and it's also the reason you can't remove a word: clearing mango's bits would break banana.",
      "`might_contain` returns `False` at the first 0. Fig fails at its first position, 13. For peach, bit 10 is 1 (mango set it), but bit 2 is 0, so the answer is no.",
      "Lime was never added, yet its bits 15, 0 and 9 are all 1: banana set 15 and 0, and apple set 9. That's a false positive. It happens easily here because the filter is tiny and already half full.",
    ],
    takeaways: [
      "\"No\" is certain, \"yes\" means probably.",
      "It stores bits, not items: about 10 bits per item for a 1% error rate.",
      "You can't list, count or remove the items.",
      "Choose the size up front, because too many items make almost every answer \"yes\".",
      "Use it to skip slow work, and confirm a yes with the real data.",
    ],
  },

  "sorted-list": {
    level: "Intermediate",
    analogy: "Imagine a row of books in alphabetical order on one very long shelf. To add a book near the start, you have to push thousands of books to the right. Now put the same books in a bookcase with many short shelves. You find the right shelf, push a few books on that shelf, and leave all the others alone. When a shelf is full, you move half of it to a new one.",
    explain: [
      "If a list is **sorted**, binary search finds any value in O(log n) steps, and the smallest, the largest and everything in between are easy to read. Python's `bisect` module does the searching, and `insort` inserts a value in the right place.",
      "The slow part is making room. A list keeps its items side by side in memory, so an insert has to **shift** every later item one slot to the right. In a list of a million items, that's half a million shifts for an average insert.",
      "The trick is to cut the long list into many short sorted lists, called **chunks**. Every value in one chunk comes before every value in the next, so the chunks joined together are still the sorted list. An insert now shifts items inside one chunk only.",
      "To find the right chunk, look at the **last value of each chunk** and use binary search on those. Then use binary search again inside the chunk. When a chunk grows past a limit, cut it in half.",
      "This is how the well-known `sortedcontainers` package works. On paper a balanced tree is better, but in Python this simple layout is hard to beat, because shifting a few hundred items in one block of memory is very fast.",
    ],
    simpleCode: py`
# A sorted list cut into short chunks, so an insert only shifts items in ONE chunk.
from bisect import bisect_left, insort

class SortedList:
    def __init__(self, limit):
        self.limit = limit               # a chunk longer than this is split in two
        self.chunks = [[]]               # joined together, the chunks are the sorted list
        self.shifted = 0                 # how many items had to move over (just for the demo)

    def find_chunk(self, value):
        """Index of the chunk where value is, or should go."""
        lasts = [chunk[-1] for chunk in self.chunks if chunk]   # the biggest item of each chunk
        i = bisect_left(lasts, value)                  # first chunk that ends at or after value
        return min(i, len(self.chunks) - 1)            # bigger than everything: use the last one

    def add(self, value):
        i = self.find_chunk(value)
        chunk = self.chunks[i]
        self.shifted += len(chunk) - bisect_left(chunk, value)  # items to its right move over
        insort(chunk, value)                           # insert, keeping this chunk sorted
        if len(chunk) > self.limit:                    # too long: cut it in half
            middle = len(chunk) // 2
            self.chunks[i:i + 1] = [chunk[:middle], chunk[middle:]]

    def contains(self, value):
        chunk = self.chunks[self.find_chunk(value)]
        j = bisect_left(chunk, value)                  # binary search inside one chunk
        return j < len(chunk) and chunk[j] == value

    def item_at(self, index):
        """The item at a position in the whole list: skip whole chunks first."""
        for chunk in self.chunks:
            if index < len(chunk):
                return chunk[index]
            index -= len(chunk)
        raise IndexError("index out of range")


numbers = SortedList(limit=4)
for value in [40, 10, 30, 20, 50, 25, 60, 35]:
    numbers.add(value)
    print(f"add({value}) ->", numbers.chunks)
print("contains(35):", numbers.contains(35), "| contains(45):", numbers.contains(45))
print("item_at(5):", numbers.item_at(5))

# The same 20,000 inserts into one long list and into chunks of at most 200 items.
for limit in (20_000, 200):
    big = SortedList(limit)
    for n in range(20_000):
        big.add((n * 7919) % 20_000)                   # scattered order, no repeats
    print(f"limit {limit:6,}: {len(big.chunks):3} chunks, {big.shifted:11,} items shifted")
`,
    simpleOutput: `add(40) -> [[40]]
add(10) -> [[10, 40]]
add(30) -> [[10, 30, 40]]
add(20) -> [[10, 20, 30, 40]]
add(50) -> [[10, 20], [30, 40, 50]]
add(25) -> [[10, 20], [25, 30, 40, 50]]
add(60) -> [[10, 20], [25, 30], [40, 50, 60]]
add(35) -> [[10, 20], [25, 30], [35, 40, 50, 60]]
contains(35): True | contains(45): False
item_at(5): 40
limit 20,000:   1 chunks, 100,043,601 items shifted
limit    200: 128 chunks,   1,445,295 items shifted`,
    codeNotes: [
      "`self.chunks` is a list of short sorted lists. It starts with a single empty chunk.",
      "`find_chunk` collects the last value of every chunk and uses `bisect_left` to find the first chunk that ends at or after our value. A value bigger than everything goes into the last chunk. (Collecting the last values each time is wasteful; the full version keeps them in a list.)",
      "`add` uses `insort` to put the value in its place in that one chunk. If the chunk is now too long, the slice assignment replaces it with its two halves. You can see that happen at `add(50)` and `add(60)`.",
      "`contains(45)` looks at only one chunk, `[35, 40, 50, 60]`. 45 would have to be between 40 and 50, so the answer is `False`.",
      "`item_at(5)` skips whole chunks: 2 items, then 2 more, which leaves index 1 in the third chunk. That's 40.",
      "The last two lines are the point of the lesson. With one long list, 20,000 inserts shift about 100 million items. With chunks of at most 200, the same inserts shift about 1.4 million.",
    ],
    takeaways: [
      "Sorted data is easy to search, but inserting shifts everything after it.",
      "Short chunks keep each shift small; split a chunk when it gets too long.",
      "Two binary searches: first find the chunk, then the place inside it.",
      "In real projects use `bisect.insort` for small lists and `sortedcontainers` for big ones.",
    ],
  },

  "choosing-structures": {
    level: "Intermediate",
    analogy: "You don't pick a tool and then look for something to fix. You look at the job first: a nail needs a hammer, a screw needs a screwdriver, and hanging a shelf needs both a drill and a spirit level. Data structures work the same way. List the jobs first, then pick the tools, and sometimes you need two of them together.",
    explain: [
      "Every data structure makes some **operations** (things you do with the data, such as add, find or take the smallest) fast and leaves others slow. So the first question is never \"which structure do I like?\" but \"**which operations must be fast?**\"",
      "Then match them. Find something by its name or id: `dict` or `set`. Take the newest: `list`. Take the oldest: `deque`. Always take the smallest: a heap (`heapq`). Ask for a range of values: a sorted list with `bisect`. Often one of these covers everything, and you're done.",
      "Sometimes nothing does. A raffle has to add and remove people by name and also draw a person at a random position. A `list` has positions, but finding a name means looking at every entry. A `dict` finds a name at once, but has no positions. The answer is to **use both**: the list holds the names, and the dict remembers where each name is.",
      "The price of a combination is that both parts must always tell the same story. Each time you change one, you change the other as well. Put them inside a class, so no other code can update only one of them.",
      "Many famous designs are combinations like this one. An LRU cache is a dict plus a linked list. A leaderboard is a dict plus a sorted list. A task queue with cancellation is a dict plus a heap.",
    ],
    simpleCode: py`
# Step 1: list the operations that must be fast, then see which structure covers them.
from itertools import combinations

FAST = {   # what each structure does in O(log n) or better
    "list":        {"add", "newest", "by position"},
    "deque":       {"add", "newest", "oldest"},
    "dict":        {"add", "find key", "remove key"},
    "heap":        {"add", "smallest"},
    "sorted list": {"find key", "by position", "smallest", "range"},   # adding shifts items
}

def choose(job, needs):
    single = [name for name in FAST if needs <= FAST[name]]    # <= means "is a subset of"
    if single:
        print(f"{job}: {' or '.join(single)}")
        return
    pairs = [f"{a} + {b}" for a, b in combinations(FAST, 2) if needs <= FAST[a] | FAST[b]]
    print(f"{job}: no single one, try {' or '.join(pairs)}")

choose("undo history", {"add", "newest"})
choose("print queue", {"add", "oldest"})
choose("next deadline", {"add", "smallest"})
choose("price range search", {"smallest", "range"})
choose("raffle", {"add", "find key", "remove key", "by position"})


# Step 2: combine two structures and keep them in step. A raffle draws any position fast.
class Raffle:
    def __init__(self):
        self.names = []                  # list: position -> name (fast draw by position)
        self.where = {}                  # dict: name -> position (fast find)

    def add(self, name):
        if name in self.where:
            return
        self.where[name] = len(self.names)
        self.names.append(name)

    def remove(self, name):
        hole = self.where.pop(name)      # the dict knows the position: no searching
        last = self.names.pop()          # removing the LAST item shifts nothing
        if last != name:
            self.names[hole] = last      # the last name fills the hole...
            self.where[last] = hole      # ...and the dict learns its new position

raffle = Raffle()
for name in ["Ana", "Ben", "Cho", "Dev"]:
    raffle.add(name)
print(raffle.names, raffle.where)
raffle.remove("Ben")
print("remove Ben:", raffle.names, raffle.where)
raffle.remove("Cho")
print("remove Cho:", raffle.names, raffle.where)
print("Dev in the raffle?", "Dev" in raffle.where, "| position 1:", raffle.names[1])
`,
    simpleOutput: `undo history: list or deque
print queue: deque
next deadline: heap
price range search: sorted list
raffle: no single one, try list + dict or dict + sorted list
['Ana', 'Ben', 'Cho', 'Dev'] {'Ana': 0, 'Ben': 1, 'Cho': 2, 'Dev': 3}
remove Ben: ['Ana', 'Dev', 'Cho'] {'Ana': 0, 'Cho': 2, 'Dev': 1}
remove Cho: ['Ana', 'Dev'] {'Ana': 0, 'Dev': 1}
Dev in the raffle? True | position 1: Dev`,
    codeNotes: [
      "`FAST` is the decision guide as data: each structure with the operations it does in O(log n) or better. \"sorted list\" means a plain list kept in order with `bisect`. It has no \"add\", because an insert shifts items.",
      "`choose` first looks for a single structure whose set contains every need. A print queue needs the oldest item, and only `deque` offers that. A price range search needs a sorted list.",
      "The raffle has no single match, so `choose` tries pairs and joins their sets with `|`. The pairs are only **candidates**. Every add and remove has to be done in both halves, and adding to a sorted list is slow, so `list + dict` is the better pair.",
      "`Raffle.remove` needs a trick, because removing from the middle of a list shifts items. It takes the **last** name off the list, which is cheap, and puts it into the hole. The order changes, but a raffle doesn't care about order.",
      "After removing Ben, Dev has moved from position 3 to position 1, and the dict has been updated to match. Cho was already last when it was removed, so there was no hole to fill. The `if` handles that case.",
    ],
    takeaways: [
      "Start with the operations that must be fast, not with a structure.",
      "Try a single structure first; `list` and `dict` cover most programs.",
      "When nothing covers all the needs, combine two that hold the same items.",
      "Every change must keep both halves in step, so hide them in one class.",
    ],
  },
};
