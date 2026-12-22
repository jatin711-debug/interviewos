import type { DsModule } from "./types";

/** Python source written flush-left in a raw template: backslashes stay literal and the leading newline is dropped. */
const py = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const ADVANCED_MODULE: DsModule = {
  id: "advanced",
  title: "Advanced structures & capstone",
  description: "Probabilistic and ordered structures, then a guide to choosing the right tool.",
  lessons: [
    {
      id: "skip-list",
      title: "Skip list",
      kind: "structure",
      summary: "A sorted linked list with extra express lanes on top. Coin flips decide which nodes join the upper lanes, and that alone makes search, insert and delete O(log n) on average, with no rebalancing.",
      concepts: [
        "A sorted linked list is easy to change but slow to search, because you must visit every node on the way. A skip list adds levels above it. Level 0 links every node, level 1 links about half of them, level 2 about a quarter, and so on. The upper levels are express lanes that jump over many nodes at once.",
        "To search, start at the head on the top level. Move right while the next value is still too small, and drop one level when it is not. You never move left, because everything to the left is already known to be smaller. The last node reached on each level is exactly the place where a new node would be linked in.",
        "Each new node picks its own height by flipping a coin: height 1 always, height 2 with probability 1/2, height 3 with probability 1/4. Balance comes from chance instead of from rules, so inserting never moves or rotates other nodes. It only changes the links next to the new tower.",
        "With a fair coin there are about log2(n) useful levels, and a search makes about two comparisons per level on average, so roughly 2 log2(n) comparisons in total. The expected number of links is 2 per node (1 + 1/2 + 1/4 + ...).",
        "The bounds are expected, not guaranteed. If every coin came up tails, the list would be a plain linked list with O(n) searches. The odds of a bad result shrink quickly as n grows, and they depend only on the coin, not on the order in which values are inserted."
      ],
      complexity: [
        { operation: "in / add / discard", time: "O(log n) expected, O(n) worst case", note: "the average is over the coin flips, so sorted input is no worse than shuffled input" },
        { operation: "irange(low, high)", time: "O(log n + k) expected", note: "find low, then follow level 0 for the k matches" },
        { operation: "pop (smallest value)", time: "O(log n) expected", note: "inherited from MutableSet: take the first value, then discard it" },
        { operation: "iterate in order", time: "O(n)", note: "a walk along level 0" },
        { operation: "len", time: "O(1)" }
      ],
      space: "O(n) expected: about 2 links per node with a fair coin. The worst case is O(n * MAX_LEVEL). A search allocates one entry per level.",
      code: py`
from __future__ import annotations

import random
from collections.abc import Iterable, Iterator, MutableSet
from typing import Any, Generic, TypeVar

T = TypeVar("T")

MAX_LEVEL = 32  # enough for far more items than fit in memory


class _Node:
    """A value and its tower: forward[i] is the next node on level i."""

    __slots__ = ("value", "forward")

    def __init__(self, value: Any, height: int) -> None:
        self.value = value
        self.forward: list[_Node | None] = [None] * height


class SkipList(MutableSet[T], Generic[T]):
    """A sorted set of comparable values built from linked lists stacked in levels.

    Invariant: level 0 links every node in ascending order, and each level
    above links a subset of the nodes on the level below, in the same order.
    Search, add and discard take O(log n) expected time, O(n) worst case.
    """

    __slots__ = ("_head", "_size", "_random")

    def __init__(self, items: Iterable[T] = (), rng: random.Random | None = None) -> None:
        self._head = _Node(None, 1)  # sentinel: as tall as the tallest node, holds no value
        self._size = 0
        self._random = random.Random(0) if rng is None else rng
        for item in items:
            self.add(item)

    def _random_height(self) -> int:
        """Flip a coin until it lands tails: P(height >= h) = 1 / 2**(h - 1)."""
        height = 1
        while height < MAX_LEVEL and self._random.random() < 0.5:
            height += 1
        return height

    def _predecessors(self, value: T) -> list[_Node]:
        """Return, for each level, the last node whose value is < value."""
        node = self._head
        path = [node] * len(self._head.forward)
        for level in reversed(range(len(path))):
            # Invariant: node is the head or node.value < value.
            while (after := node.forward[level]) is not None and after.value < value:
                node = after
            path[level] = node  # cannot move right any more, so drop one level
        return path

    def add(self, value: T) -> None:
        """Insert value; do nothing if it is already present."""
        path = self._predecessors(value)
        after = path[0].forward[0]
        if after is not None and after.value == value:
            return
        node = _Node(value, self._random_height())
        while len(self._head.forward) < len(node.forward):  # a new tallest tower
            self._head.forward.append(None)
            path.append(self._head)
        for level in range(len(node.forward)):
            node.forward[level] = path[level].forward[level]
            path[level].forward[level] = node
        self._size += 1

    def discard(self, value: T) -> None:
        """Remove value; do nothing if it is absent (remove() raises KeyError)."""
        path = self._predecessors(value)
        node = path[0].forward[0]
        if node is None or node.value != value:
            return
        for level, after in enumerate(node.forward):
            path[level].forward[level] = after
        while len(self._head.forward) > 1 and self._head.forward[-1] is None:
            self._head.forward.pop()  # drop levels that became empty
        self._size -= 1

    def irange(self, low: T, high: T) -> Iterator[T]:
        """Yield the values with low <= value <= high in order: O(log n + matches) expected."""
        node = self._predecessors(low)[0].forward[0]
        while node is not None and node.value <= high:
            yield node.value
            node = node.forward[0]

    def level_sizes(self) -> list[int]:
        """Count the nodes linked on each level, bottom first."""
        sizes = []
        for level in range(len(self._head.forward)):
            count, node = 0, self._head.forward[level]
            while node is not None:
                count, node = count + 1, node.forward[level]
            sizes.append(count)
        return sizes

    def __contains__(self, value: object) -> bool:
        after = self._predecessors(value)[0].forward[0]  # type: ignore[arg-type]
        return after is not None and after.value == value

    def __iter__(self) -> Iterator[T]:
        node = self._head.forward[0]
        while node is not None:
            yield node.value
            node = node.forward[0]

    def __len__(self) -> int:
        return self._size

    def __repr__(self) -> str:
        return f"SkipList({list(self)!r})"


if __name__ == "__main__":
    scores = SkipList([40, 10, 30, 20, 50, 30])
    print(scores, len(scores))
    print(30 in scores, 35 in scores, list(scores.irange(15, 40)))

    scores.discard(30)
    scores.discard(99)  # absent: no error, like set.discard
    print(scores, scores == {10, 20, 40, 50})
    print("smallest first:", scores.pop(), scores.pop(), scores)
    try:
        scores.remove(30)
    except KeyError as error:
        print("KeyError:", error)

    empty: SkipList[int] = SkipList()
    print(empty, bool(empty), 1 in empty)

    big = SkipList((n * 7919) % 10_007 for n in range(1_000))
    print("sorted:", list(big) == sorted(big), "| nodes per level:", big.level_sizes())
`,
      output: `SkipList([10, 20, 30, 40, 50]) 5
True False [20, 30, 40]
SkipList([10, 20, 40, 50]) True
smallest first: 10 20 SkipList([40, 50])
KeyError: 30
SkipList([]) False False
sorted: True | nodes per level: [1000, 515, 242, 125, 66, 30, 15, 3, 1]`,
      bestPractices: [
        "Pass the random generator in (rng) and give it a fixed default seed. Tests and demos are then repeatable, and a caller can still supply random.Random() for an unpredictable one.",
        "Inherit from collections.abc.MutableSet. Writing add, discard, __contains__, __iter__ and __len__ gives you remove, pop, ==, <=, |, & and |= for free, and == works against a built-in set, as the demo shows.",
        "One helper, _predecessors, does all the searching. add, discard, irange and `in` are a few lines each on top of it, so the comparison logic exists in one place.",
        "Use a sentinel head node that is as tall as the tallest tower. Linking or unlinking the first node then needs no special case on any level.",
        "Cap the height with MAX_LEVEL. A long run of heads is unlikely, but the cap guarantees that the loop ends and that no tower wastes memory.",
        "Give _Node __slots__. There is one node object per value, so dropping the per-instance __dict__ matters."
      ],
      pitfalls: [
        "Splicing in the wrong order. Set node.forward[level] before you change path[level].forward[level], otherwise the link to the rest of that level is lost.",
        "Unlinking on level 0 only. The removed node stays reachable from the upper lanes, and later searches walk through a node that should be gone.",
        "Forgetting to extend the path when a new tower is taller than every other one. Its new levels start at the head, so the head has to be their predecessor.",
        "Testing a linked structure with a huge chain in the browser. Freeing one node frees the next one, and in browser Python (Pyodide) a chain of a few thousand nodes can overflow the stack. This page keeps its lists at 1,000 nodes.",
        "Promising O(log n) worst case in an interview. It is O(log n) expected. If you need a hard guarantee, name a balanced tree such as an AVL or red-black tree."
      ],
      useWhen: [
        "You need sorted order, range scans and frequent inserts and deletes at the same time.",
        "An interviewer asks for an alternative to balanced trees that can be written from memory (LeetCode 1206, Design Skiplist).",
        "Many threads update one sorted structure in a language like Java or C++: a change touches only a few neighbouring links, which suits fine-grained or lock-free updates."
      ],
      inPractice: "Python has no skip list in its standard library, and a pure-Python one is rarely the best choice: following links costs far more per step than bisect on a list, so use bisect or the sortedcontainers package. Skip lists are common elsewhere. Java ships ConcurrentSkipListMap, and LevelDB keeps its in-memory table in one. The best-known example is Redis: for years a large sorted set was a skip list (order by score) paired with a hash table (score by member). Redis 8.12 moved large sorted sets to a B+ tree to save memory, so check the version before you say it in an interview.",
      challenge: {
        prompt: "Write a SkipList class for integers whose tower heights are chosen by the caller, so the checks can look at every level. SkipList(pick_height) stores a function with no arguments that returns a height of 1 or more. add(key) inserts the key and returns True, or returns False if it is already present; call pick_height() exactly once for a new key and never for a duplicate. A key of height h is linked on levels 0 to h - 1. remove(key) unlinks the key from every level and raises KeyError if it is absent. floor(key) returns the largest stored key that is <= key, or raises KeyError if there is none. level(i) returns the keys linked on level i as a list in ascending order, and [] for a level that has no keys. `key in skip` and len(skip) work as usual. add, remove, floor and `in` must take O(log n) expected time when the heights come from coin flips: the last check counts the key comparisons on 1,000 keys and allows 100 per operation on average, where a plain linked list needs several hundred.",
        hint: "Write one helper that returns, for each level from the top down, the last node whose key is < key. add links the new node after those nodes, remove links around it, and floor looks at the level 0 result and the node right after it. Start with a head node of height 1 and append None to its links whenever a taller tower arrives.",
        starter: py`
class SkipList:
    """A sorted set of integers with express lanes. pick_height() decides each tower's height."""

    def __init__(self, pick_height):
        self._pick_height = pick_height
        # TODO: a head node that can start every level

    def add(self, key):
        """Insert key and return True, or return False if it is already present."""
        raise NotImplementedError

    def remove(self, key):
        """Unlink key from every level; KeyError if it is absent."""
        raise NotImplementedError

    def floor(self, key):
        """Return the largest stored key <= key; KeyError if there is none."""
        raise NotImplementedError

    def level(self, i):
        """Return the keys linked on level i, in order ([] above the top level)."""
        raise NotImplementedError

    def __contains__(self, key):
        raise NotImplementedError

    def __len__(self):
        raise NotImplementedError
`,
        solution: py`
class _Node:
    __slots__ = ("key", "forward")

    def __init__(self, key, height):
        self.key = key
        self.forward = [None] * height


class SkipList:
    """A sorted set of integers with express lanes. pick_height() decides each tower's height."""

    def __init__(self, pick_height):
        self._pick_height = pick_height
        self._head = _Node(None, 1)  # grows to the height of the tallest tower
        self._size = 0

    def _before(self, key):
        """Return, for each level, the last node whose key is < key."""
        node = self._head
        path = [node] * len(node.forward)
        for level in reversed(range(len(path))):
            while (after := node.forward[level]) is not None and after.key < key:
                node = after
            path[level] = node
        return path

    def add(self, key):
        """Insert key and return True, or return False if it is already present."""
        path = self._before(key)
        after = path[0].forward[0]
        if after is not None and after.key == key:
            return False
        node = _Node(key, self._pick_height())
        while len(self._head.forward) < len(node.forward):
            self._head.forward.append(None)
            path.append(self._head)
        for level in range(len(node.forward)):
            node.forward[level] = path[level].forward[level]
            path[level].forward[level] = node
        self._size += 1
        return True

    def remove(self, key):
        """Unlink key from every level; KeyError if it is absent."""
        path = self._before(key)
        node = path[0].forward[0]
        if node is None or node.key != key:
            raise KeyError(key)
        for level, after in enumerate(node.forward):
            path[level].forward[level] = after
        self._size -= 1

    def floor(self, key):
        """Return the largest stored key <= key; KeyError if there is none."""
        before = self._before(key)[0]
        after = before.forward[0]
        if after is not None and after.key == key:
            return key
        if before is self._head:
            raise KeyError(key)
        return before.key

    def level(self, i):
        """Return the keys linked on level i, in order ([] above the top level)."""
        keys = []
        node = self._head.forward[i] if i < len(self._head.forward) else None
        while node is not None:
            keys.append(node.key)
            node = node.forward[i]
        return keys

    def __contains__(self, key):
        after = self._before(key)[0].forward[0]
        return after is not None and after.key == key

    def __len__(self):
        return self._size
`,
        tests: py`
import random

def build(pairs):
    """Add (key, height) pairs in the given order."""
    heights = iter([height for _, height in pairs])
    skip = SkipList(lambda: next(heights, 1))
    for key, _ in pairs:
        eq(skip.add(key), True)
    return skip

@check("each key is linked on exactly as many levels as its height")
def _():
    skip = build([(30, 1), (10, 2), (50, 1), (20, 1), (40, 3)])
    eq(skip.level(0), [10, 20, 30, 40, 50])
    eq(skip.level(1), [10, 40])
    eq(skip.level(2), [40])
    eq(skip.level(3), [])
    eq(len(skip), 5)
    eq([key in skip for key in (10, 40, 50, 35, 99)], [True, True, True, False, False])

@check("a duplicate returns False and does not call pick_height")
def _():
    calls = []
    skip = SkipList(lambda: calls.append(1) or 2)
    eq(skip.add(5), True)
    eq(skip.add(5), False)
    eq(len(calls), 1)
    eq(len(skip), 1)
    eq(skip.level(0), [5])

@check("remove unlinks a key from every level, KeyError when absent")
def _():
    skip = build([(1, 1), (2, 3), (3, 2), (4, 1)])
    skip.remove(2)
    eq([skip.level(i) for i in range(3)], [[1, 3, 4], [3], []])
    eq(len(skip), 3)
    eq(2 in skip, False)
    raises(KeyError, skip.remove, 2)
    eq(len(skip), 3)

@check("floor finds the largest key that is not bigger")
def _():
    skip = build([(20, 2), (10, 1), (40, 1)])
    eq([skip.floor(key) for key in (10, 19, 20, 39, 1000)], [10, 10, 20, 20, 40])
    raises(KeyError, skip.floor, 9)

@check("an empty list holds nothing and can be refilled")
def _():
    skip = build([(7, 2)])
    skip.remove(7)
    eq(len(skip), 0)
    eq(skip.level(0), [])
    eq(7 in skip, False)
    raises(KeyError, skip.floor, 7)
    raises(KeyError, skip.remove, 7)
    eq(skip.add(3), True)
    eq(skip.level(0), [3])

@check("1,000 keys: adds and searches need few comparisons (O(log n) expected)")
def _():
    comparisons = [0]

    class Key(int):
        """An int that counts how often it is compared."""
        __hash__ = int.__hash__

        def __lt__(self, other):
            comparisons[0] += 1
            return int(self) < int(other)

        def __le__(self, other):
            comparisons[0] += 1
            return int(self) <= int(other)

        def __gt__(self, other):
            comparisons[0] += 1
            return int(self) > int(other)

        def __ge__(self, other):
            comparisons[0] += 1
            return int(self) >= int(other)

        def __eq__(self, other):
            comparisons[0] += 1
            return int(self) == int(other)

        def __ne__(self, other):
            comparisons[0] += 1
            return int(self) != int(other)

    rng = random.Random(1)

    def pick_height():
        height = 1
        while height < 16 and rng.random() < 0.5:
            height += 1
        return height

    skip = SkipList(pick_height)
    n = 1_000
    for i in range(n):
        skip.add(Key((i * 7919) % n * 2))  # every even number below 2n, in scattered order
    average = comparisons[0] / n
    eq(average < 100, True, f"add made {average:.0f} comparisons on average, the limit is 100")
    comparisons[0] = 0
    for i in range(n):
        key = (i * 1_049) % (2 * n)
        eq(int(skip.floor(Key(key))), key - key % 2)
    average = comparisons[0] / n
    eq(average < 100, True, f"floor made {average:.0f} comparisons on average, the limit is 100")
    eq([int(key) for key in skip.level(0)], list(range(0, 2 * n, 2)))
`
      },
      practice: ["Linked List", "Trees & BST"],
      source: "https://en.wikipedia.org/wiki/Skip_list"
    },
    {
      id: "bloom-filter",
      title: "Bloom filter",
      kind: "structure",
      summary: "A tiny, approximate set. It answers \"have I seen this?\" using about 10 bits per item, whatever the size of the items. A no is always right, and a yes is wrong with a small probability that you choose in advance.",
      concepts: [
        "A Bloom filter is an array of m bits, all 0 at first, plus k hash functions. To add an item, compute its k positions and set those bits to 1. To test an item, compute the same k positions and look at the bits. The item itself is never stored.",
        "There are no false negatives. Adding an item sets all of its bits and nothing ever clears a bit, so if even one of them is 0 the item was definitely never added.",
        "There can be false positives. All k bits of an item may have been set by other items, so \"yes\" really means \"probably\". After n items a given bit is still 0 with probability about e^(-kn/m), which gives a false positive rate of about (1 - e^(-kn/m))^k.",
        "You size the filter from the number of items n and the error rate p that you can accept: m = -n * ln(p) / (ln 2)^2 bits and k = (m / n) * ln 2 hash functions. For p = 1% that is about 9.6 bits per item and 7 hashes. Each further factor of 10 in accuracy costs about 4.8 more bits per item.",
        "You do not need k different hash functions. Take one good digest, split it into two numbers a and b, and use a, a + b, a + 2b, ... (modulo m) as the positions. This is known as double hashing."
      ],
      complexity: [
        { operation: "add / in", time: "O(k)", note: "k bit operations plus hashing the item once; independent of how many items were added" },
        { operation: "union (|)", time: "O(m)", note: "m = number of bits; both filters need the same size and hashes" },
        { operation: "fill / false_positive_rate", time: "O(m)", note: "counts the bits that are 1" },
        { operation: "remove / list the items / exact len", time: "not supported", note: "bits are shared between items and the items are not stored" }
      ],
      space: "O(m) bits. At a 1% error rate that is about 1.2 bytes per item, so 1,000,000 items take about 1.2 MB.",
      code: py`
from __future__ import annotations

import math
from collections.abc import Iterable, Iterator
from hashlib import blake2b


class BloomFilter:
    """An approximate set of strings: "no" is always right, "yes" may be wrong.

    Invariant: every bit at the positions of every added item is 1, and bits
    are never cleared. So one 0 bit proves an item was never added, while all
    1s may be the combined work of other items. add and "in" take O(k) time.
    """

    __slots__ = ("_bits", "_size", "_hashes")

    def __init__(self, size: int, hashes: int) -> None:
        if size < 1 or hashes < 1:
            raise ValueError("size and hashes must be at least 1")
        self._size = size
        self._hashes = hashes
        self._bits = bytearray((size + 7) // 8)  # 8 bits per byte, rounded up

    @classmethod
    def for_capacity(cls, capacity: int, error_rate: float) -> BloomFilter:
        """Size a filter so that error_rate is met once capacity items are stored."""
        if capacity < 1 or not 0 < error_rate < 1:
            raise ValueError("need capacity >= 1 and 0 < error_rate < 1")
        size = math.ceil(-capacity * math.log(error_rate) / math.log(2) ** 2)
        hashes = max(1, round(size / capacity * math.log(2)))
        return cls(size, hashes)

    def _positions(self, item: str) -> Iterator[int]:
        """Yield the item's k bit positions, made from two halves of one digest."""
        digest = blake2b(item.encode(), digest_size=16).digest()
        first = int.from_bytes(digest[:8], "big")
        step = int.from_bytes(digest[8:], "big") | 1  # odd, so never zero
        for i in range(self._hashes):
            yield (first + i * step) % self._size

    def add(self, item: str) -> None:
        for position in self._positions(item):
            self._bits[position >> 3] |= 1 << (position & 7)

    def update(self, items: Iterable[str]) -> None:
        for item in items:
            self.add(item)

    def __contains__(self, item: str) -> bool:
        """Return False if item was definitely never added, True if it probably was."""
        return all(self._bits[p >> 3] >> (p & 7) & 1 for p in self._positions(item))

    def __or__(self, other: BloomFilter) -> BloomFilter:
        """Return the union: exactly the filter you get by adding both sets of items."""
        if not isinstance(other, BloomFilter):
            return NotImplemented
        if (self._size, self._hashes) != (other._size, other._hashes):
            raise ValueError("filters must have the same size and hashes")
        merged = BloomFilter(self._size, self._hashes)
        merged._bits[:] = bytes(a | b for a, b in zip(self._bits, other._bits))
        return merged

    @property
    def fill(self) -> float:
        """The fraction of bits that are 1."""
        return int.from_bytes(self._bits, "big").bit_count() / self._size

    @property
    def false_positive_rate(self) -> float:
        """Estimate the chance that an item never added is reported as present."""
        return self.fill**self._hashes

    def __repr__(self) -> str:
        return f"BloomFilter(size={self._size}, hashes={self._hashes}, fill={self.fill:.1%})"


if __name__ == "__main__":
    seen = BloomFilter.for_capacity(1_000, 0.01)
    print("empty:   ", seen, "user0" in seen)

    users = [f"user{n}" for n in range(1_000)]
    strangers = [f"stranger{n}" for n in range(10_000)]
    seen.update(users)
    print("full:    ", seen)
    print("missed users (false negatives):", sum(user not in seen for user in users))
    wrong = sum(name in seen for name in strangers)
    print(f"strangers let in (false positives): {wrong} of {len(strangers):,}")
    print(f"estimated rate: {seen.false_positive_rate:.2%}")

    more = BloomFilter.for_capacity(1_000, 0.01)
    more.update(f"extra{n}" for n in range(2_000))
    crowded = seen | more  # 3,000 items in a filter sized for 1,000
    wrong = sum(name in crowded for name in strangers)
    print("overfull:", crowded, f"lets in {wrong:,}")
    print("still no false negatives:", all(user in crowded for user in users))

    for rate in (0.1, 0.01, 0.001):
        print(f"1,000,000 items at {rate:.1%}:", BloomFilter.for_capacity(1_000_000, rate))
    try:
        BloomFilter.for_capacity(1_000, 0)
    except ValueError as error:
        print("error:", error)
`,
      output: `empty:    BloomFilter(size=9586, hashes=7, fill=0.0%) False
full:     BloomFilter(size=9586, hashes=7, fill=52.0%)
missed users (false negatives): 0
strangers let in (false positives): 99 of 10,000
estimated rate: 1.03%
overfull: BloomFilter(size=9586, hashes=7, fill=89.0%) lets in 4,442
still no false negatives: True
1,000,000 items at 10.0%: BloomFilter(size=4792530, hashes=3, fill=0.0%)
1,000,000 items at 1.0%: BloomFilter(size=9585059, hashes=7, fill=0.0%)
1,000,000 items at 0.1%: BloomFilter(size=14377588, hashes=10, fill=0.0%)
error: need capacity >= 1 and 0 < error_rate < 1`,
      bestPractices: [
        "Hash with hashlib, not with the built-in hash(). Python randomizes hash() of a str in every process, so a filter that is saved or sent to another machine would look at the wrong bits.",
        "Pack the bits into a bytearray: position >> 3 picks the byte and position & 7 the bit inside it. A Python list of 0s and 1s would use about 8 bytes per entry instead of 1 bit.",
        "Offer a for_capacity classmethod that takes the numbers people know (how many items, which error rate) and does the sizing formula once, in one place.",
        "Make the positions a generator and test them with all(). The lookup stops at the first 0 bit.",
        "Leave out what the structure cannot do honestly. There is no __iter__ because the items are gone, and no __len__ because adding the same item twice changes nothing, so the filter cannot count distinct items.",
        "Refuse to merge filters with different size or hashes. The bits would mean different things, and the result would silently lose items."
      ],
      pitfalls: [
        "Treating \"yes\" as certain. Confirm a yes against the real data when a wrong answer matters, and use the filter only to skip work after a no.",
        "Clearing bits to delete an item. Other items may share those bits, so they would start to be reported as absent. Use a counting Bloom filter (a small counter per position) or rebuild the filter.",
        "Adding far more items than the filter was sized for. It never fails or grows; it just says yes more and more often. In the demo, three times the planned items push the rate from 1% to 44%.",
        "Choosing more hash functions to be safe. Beyond the best k, each extra hash fills the bits faster and the error rate goes up again."
      ],
      useWhen: [
        "Most lookups are for things that are not there, and the real check is slow (a disk read, a network call).",
        "The set is too big to hold in memory, and a small rate of false alarms is acceptable.",
        "A crawler, a deduplication job or a recommendation feed asks \"have I probably seen this already?\""
      ],
      inPractice: "Storage engines are the classic users: RocksDB and Cassandra keep a Bloom filter for each table file, so most reads for a missing key never touch that file. Python has no Bloom filter in the standard library. For a set that fits in memory use a plain set, which is exact and simpler. Writing one yourself is reasonable because it is short, but use a well-mixed hash and measure the false positive rate, as the demo does.",
      challenge: {
        prompt: "Write CountingBloomFilter(size, hashes), a Bloom filter for strings that supports removal because it keeps a counter per position instead of a bit. Raise ValueError if size < 1 or hashes < 1. The attribute counters is a list of size integers, all 0 at first. Each item has exactly `hashes` positions in range(size), always the same ones for the same item (two of them may coincide). add(item) adds 1 at each of the item's positions, so sum(counters) grows by exactly `hashes`. `item in seen` is True if the counters at all of its positions are above 0. remove(item) subtracts 1 at each position; if the item is definitely not present, it raises KeyError and changes no counter. The positions must be well spread: with size 10,000, 7 hashes and 1,000 items, fewer than 80 of 2,000 other strings may be reported as present (about 16 is expected).",
        hint: "Write one method that turns an item into its list of positions, and let add, remove and __contains__ share it. hashlib.sha256(f\"{i}:{item}\".encode()).hexdigest() gives a different, well-mixed hexadecimal number for each i; int(digest, 16) % size turns it into a position. In remove, test membership before you change anything.",
        starter: py`
class CountingBloomFilter:
    """A Bloom filter with a counter per position, so items can be removed again."""

    def __init__(self, size, hashes):
        # TODO: check the arguments, then create self.counters, a list of size zeros
        raise NotImplementedError

    def _positions(self, item):
        """Return a list of hashes positions in range(size); the same item always gives the same list."""
        raise NotImplementedError

    def add(self, item):
        """Add 1 to the counter at each of the item's positions."""
        raise NotImplementedError

    def remove(self, item):
        """Undo one add. KeyError (and no change) if item is definitely not present."""
        raise NotImplementedError

    def __contains__(self, item):
        """False means definitely absent, True means probably present."""
        raise NotImplementedError
`,
        solution: py`
from hashlib import blake2b


class CountingBloomFilter:
    """A Bloom filter with a counter per position, so items can be removed again."""

    def __init__(self, size, hashes):
        if size < 1 or hashes < 1:
            raise ValueError("size and hashes must be at least 1")
        self._size = size
        self._hashes = hashes
        self.counters = [0] * size

    def _positions(self, item):
        """Return a list of hashes positions in range(size); the same item always gives the same list."""
        digest = blake2b(item.encode(), digest_size=16).digest()
        first = int.from_bytes(digest[:8], "big")
        step = int.from_bytes(digest[8:], "big") | 1
        return [(first + i * step) % self._size for i in range(self._hashes)]

    def add(self, item):
        """Add 1 to the counter at each of the item's positions."""
        for position in self._positions(item):
            self.counters[position] += 1

    def remove(self, item):
        """Undo one add. KeyError (and no change) if item is definitely not present."""
        if item not in self:
            raise KeyError(item)
        for position in self._positions(item):
            self.counters[position] -= 1

    def __contains__(self, item):
        """False means definitely absent, True means probably present."""
        return all(self.counters[position] > 0 for position in self._positions(item))
`,
        tests: py`
@check("never misses an added item, and an empty filter holds nothing")
def _():
    seen = CountingBloomFilter(5_000, 4)
    eq("user0" in seen, False)
    for n in range(500):
        seen.add(f"user{n}")
    eq([n for n in range(500) if f"user{n}" not in seen], [])

@check("each add increases the counters by exactly hashes in total")
def _():
    seen = CountingBloomFilter(200, 5)
    eq(seen.counters, [0] * 200)
    for n in range(30):
        seen.add(f"item{n}")
        eq(sum(seen.counters), 5 * (n + 1))
    eq(len(seen.counters), 200)

@check("removing some items never loses the others")
def _():
    seen = CountingBloomFilter(5_000, 4)
    for n in range(400):
        seen.add(f"user{n}")
    for n in range(0, 400, 2):
        seen.remove(f"user{n}")
    eq([n for n in range(1, 400, 2) if f"user{n}" not in seen], [])
    gone = sum(f"user{n}" not in seen for n in range(0, 400, 2))
    eq(gone > 180, True, f"only {gone} of the 200 removed items are reported absent")
    for n in range(1, 400, 2):
        seen.remove(f"user{n}")
    eq(sum(seen.counters), 0)

@check("an item added twice survives one removal")
def _():
    seen = CountingBloomFilter(1_000, 3)
    seen.add("pear")
    seen.add("pear")
    seen.remove("pear")
    eq("pear" in seen, True)
    seen.remove("pear")
    eq("pear" in seen, False)

@check("removing an absent item raises KeyError and changes nothing")
def _():
    seen = CountingBloomFilter(10_000, 7)
    raises(KeyError, seen.remove, "ghost")
    seen.add("pear")
    before = list(seen.counters)
    raises(KeyError, seen.remove, "ghost")
    eq(seen.counters, before)

@check("false positives stay rare (positions must be well spread)")
def _():
    seen = CountingBloomFilter(10_000, 7)
    for n in range(1_000):
        seen.add(f"user{n}")
    wrong = sum(f"stranger{n}" in seen for n in range(2_000))
    eq(wrong < 80, True, f"{wrong} of 2,000 strangers were let in; about 16 is expected")

@check("size or hashes below 1 raises ValueError")
def _():
    raises(ValueError, CountingBloomFilter, 0, 3)
    raises(ValueError, CountingBloomFilter, 10, 0)
`
      },
      practice: ["Arrays & Hashing", "Bit Manipulation"],
      source: "https://en.wikipedia.org/wiki/Bloom_filter"
    },
    {
      id: "sorted-list",
      title: "Sorted list (chunked)",
      kind: "structure",
      summary: "A list that stays sorted while items come and go. Cutting it into short sorted chunks means that an insert shifts a few hundred items instead of all of them. This is the idea behind the popular sortedcontainers package.",
      concepts: [
        "A plain sorted list with bisect is already good at searching: O(log n) comparisons for any lookup. Its weak spot is changing. Inserting or removing in the middle shifts every later item by one slot, which is O(n).",
        "The fix is to store many short sorted lists (chunks) instead of one long one. Joined together, the chunks are the sorted list. An insert goes into one chunk and shifts only the items in that chunk.",
        "Finding the right chunk is a binary search over the last item of each chunk, kept in a separate list called _maxes. A second binary search finds the place inside the chunk.",
        "Chunks must not grow or shrink without bound. When one passes the limit it is split into two halves. When one becomes too small it absorbs the next one. Both are rare, so their cost spreads over many operations.",
        "This is not a textbook O(log n) structure. An insert costs up to limit shifts, and finding the i-th item walks over the chunk lengths. It is fast in practice because list shifts and bisect run in C over memory that sits side by side, while a tree in pure Python follows a pointer for every step."
      ],
      complexity: [
        { operation: "in", time: "O(log n)", note: "one bisect over the chunk maximums, one inside a chunk" },
        { operation: "add / remove", time: "O(log n) comparisons + O(limit) shifts", note: "a split or merge also shifts the list of chunks: O(n / limit), but rarely" },
        { operation: "items[i] / rank", time: "O(n / limit)", note: "walks over the chunk lengths; a plain sorted list does both faster: O(1) and O(log n)" },
        { operation: "irange(low, high)", time: "O(log n + limit + k)", note: "copies slices of at most limit items, k = number of matches" },
        { operation: "build from n items", time: "O(n log n)", note: "one sort, then slicing" }
      ],
      space: "O(n): the items plus one maximum per chunk. Lookups need O(1) extra space.",
      code: py`
from __future__ import annotations

from bisect import bisect_left, bisect_right, insort
from collections.abc import Iterable, Iterator
from typing import Generic, TypeVar

T = TypeVar("T")


class SortedList(Generic[T]):
    """A list that is always sorted, stored as a list of short sorted chunks.

    Invariant: the chunks joined together are the sorted items, every chunk
    holds 1 to limit items, and _maxes[i] is the last item of _chunks[i].
    A change shifts items inside one chunk only, so add and remove cost
    O(log n) comparisons plus at most limit shifts. Splitting or dropping a
    chunk, and finding an item by index, cost O(number of chunks).
    """

    __slots__ = ("_limit", "_chunks", "_maxes", "_size")

    def __init__(self, items: Iterable[T] = (), limit: int = 1_000) -> None:
        if limit < 2:
            raise ValueError("limit must be at least 2")
        data = sorted(items)
        half = limit // 2  # half-full chunks leave room for later adds
        self._limit = limit
        self._chunks = [data[i : i + half] for i in range(0, len(data), half)]
        self._maxes = [chunk[-1] for chunk in self._chunks]
        self._size = len(data)

    def add(self, item: T) -> None:
        """Insert item after any equal items."""
        self._size += 1
        if not self._chunks:
            self._chunks.append([item])
            self._maxes.append(item)
            return
        # The first chunk whose maximum is > item, or the last chunk if there is none.
        i = min(bisect_right(self._maxes, item), len(self._chunks) - 1)
        insort(self._chunks[i], item)
        self._refresh(i)

    def remove(self, item: T) -> None:
        """Remove one occurrence of item; ValueError if it is absent, like list.remove."""
        i, j = self._locate(item)
        if i == len(self._chunks) or self._chunks[i][j] != item:
            raise ValueError(f"{item!r} is not in the list")
        del self._chunks[i][j]
        self._size -= 1
        self._refresh(i)

    def _refresh(self, i: int) -> None:
        """Restore the invariant after chunk i gained or lost one item."""
        chunk = self._chunks[i]
        if len(chunk) < self._limit // 4 and i + 1 < len(self._chunks):
            chunk += self._chunks.pop(i + 1)  # too small: absorb the next chunk
            del self._maxes[i + 1]
        if not chunk:
            del self._chunks[i], self._maxes[i]
            return
        if len(chunk) > self._limit:  # too big: split it in half
            middle = len(chunk) // 2
            self._chunks.insert(i + 1, chunk[middle:])
            self._maxes.insert(i + 1, chunk[-1])
            del chunk[middle:]
        self._maxes[i] = chunk[-1]

    def _locate(self, item: T) -> tuple[int, int]:
        """Return (chunk, offset) of the first item >= item, or (len(chunks), 0)."""
        i = bisect_left(self._maxes, item)
        return (i, bisect_left(self._chunks[i], item)) if i < len(self._chunks) else (i, 0)

    def rank(self, item: T) -> int:
        """Return how many items are < item."""
        i, j = self._locate(item)
        return sum(len(chunk) for chunk in self._chunks[:i]) + j

    def irange(self, low: T, high: T) -> Iterator[T]:
        """Yield the items with low <= item <= high in order."""
        i, j = self._locate(low)
        for k in range(i, len(self._chunks)):
            chunk = self._chunks[k]
            stop = bisect_right(chunk, high)
            yield from chunk[j:stop]
            if stop < len(chunk):
                return
            j = 0

    def __getitem__(self, index: int) -> T:
        """Return the item at index (negative counts from the end); slices are not supported."""
        if index < 0:
            index += self._size
        if not 0 <= index < self._size:
            raise IndexError("index out of range")
        for chunk in self._chunks:
            if index < len(chunk):
                return chunk[index]
            index -= len(chunk)  # skip the whole chunk
        raise AssertionError("unreachable")

    def __contains__(self, item: object) -> bool:
        i, j = self._locate(item)  # type: ignore[arg-type]
        return i < len(self._chunks) and self._chunks[i][j] == item

    def __iter__(self) -> Iterator[T]:
        for chunk in self._chunks:
            yield from chunk

    def __reversed__(self) -> Iterator[T]:
        for chunk in reversed(self._chunks):
            yield from reversed(chunk)

    def __len__(self) -> int:
        return self._size

    def __eq__(self, other: object) -> bool:
        if not isinstance(other, SortedList):
            return NotImplemented
        return len(self) == len(other) and all(a == b for a, b in zip(self, other))

    __hash__ = None  # type: ignore[assignment]  # mutable, so unhashable

    @property
    def chunk_sizes(self) -> list[int]:
        return [len(chunk) for chunk in self._chunks]

    def __repr__(self) -> str:
        return f"SortedList({list(self)!r})"


if __name__ == "__main__":
    times = SortedList([50, 20, 40, 10, 30], limit=4)
    print(times, times.chunk_sizes)
    for value in (25, 22, 27, 40):
        times.add(value)
    print(times, times.chunk_sizes)  # one chunk outgrew the limit and was split
    print("first, last, middle:", times[0], times[-1], times[len(times) // 2])
    print("below 40:", times.rank(40), "| 21 to 35:", list(times.irange(21, 35)))
    print(40 in times, 41 in times, list(reversed(times))[:3])

    times.remove(40)  # only one of the two 40s
    print(times, len(times))
    for action in (lambda: times.remove(99), lambda: times[100]):
        try:
            action()
        except (ValueError, IndexError) as error:
            print(f"{type(error).__name__}: {error}")

    empty: SortedList[int] = SortedList()
    print(empty, bool(empty), empty.rank(5), list(empty.irange(0, 9)))

    big = SortedList(range(50_000))
    for n in range(50_000):
        big.add((n * 7919) % 50_000)  # every number again, in scattered order
    print(f"{len(big):,} items in {len(big.chunk_sizes)} chunks, longest {max(big.chunk_sizes)}")
    print(big[0], big[50_000], big[-1], big.rank(25_000))
`,
      output: `SortedList([10, 20, 30, 40, 50]) [2, 2, 1]
SortedList([10, 20, 22, 25, 27, 30, 40, 40, 50]) [2, 2, 3, 2]
first, last, middle: 10 50 27
below 40: 6 | 21 to 35: [22, 25, 27, 30]
True False [50, 40, 40]
SortedList([10, 20, 22, 25, 27, 30, 40, 50]) 8
ValueError: 99 is not in the list
IndexError: index out of range
SortedList([]) False 0 []
100,000 items in 101 chunks, longest 1000
0 25000 49999 50000`,
      bestPractices: [
        "Let bisect and insort do the searching and shifting. They are written in C, which is the whole reason why this layout beats a hand-written tree in Python.",
        "Repair the structure in one place. add and remove each change one chunk and then call _refresh, which merges, splits and updates _maxes, so the invariant cannot be forgotten on one path.",
        "Keep _maxes as its own list instead of reading chunk[-1] from every chunk. bisect needs a real sequence, and building that list on every call would cost O(n / limit).",
        "Fill chunks only half way when building. A chunk that starts full would be split by its first insert.",
        "Raise what list raises: ValueError from remove for a missing item and IndexError from [] for a bad index.",
        "Do not inherit from collections.abc.Sequence here. Its free index() and count() would work, but index() calls self[i] for one position after another, and each call walks over the chunks. rank() gives the position with binary search instead."
      ],
      pitfalls: [
        "Forgetting to update the maximum after a change. When the last item of a chunk is added or removed and _maxes is stale, later searches go to the wrong chunk.",
        "Leaving an empty chunk behind. chunk[-1] then raises IndexError on some later, unrelated call.",
        "Changing an item after adding it, for example an object whose sort key changes. The list is no longer sorted and searches quietly fail. Remove it, change it, add it again.",
        "Claiming O(log n) inserts. The comparisons are O(log n), but the shifts depend on the chunk size. With a fixed limit, the number of chunks also grows with n."
      ],
      useWhen: [
        "You need the smallest, the largest, the k-th item, or a range of values while data keeps arriving and leaving.",
        "A sliding window needs its median or another percentile at every step.",
        "You would reach for TreeMap in Java or std::map in C++, but you are writing Python."
      ],
      inPractice: "Install sortedcontainers and use SortedList, SortedDict or SortedSet. It is pure Python, uses a default load of 1,000 (a chunk is split when it passes 2,000 items) and adds an index over the chunk lengths that speeds up items[i]. Without the package, bisect.insort on a plain list is fine up to tens of thousands of items. In one test on CPython 3.13 with random numbers, an insort took about 1 microsecond at 10,000 items, 10 at 100,000 and 190 at 1,000,000, while the class above stayed under 3. If you only ever need the smallest item, use heapq. Write the chunked version yourself when you cannot install packages.",
      challenge: {
        prompt: "Write SortedMap(limit=1000), a dict that can also be read in key order. Keep the values in a dict and the keys in sorted chunks. SortedMap raises ValueError if limit < 2. put(key, value) stores or replaces a value. get(key, default=None) works like dict.get. delete(key) removes a key and raises KeyError if it is absent. key_at(index) returns the key at that position in sorted order (0 is the smallest) and raises IndexError unless 0 <= index < len. items(low, high) returns a list of the (key, value) pairs with low <= key <= high in key order. chunks() returns the chunks as a list of lists of keys: joined together they are all the keys in ascending order, and after every operation each chunk holds between 1 and limit keys (an empty map has no chunks). len(table) is the number of keys. Speed matters: the last check does 40,000 puts, each followed by two key_at calls, so sorting the keys on demand is too slow.",
        hint: "Only a new key touches the chunks: bisect_left over the list of chunk maximums finds the chunk (use the last one if the key is bigger than everything), insort puts the key in, and a chunk longer than limit is cut in half. delete removes the key from the dict first, which raises KeyError for you, and drops a chunk that became empty. key_at subtracts chunk lengths until the index falls inside a chunk.",
        starter: py`
from bisect import bisect_left, bisect_right, insort


class SortedMap:
    """A dict whose keys can also be read in sorted order, kept in chunks of at most limit keys."""

    def __init__(self, limit=1_000):
        self._limit = limit
        self._values = {}   # key -> value
        self._chunks = []   # sorted lists of keys, none empty, none longer than limit
        # TODO: check limit, and remember the largest key of each chunk

    def put(self, key, value):
        """Store value under key. Replacing a value must not touch the chunks."""
        raise NotImplementedError

    def get(self, key, default=None):
        raise NotImplementedError

    def delete(self, key):
        """Remove key; KeyError if it is absent."""
        raise NotImplementedError

    def key_at(self, index):
        """Return the key at position index (0 = smallest); IndexError outside 0..len-1."""
        raise NotImplementedError

    def items(self, low, high):
        """Return the (key, value) pairs with low <= key <= high as a list, in key order."""
        raise NotImplementedError

    def chunks(self):
        """Return a copy of the chunks: a list of lists of keys."""
        return [list(chunk) for chunk in self._chunks]

    def __len__(self):
        return len(self._values)
`,
        solution: py`
from bisect import bisect_left, bisect_right, insort


class SortedMap:
    """A dict whose keys can also be read in sorted order, kept in chunks of at most limit keys."""

    def __init__(self, limit=1_000):
        if limit < 2:
            raise ValueError("limit must be at least 2")
        self._limit = limit
        self._values = {}   # key -> value
        self._chunks = []   # sorted lists of keys, none empty, none longer than limit
        self._maxes = []    # _maxes[i] is the last key of _chunks[i]

    def put(self, key, value):
        """Store value under key. Replacing a value must not touch the chunks."""
        if key not in self._values:
            self._insert(key)
        self._values[key] = value

    def _insert(self, key):
        if not self._chunks:
            self._chunks.append([key])
            self._maxes.append(key)
            return
        i = min(bisect_left(self._maxes, key), len(self._chunks) - 1)
        chunk = self._chunks[i]
        insort(chunk, key)
        if len(chunk) > self._limit:
            middle = len(chunk) // 2
            self._chunks.insert(i + 1, chunk[middle:])
            self._maxes.insert(i + 1, chunk[-1])
            del chunk[middle:]
        self._maxes[i] = chunk[-1]

    def get(self, key, default=None):
        return self._values.get(key, default)

    def delete(self, key):
        """Remove key; KeyError if it is absent."""
        del self._values[key]  # raises KeyError before the chunks are touched
        i = bisect_left(self._maxes, key)
        chunk = self._chunks[i]
        del chunk[bisect_left(chunk, key)]
        if chunk:
            self._maxes[i] = chunk[-1]
        else:
            del self._chunks[i], self._maxes[i]

    def key_at(self, index):
        """Return the key at position index (0 = smallest); IndexError outside 0..len-1."""
        if index < 0:
            raise IndexError("index out of range")
        for chunk in self._chunks:
            if index < len(chunk):
                return chunk[index]
            index -= len(chunk)
        raise IndexError("index out of range")

    def items(self, low, high):
        """Return the (key, value) pairs with low <= key <= high as a list, in key order."""
        pairs = []
        for chunk in self._chunks[bisect_left(self._maxes, low):]:
            for key in chunk[bisect_left(chunk, low):bisect_right(chunk, high)]:
                pairs.append((key, self._values[key]))
            if chunk[-1] > high:
                break
        return pairs

    def chunks(self):
        """Return a copy of the chunks: a list of lists of keys."""
        return [list(chunk) for chunk in self._chunks]

    def __len__(self):
        return len(self._values)
`,
        tests: py`
from bisect import bisect_left, insort

def check_chunks(table, limit, keys):
    """The chunks must be non-empty, at most limit long, and join up to the sorted keys."""
    chunks = table.chunks()
    eq([len(chunk) for chunk in chunks if not 1 <= len(chunk) <= limit], [])
    eq([key for chunk in chunks for key in chunk], keys)

@check("put, get and replace work like a dict")
def _():
    table = SortedMap(limit=4)
    for key in (30, 10, 20):
        table.put(key, str(key))
    eq([table.get(key) for key in (10, 20, 30)], ["10", "20", "30"])
    eq(table.get(99), None)
    eq(table.get(99, "none"), "none")
    table.put(20, "new")
    eq(table.get(20), "new")
    eq(len(table), 3)
    eq(table.chunks(), [[10, 20, 30]])

@check("keys stay sorted in chunks of 1 to limit keys")
def _():
    table = SortedMap(limit=4)
    keys = []
    for n in range(60):
        key = (n * 23) % 60
        table.put(key, -key)
        insort(keys, key)
        check_chunks(table, 4, keys)
    for n in range(60):
        key = (n * 37) % 60
        table.delete(key)
        keys.remove(key)
        check_chunks(table, 4, keys)
    eq(len(table), 0)
    table.put(5, 5)
    check_chunks(table, 4, [5])

@check("items returns an inclusive range of pairs in key order")
def _():
    table = SortedMap(limit=2)
    for key in (50, 20, 40, 10, 30):
        table.put(key, key // 10)
    eq(table.items(20, 40), [(20, 2), (30, 3), (40, 4)])
    eq(table.items(11, 29), [(20, 2)])
    eq(table.items(0, 100), [(10, 1), (20, 2), (30, 3), (40, 4), (50, 5)])
    eq(table.items(41, 49), [])
    eq(table.items(60, 70), [])
    eq(SortedMap().items(0, 9), [])

@check("key_at finds the key at a position, IndexError outside")
def _():
    table = SortedMap(limit=3)
    for key in (70, 10, 60, 20, 50, 30, 40):
        table.put(key, None)
    eq([table.key_at(i) for i in range(7)], [10, 20, 30, 40, 50, 60, 70])
    raises(IndexError, table.key_at, 7)
    raises(IndexError, table.key_at, -1)
    raises(IndexError, SortedMap().key_at, 0)

@check("deleting an absent key raises KeyError, limit below 2 raises ValueError")
def _():
    table = SortedMap(limit=4)
    table.put(1, "one")
    raises(KeyError, table.delete, 2)
    eq(table.items(0, 9), [(1, "one")])
    raises(ValueError, SortedMap, 1)

@check("40,000 puts mixed with 40,000 key_at calls are fast")
def _():
    table = SortedMap(limit=1_000)
    n = 40_000
    for i in range(n):
        table.put((i * 7919) % n, i)
        smallest = table.key_at(0)
        largest = table.key_at(i)
        if i % 1_000 == 0:
            eq(smallest, 0)
            eq(largest >= i, True)
    eq([table.key_at(i) for i in range(0, n, 997)], list(range(0, n, 997)))
    eq(len(table), n)
`
      },
      practice: ["Binary Search", "Sorting", "Heaps & Priority Queues"],
      source: "https://grantjenks.com/docs/sortedcontainers/implementation.html"
    },
    {
      id: "choosing-structures",
      title: "Choosing the right structure",
      kind: "concept",
      summary: "The capstone of the course. Start from the operations that must be fast, let them pick the structure, and when no single one covers them all, combine two and keep them in step.",
      concepts: [
        "Work backwards from the operations. Write down everything the program does with the data, how often, and on how many items. The frequent operations must be fast, and the rare ones may be slow. The structure follows from that list, not the other way round.",
        "Each structure is fast because of one promise. A list keeps positions, a dict finds a key by hashing, a heap keeps only the smallest item ready, a sorted list keeps everything in order. Every promise has a price: a dict knows nothing about order, and a heap cannot find an arbitrary item.",
        "A short guide. Look up by key: dict or set. Last in, first out: list. First in, first out: deque. Repeatedly take the smallest: heapq. Ranges, ranks and neighbours: sorted list. Prefixes of words: trie. Are two things connected: union-find. Range sums with updates: Fenwick or segment tree. \"Probably seen before\" in little memory: Bloom filter.",
        "If the list needs two promises, use two structures that hold the same items. An LRU cache is a dict plus a linked list. A leaderboard is a dict plus a sorted list. A queue with cancellation is a dict plus a heap. One finds the item, the other keeps the order.",
        "The invariant of a combination is that both halves describe the same data. Every method that changes one half must update the other, or leave it stale on purpose and check for that later (lazy deletion). Pick one half as the source of truth."
      ],
      complexity: [
        { operation: "find, add or remove by key", time: "dict / set: O(1) expected", note: "no order: smallest or a range means a full scan" },
        { operation: "add at the end, read by position", time: "list: O(1) (append is amortized)", note: "insert or pop at the front is O(n)" },
        { operation: "add and take at both ends", time: "deque: O(1)", note: "reading the middle is O(n)" },
        { operation: "add, take the smallest", time: "heapq: O(log n)", note: "peek is O(1); finding or removing any other item is O(n)" },
        { operation: "range, rank, neighbour", time: "sorted list + bisect: O(log n)", note: "each insert shifts O(n) items; use chunks (previous lesson) when it is large" },
        { operation: "Leaderboard.set_score / rank", time: "O(n) shift / O(log n)", note: "dict + sorted list" },
        { operation: "DeadlineQueue.schedule / cancel / pop", time: "O(log n) / O(1) / O(log n) amortized", note: "dict + heap; the log is over all entries in the heap, stale ones included" }
      ],
      space: "O(n) per structure, so a combination of two stores every item twice (as references, not copies). DeadlineQueue also keeps stale entries until they reach the top of the heap.",
      code: py`
from __future__ import annotations

import heapq
from bisect import bisect_left, insort
from collections.abc import Hashable, Iterator
from itertools import count


class Leaderboard:
    """Players ranked by score, highest first; ties are ordered by name.

    Combines a dict (player -> score: find anyone in O(1)) with a sorted list
    (who is first, who is next). Invariant: _order holds exactly one entry
    (-score, player) for every item of _scores.
    """

    __slots__ = ("_scores", "_order")

    def __init__(self) -> None:
        self._scores: dict[str, int] = {}
        self._order: list[tuple[int, str]] = []  # negated scores put the best first

    def set_score(self, player: str, score: int) -> None:
        """Add a player or replace a score: O(log n) comparisons plus an O(n) shift."""
        if player in self._scores:
            self.remove(player)
        self._scores[player] = score
        insort(self._order, (-score, player))

    def remove(self, player: str) -> None:
        score = self._scores.pop(player)  # KeyError if absent, before anything changed
        del self._order[bisect_left(self._order, (-score, player))]

    def rank(self, player: str) -> int:
        """Return the 1-based rank in O(log n); KeyError if the player is absent."""
        return bisect_left(self._order, (-self._scores[player], player)) + 1

    def top(self, k: int) -> list[tuple[str, int]]:
        """Return the best k (player, score) pairs in O(k)."""
        return [(player, -negated) for negated, player in self._order[:k]]

    def __contains__(self, player: object) -> bool:
        return player in self._scores

    def __len__(self) -> int:
        return len(self._scores)

    def __iter__(self) -> Iterator[str]:
        """Yield the players from first to last place."""
        return (player for _, player in self._order)


class DeadlineQueue:
    """Tasks served by earliest deadline, which can be moved or cancelled.

    Combines a heap (earliest deadline first) with a dict (task -> its current
    heap entry). A heap cannot find or remove an arbitrary task quickly, so
    cancel only forgets the entry in the dict and pop skips entries that the
    dict no longer points at. This is called lazy deletion.
    """

    __slots__ = ("_heap", "_current", "_sequence")

    def __init__(self) -> None:
        self._heap: list[tuple[int, int, Hashable]] = []
        self._current: dict[Hashable, tuple[int, int, Hashable]] = {}
        self._sequence = count()  # breaks ties, so tasks are never compared

    def schedule(self, task: Hashable, deadline: int) -> None:
        """Add a task or move its deadline: O(log n). The old entry becomes stale."""
        entry = (deadline, next(self._sequence), task)
        self._current[task] = entry
        heapq.heappush(self._heap, entry)

    def cancel(self, task: Hashable) -> None:
        """Forget a task in O(1); KeyError if it is absent."""
        del self._current[task]

    def pop(self) -> tuple[Hashable, int]:
        """Remove and return (task, deadline) for the earliest deadline: O(log n) amortized."""
        while self._heap:
            entry = heapq.heappop(self._heap)
            deadline, _, task = entry
            if self._current.get(task) is entry:  # otherwise the entry is stale
                del self._current[task]
                return task, deadline
        raise IndexError("pop from empty queue")

    def __contains__(self, task: object) -> bool:
        return task in self._current

    def __len__(self) -> int:
        return len(self._current)  # not len(_heap), which also counts stale entries


if __name__ == "__main__":
    board = Leaderboard()
    for player, score in [("ana", 50), ("ben", 70), ("cho", 60), ("dev", 60)]:
        board.set_score(player, score)
    print(board.top(3))
    board.set_score("ana", 90)  # replaces the old entry in both structures
    print(list(board), "ana is", board.rank("ana"), "| dev is", board.rank("dev"))
    board.remove("ben")
    print(board.top(10), len(board), "ben" in board)
    try:
        board.rank("ben")
    except KeyError as error:
        print("KeyError:", error)

    queue = DeadlineQueue()
    for task, deadline in [("report", 30), ("email", 10), ("backup", 20), ("invoice", 20)]:
        queue.schedule(task, deadline)
    queue.schedule("report", 5)  # moved earlier: its old entry stays in the heap
    queue.cancel("email")
    print(len(queue), "waiting,", "email" in queue)
    while queue:
        print(queue.pop(), end=" ")
    print()
    try:
        queue.pop()
    except IndexError as error:
        print("IndexError:", error)
`,
      output: `[('ben', 70), ('cho', 60), ('dev', 60)]
['ana', 'ben', 'cho', 'dev'] ana is 1 | dev is 4
[('ana', 90), ('cho', 60), ('dev', 60)] 3 False
KeyError: 'ben'
3 waiting, False
('report', 5) ('backup', 20) ('invoice', 20) 
IndexError: pop from empty queue`,
      bestPractices: [
        "State the invariant that ties the two structures together in the class docstring. For Leaderboard it is one entry in _order for every item of _scores, and every method can be checked against that sentence.",
        "Hide the combination behind a class. Callers use set_score and rank and cannot update one half and forget the other.",
        "Store what the other half needs. The dict holds the score, so remove can rebuild the exact tuple (-score, player) and find it with bisect instead of scanning.",
        "Negate the score to sort the best first while ties stay in name order. sort(reverse=True) would reverse the names as well, and heapq is a min-heap, so the same trick turns it into a max-heap.",
        "Put a sequence number from itertools.count in heap entries. Two tasks with the same deadline are then served in the order they were scheduled, and Python never has to compare the tasks themselves.",
        "Use lazy deletion instead of searching a heap. cancel is a dict delete, and pop recognizes a stale entry because the dict no longer points at it."
      ],
      pitfalls: [
        "Updating only one half. If a score changes in the dict but the old entry stays in the sorted list, the player shows up twice and rank is wrong.",
        "Reporting len(heap) as the number of tasks when deletion is lazy. The heap still holds cancelled entries, so count the dict.",
        "Letting stale entries pile up. Rescheduling the same few tasks forever without popping makes the heap grow without limit. Rebuild it from the dict when more than half of it is stale.",
        "Building a clever combination for a hundred items. A scan of a short list takes microseconds, so start simple and measure before you add a second structure.",
        "Calling `x in some_list` or min(some_list) inside a loop. Each call is a hidden O(n) scan and turns the loop into O(n^2)."
      ],
      useWhen: [
        "A design question lists several operations and a target cost for each one (LRU cache, insert / delete / get random, stock price tracker).",
        "Your solution is correct but too slow, and one line in the loop scans the whole collection.",
        "You catch yourself keeping a sorted list and also searching it for a name, or keeping a dict and also asking for its smallest value."
      ],
      inPractice: "Start with list and dict, which cover most programs, and move to deque, heapq, bisect or set when an operation demands it. For ordered data that changes a lot, use sortedcontainers. When the data outgrows one process, the same thinking applies to databases: a primary key index finds a row by key, a second index on another column keeps an order, and the database keeps both in step on every write. The heapq documentation describes the heap plus dict recipe used here under \"Priority Queue Implementation Notes\".",
      challenge: {
        prompt: "Write SensorLog, which stores sensor readings and answers questions about them at any moment. No single structure is fast enough for all of its methods, so combine two or more. record(time, value) stores a reading; both arguments are integers. Readings may arrive in any order, and a second reading for the same time replaces the first (a correction). at(time) returns the value for that time and raises KeyError if there is none. latest() returns the value with the largest time. lowest() and highest() return the smallest and largest value among the current readings, so values that were replaced no longer count. latest, lowest and highest raise ValueError when the log is empty. len(log) is the number of different times. The last check makes 120,000 records with a query after each one, so no method may scan all the readings.",
        hint: "A dict time -> value is the source of truth. Add a min-heap of (value, time) and a second one of (-value, time), and push to both on every record. A correction leaves an old entry in the heaps. Do not search for it: in lowest and highest, look at the top entry, and while the dict has a different value for that time, pop it. For latest, remember the largest time so far.",
        starter: py`
import heapq


class SensorLog:
    """Readings by time, with fast access to the latest, lowest and highest reading."""

    def __init__(self):
        self._readings = {}  # time -> value: the only place that is always right
        # TODO: which extra structures answer lowest() and highest() without a scan?

    def record(self, time, value):
        """Store value for time, replacing an earlier reading for the same time."""
        raise NotImplementedError

    def at(self, time):
        """Return the value recorded for time; KeyError if there is none."""
        raise NotImplementedError

    def latest(self):
        """Return the value with the largest time; ValueError if the log is empty."""
        raise NotImplementedError

    def lowest(self):
        """Return the smallest current value; ValueError if the log is empty."""
        raise NotImplementedError

    def highest(self):
        """Return the largest current value; ValueError if the log is empty."""
        raise NotImplementedError

    def __len__(self):
        """Return the number of different times."""
        raise NotImplementedError
`,
        solution: py`
import heapq


class SensorLog:
    """Readings by time, with fast access to the latest, lowest and highest reading."""

    def __init__(self):
        self._readings = {}   # time -> value: the only place that is always right
        self._low = []        # min-heap of (value, time), may hold stale entries
        self._high = []       # min-heap of (-value, time), may hold stale entries
        self._last_time = None

    def record(self, time, value):
        """Store value for time, replacing an earlier reading for the same time."""
        self._readings[time] = value
        heapq.heappush(self._low, (value, time))
        heapq.heappush(self._high, (-value, time))
        if self._last_time is None or time > self._last_time:
            self._last_time = time

    def at(self, time):
        """Return the value recorded for time; KeyError if there is none."""
        return self._readings[time]

    def latest(self):
        """Return the value with the largest time; ValueError if the log is empty."""
        self._require_data()
        return self._readings[self._last_time]

    def lowest(self):
        """Return the smallest current value; ValueError if the log is empty."""
        self._require_data()
        while self._readings[self._low[0][1]] != self._low[0][0]:
            heapq.heappop(self._low)  # stale: this time has been corrected since
        return self._low[0][0]

    def highest(self):
        """Return the largest current value; ValueError if the log is empty."""
        self._require_data()
        while self._readings[self._high[0][1]] != -self._high[0][0]:
            heapq.heappop(self._high)
        return -self._high[0][0]

    def _require_data(self):
        if not self._readings:
            raise ValueError("the log is empty")

    def __len__(self):
        """Return the number of different times."""
        return len(self._readings)
`,
        tests: py`
@check("tracks latest, lowest and highest")
def _():
    log = SensorLog()
    for time, value in ((1, 20), (2, 25), (3, 18)):
        log.record(time, value)
    eq([log.latest(), log.lowest(), log.highest()], [18, 18, 25])
    eq([log.at(1), log.at(2)], [20, 25])
    eq(len(log), 3)

@check("readings may arrive out of order")
def _():
    log = SensorLog()
    log.record(10, 5)
    log.record(4, 9)
    log.record(7, 1)
    eq([log.latest(), log.lowest(), log.highest()], [5, 1, 9])
    log.record(11, 6)
    eq(log.latest(), 6)

@check("a correction replaces the old reading everywhere")
def _():
    log = SensorLog()
    log.record(1, 20)
    log.record(2, 99)
    log.record(3, 30)
    log.record(2, 25)
    eq([log.lowest(), log.highest(), log.at(2), len(log)], [20, 30, 25, 3])
    log.record(1, 40)
    eq([log.lowest(), log.highest()], [25, 40])
    log.record(3, -7)
    eq([log.latest(), log.lowest(), log.highest()], [-7, -7, 40])

@check("corrections back and forth, and equal readings, are handled")
def _():
    log = SensorLog()
    log.record(1, 50)
    log.record(2, 50)
    log.record(1, 10)
    eq([log.lowest(), log.highest()], [10, 50])
    log.record(1, 50)
    eq([log.lowest(), log.highest()], [50, 50])
    log.record(2, 10)
    log.record(1, 10)
    eq([log.lowest(), log.highest(), len(log)], [10, 10, 2])

@check("an empty log raises ValueError, an unknown time raises KeyError")
def _():
    log = SensorLog()
    eq(len(log), 0)
    raises(ValueError, log.latest)
    raises(ValueError, log.lowest)
    raises(ValueError, log.highest)
    raises(KeyError, log.at, 1)
    log.record(1, 0)
    eq([log.latest(), log.lowest(), log.highest()], [0, 0, 0])

@check("60,000 records with a query after each one are fast (no scans)")
def _():
    log = SensorLog()
    n = 60_000
    low, high = [], []
    for i in range(n):
        log.record((i * 7919) % n, i)
        low.append(log.lowest())
        high.append(log.highest())
    eq(low == [0] * n, True)
    eq(high == list(range(n)), True)
    for time in range(n - 1, -1, -1):
        log.record(time, 5)  # correct every reading
        log.highest()
    eq([log.latest(), log.lowest(), log.highest(), len(log)], [5, 5, 5, n])
`
      },
      practice: ["Heaps & Priority Queues", "Arrays & Hashing", "Linked List"],
      source: "https://docs.python.org/3/library/heapq.html#priority-queue-implementation-notes"
    }
  ],
};
