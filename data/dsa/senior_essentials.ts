import { makeProblem, type CoreSpec } from "./core";
import type { DSAProblem } from "./types";

// 35 high-yield SDE-2 / Senior (4+ YoE) interview problems filling thin core categories
// and adding design-flavored DSA classics. Every solution is verified against its test suite.

const arrayAndAlgoSpecs: CoreSpec[] = [
  // ── Sliding Window (+4) ──────────────────────────────────────────────
  {
    id: "dsa-sr-subarray-product-lt-k",
    title: "Subarray Product Less Than K",
    category: "Sliding Window",
    difficulty: "Medium",
    level: 3,
    description:
      "Given an array of positive integers `nums` and an integer `k`, return the number of contiguous subarrays where the product of all elements in the subarray is strictly less than `k`.",
    constraints: ["1 <= len(nums) <= 30000", "1 <= nums[i] <= 1000", "0 <= k <= 10^6"],
    method: "numSubarrayProductLessThanK",
    signature: "nums: list[int], k: int",
    intuition:
      "Because all numbers are positive, multiplying grows the product monotonically. Once `[left, right]` has product `< k`, EVERY subarray ending at `right` with start in `[left, right]` is valid — that adds `right - left + 1` subarrays in O(1).",
    triggers: [
      "Count contiguous subarrays with product/sum bound",
      "Strictly positive integers guarantee sliding-window monotonicity",
      "Adding `right - left + 1` counts all valid subarrays ending at `right`",
    ],
    pitfalls: [
      "Return 0 immediately when `k <= 1` (since every element is >= 1, no non-empty product can be < 1).",
      "Do not double-count by looping inside the window; `right - left + 1` already counts every valid suffix.",
    ],
    time: "O(n)",
    space: "O(1)",
    solution: `class Solution:
    def numSubarrayProductLessThanK(self, nums: list[int], k: int) -> int:
        if k <= 1:
            return 0
        prod = 1
        left = 0
        count = 0
        for right, num in enumerate(nums):
            prod *= num
            while prod >= k:
                prod //= nums[left]
                left += 1
            count += right - left + 1
        return count
`,
    cases: [
      { args: [[10, 5, 2, 6], 100], expected: 8 },
      { args: [[1, 2, 3], 0], expected: 0 },
      { args: [[1, 1, 1], 1], expected: 0 },
      { args: [[1, 1, 1], 2], expected: 6 },
      { args: [[5], 10], expected: 1 },
    ],
  },
  {
    id: "dsa-sr-min-size-subarray",
    title: "Minimum Size Subarray Sum",
    category: "Sliding Window",
    difficulty: "Medium",
    level: 3,
    description:
      "Given an array of positive integers `nums` and a positive integer `target`, return the minimal length of a contiguous subarray whose sum is greater than or equal to `target`. Return `0` if no such subarray exists.",
    constraints: ["1 <= target <= 10^9", "1 <= len(nums) <= 10^5", "1 <= nums[i] <= 10^4"],
    method: "minSubArrayLen",
    signature: "target: int, nums: list[int]",
    intuition:
      "Variable-size shrinking window: expand `right` to reach `>= target`, then shrink `left` WHILE the window stays valid, recording the shortest valid length before popping `nums[left]`.",
    triggers: [
      "Shortest contiguous subarray with sum >= target",
      "All values strictly positive → monotonic window sum",
      "Contrast with negative numbers, which would require Prefix Sums + Monotonic Deque",
    ],
    pitfalls: [
      "Update `best` INSIDE the `while window_sum >= target` loop, not outside.",
      "Return `0` rather than `inf` when no subarray reaches `target`.",
    ],
    time: "O(n)",
    space: "O(1)",
    solution: `class Solution:
    def minSubArrayLen(self, target: int, nums: list[int]) -> int:
        left = 0
        total = 0
        best = float("inf")
        for right, num in enumerate(nums):
            total += num
            while total >= target:
                best = min(best, right - left + 1)
                total -= nums[left]
                left += 1
        return 0 if best == float("inf") else int(best)
`,
    cases: [
      { args: [7, [2, 3, 1, 2, 4, 3]], expected: 2 },
      { args: [4, [1, 4, 4]], expected: 1 },
      { args: [11, [1, 1, 1, 1, 1, 1, 1, 1]], expected: 0 },
      { args: [15, [1, 2, 3, 4, 5]], expected: 5 },
    ],
  },
  {
    id: "dsa-sr-at-most-k-distinct",
    title: "Longest Substring with At Most K Distinct Characters",
    category: "Sliding Window",
    difficulty: "Medium",
    level: 4,
    description:
      "Given a string `s` and an integer `k`, return the length of the longest substring of `s` that contains at most `k` distinct characters.",
    constraints: ["1 <= len(s) <= 5 * 10^4", "0 <= k <= 50"],
    method: "lengthOfLongestSubstringKDistinct",
    signature: "s: str, k: int",
    intuition:
      "Track character frequencies inside `[left, right]`. Whenever `len(counts) > k`, decrement `s[left]`, delete the key when its count hits 0, and advance `left`.",
    triggers: [
      "Longest substring/subarray with at most K distinct items (same family as Fruit Into Baskets where K=2)",
      "Frequency map size directly measures distinct characters in the window",
    ],
    pitfalls: [
      "Delete keys from the frequency dict when their count drops to 0 so `len(counts)` stays accurate.",
      "Handle `k == 0` cleanly (answer is 0).",
    ],
    time: "O(n)",
    space: "O(k)",
    solution: `class Solution:
    def lengthOfLongestSubstringKDistinct(self, s: str, k: int) -> int:
        if k == 0:
            return 0
        counts = {}
        left = 0
        best = 0
        for right, ch in enumerate(s):
            counts[ch] = counts.get(ch, 0) + 1
            while len(counts) > k:
                out = s[left]
                counts[out] -= 1
                if counts[out] == 0:
                    del counts[out]
                left += 1
            best = max(best, right - left + 1)
        return best
`,
    cases: [
      { args: ["eceba", 2], expected: 3 },
      { args: ["aa", 1], expected: 2 },
      { args: ["abaccc", 2], expected: 4 },
      { args: ["abc", 0], expected: 0 },
      { args: ["a", 5], expected: 1 },
    ],
  },
  {
    id: "dsa-sr-max-consecutive-ones-iii",
    title: "Max Consecutive Ones III",
    category: "Sliding Window",
    difficulty: "Medium",
    level: 4,
    description:
      "Given a binary array `nums` and an integer `k`, return the maximum number of consecutive `1`s in the array if you can flip at most `k` `0`s.",
    constraints: ["1 <= len(nums) <= 10^5", "nums[i] is 0 or 1", "0 <= k <= len(nums)"],
    method: "longestOnes",
    signature: "nums: list[int], k: int",
    intuition:
      "Reframe 'flip at most k zeros' as 'longest contiguous subarray containing at most k zeros'. Count zeros in `[left, right]` and shrink `left` whenever `zeros > k`.",
    triggers: [
      "Longest contiguous run with at most K exceptions/replacements",
      "Simple scalar counter (`zeros`) tracks validity in O(1) space",
    ],
    pitfalls: [
      "Remember to decrement `zeros` only when `nums[left] == 0` while shrinking.",
      "Handle `k == 0` (plain longest run of ones).",
    ],
    time: "O(n)",
    space: "O(1)",
    solution: `class Solution:
    def longestOnes(self, nums: list[int], k: int) -> int:
        left = 0
        zeros = 0
        best = 0
        for right, val in enumerate(nums):
            if val == 0:
                zeros += 1
            while zeros > k:
                if nums[left] == 0:
                    zeros -= 1
                left += 1
            best = max(best, right - left + 1)
        return best
`,
    cases: [
      { args: [[1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0], 2], expected: 6 },
      { args: [[0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1], 3], expected: 10 },
      { args: [[0, 0, 0], 0], expected: 0 },
      { args: [[1, 0, 1], 2], expected: 3 },
    ],
  },

  // ── Two Pointers (+3) ────────────────────────────────────────────────
  {
    id: "dsa-sr-boats-save-people",
    title: "Boats to Save People",
    category: "Two Pointers",
    difficulty: "Medium",
    level: 3,
    description:
      "You are given an array `people` where `people[i]` is the weight of the `i`-th person, and an infinite number of boats each carrying at most `limit` weight and at most **two** people. Return the minimum number of boats needed.",
    constraints: ["1 <= len(people) <= 5 * 10^4", "1 <= people[i] <= limit <= 3 * 10^4"],
    method: "numRescueBoats",
    signature: "people: list[int], limit: int",
    intuition:
      "Sort weights ascending. Always put the heaviest remaining person in a boat; pair them with the lightest remaining person if both fit within `limit`.",
    triggers: [
      "Pair at most two elements under a capacity limit",
      "Sorting unlocks greedy opposing two pointers (`left` lightest, `right` heaviest)",
    ],
    pitfalls: [
      "Loop condition must be `left <= right` (not `<`), otherwise the last single person is missed.",
      "Always decrement `right`; only increment `left` when the pair fits.",
    ],
    time: "O(n log n)",
    space: "O(1) auxiliary (O(n) for Timsort)",
    solution: `class Solution:
    def numRescueBoats(self, people: list[int], limit: int) -> int:
        people.sort()
        left, right = 0, len(people) - 1
        boats = 0
        while left <= right:
            if people[left] + people[right] <= limit:
                left += 1
            right -= 1
            boats += 1
        return boats
`,
    cases: [
      { args: [[1, 2], 3], expected: 1 },
      { args: [[3, 2, 2, 1], 3], expected: 3 },
      { args: [[3, 5, 3, 4], 5], expected: 4 },
      { args: [[5], 5], expected: 1 },
    ],
  },
  {
    id: "dsa-sr-3sum-closest",
    title: "3Sum Closest",
    category: "Two Pointers",
    difficulty: "Medium",
    level: 4,
    description:
      "Given an integer array `nums` of length `n` and an integer `target`, find three integers in `nums` such that their sum is closest to `target`. Return the sum of the three integers.",
    constraints: ["3 <= len(nums) <= 500", "-1000 <= nums[i] <= 1000", "Assume each input has a unique closest sum."],
    method: "threeSumClosest",
    signature: "nums: list[int], target: int",
    intuition:
      "Sort the array, fix `nums[i]`, and run opposing two pointers `[i+1, n-1]` to converge toward `target`, updating `closest` whenever `abs(curr - target) < abs(closest - target)`.",
    triggers: [
      "Triplet sum optimization with `n <= 500` (signals O(n²))",
      "Sorted two-pointer scan eliminates O(n³) brute force",
    ],
    pitfalls: [
      "Initialize `closest` with `nums[0] + nums[1] + nums[2]` rather than `0`.",
      "Return immediately on an exact match (`curr == target`).",
    ],
    time: "O(n²)",
    space: "O(1) auxiliary",
    solution: `class Solution:
    def threeSumClosest(self, nums: list[int], target: int) -> int:
        nums.sort()
        closest = nums[0] + nums[1] + nums[2]
        n = len(nums)
        for i in range(n - 2):
            l, r = i + 1, n - 1
            while l < r:
                total = nums[i] + nums[l] + nums[r]
                if abs(total - target) < abs(closest - target):
                    closest = total
                if total == target:
                    return total
                if total < target:
                    l += 1
                else:
                    r -= 1
        return closest
`,
    cases: [
      { args: [[-1, 2, 1, -4], 1], expected: 2 },
      { args: [[0, 0, 0], 1], expected: 0 },
      { args: [[1, 1, 1, 0], -100], expected: 2 },
      { args: [[4, 0, 5, -5, 3, 3, 0, -4, -5], -2], expected: -2 },
    ],
  },
  {
    id: "dsa-sr-remove-duplicates-ii",
    title: "Remove Duplicates from Sorted Array II",
    category: "Two Pointers",
    difficulty: "Medium",
    level: 3,
    description:
      "Given a sorted integer array `nums`, compact it in-place so each unique element appears **at most twice**, preserving relative order. Return the resulting compacted prefix slice `nums[:k]`.",
    constraints: ["1 <= len(nums) <= 3 * 10^4", "nums is sorted in non-decreasing order."],
    method: "removeDuplicates",
    signature: "nums: list[int]",
    intuition:
      "Same-direction read/write pointers: keep `write` for the next output slot. Accept `num` whenever `write < 2` or `num != nums[write - 2]`.",
    triggers: [
      "In-place array compaction with at-most-K repetition rule on sorted input",
      "Same-direction fast/slow (read/write) pointers in O(1) space",
    ],
    pitfalls: [
      "Compare against `nums[write - 2]` (the already compacted output), NOT `nums[read - 2]`.",
      "Generalizes cleanly to at most K duplicates by replacing `2` with `K`.",
    ],
    time: "O(n)",
    space: "O(1)",
    solution: `class Solution:
    def removeDuplicates(self, nums: list[int]) -> list[int]:
        write = 0
        for num in nums:
            if write < 2 or num != nums[write - 2]:
                nums[write] = num
                write += 1
        return nums[:write]
`,
    cases: [
      { args: [[1, 1, 1, 2, 2, 3]], expected: [1, 1, 2, 2, 3] },
      { args: [[0, 0, 1, 1, 1, 1, 2, 3, 3]], expected: [0, 0, 1, 1, 2, 3, 3] },
      { args: [[1]], expected: [1] },
      { args: [[1, 1]], expected: [1, 1] },
    ],
  },

  // ── Stack & Monotonic Queue (+4) ─────────────────────────────────────
  {
    id: "dsa-sr-car-fleet",
    title: "Car Fleet",
    category: "Stack & Monotonic Queue",
    difficulty: "Medium",
    level: 4,
    description:
      "`n` cars are heading to `target` along a single-lane road. Car `i` starts at `position[i]` with speed `speed[i]`. A faster car behind a slower car catches up and matches its speed, forming a fleet. Return the number of car fleets that arrive at `target`.",
    constraints: ["1 <= n <= 10^5", "All positions are unique and < target", "speed[i] > 0"],
    method: "carFleet",
    signature: "target: int, position: list[int], speed: list[int]",
    intuition:
      "Sort cars from closest to `target` backward. Compute arrival time `(target - pos) / speed`. If a car behind takes `<=` the time of the fleet ahead, it merges into that fleet; otherwise it starts a new fleet (strictly increasing stack of arrival times).",
    triggers: [
      "Entities catching up along a 1D line and merging with leaders ahead",
      "Sorting by position + monotonic stack of arrival times",
    ],
    pitfalls: [
      "Use float division `(target - pos) / spd`, NOT integer floor division `//`.",
      "Process cars from largest position (closest to target) to smallest.",
    ],
    time: "O(n log n)",
    space: "O(n)",
    solution: `class Solution:
    def carFleet(self, target: int, position: list[int], speed: list[int]) -> int:
        stack = []
        for pos, spd in sorted(zip(position, speed), reverse=True):
            arrival = (target - pos) / spd
            if not stack or arrival > stack[-1]:
                stack.append(arrival)
        return len(stack)
`,
    cases: [
      { args: [12, [10, 8, 0, 5, 3], [2, 4, 1, 1, 3]], expected: 3 },
      { args: [10, [3], [3]], expected: 1 },
      { args: [100, [0, 2, 4], [4, 2, 1]], expected: 1 },
      { args: [10, [6, 8], [3, 2]], expected: 2 },
    ],
  },
  {
    id: "dsa-sr-asteroid-collision",
    title: "Asteroid Collision",
    category: "Stack & Monotonic Queue",
    difficulty: "Medium",
    level: 4,
    description:
      "Each integer in `asteroids` represents an asteroid's size (absolute value) and direction (positive moves right, negative moves left). When two asteroids collide, the smaller explodes; equal sizes both explode. Return the state of asteroids after all collisions.",
    constraints: ["2 <= len(asteroids) <= 10^4", "asteroids[i] != 0"],
    method: "asteroidCollision",
    signature: "asteroids: list[int]",
    intuition:
      "A collision ONLY happens when the stack top is moving right (`> 0`) and the incoming asteroid is moving left (`< 0`). Pop smaller right-movers in a `while` loop until the incoming asteroid explodes or survives.",
    triggers: [
      "Pairwise cancellation/collision between adjacent surviving items",
      "Only right-then-left (`+` then `-`) can collide; `-` then `+` move apart",
    ],
    pitfalls: [
      "Do NOT collide a left-moving top (`< 0`) with a right-moving incoming (`> 0`).",
      "When sizes tie, pop the top AND do not push the incoming asteroid.",
    ],
    time: "O(n)",
    space: "O(n)",
    solution: `class Solution:
    def asteroidCollision(self, asteroids: list[int]) -> list[int]:
        stack = []
        for ast in asteroids:
            alive = True
            while alive and ast < 0 and stack and stack[-1] > 0:
                if stack[-1] < -ast:
                    stack.pop()
                elif stack[-1] == -ast:
                    stack.pop()
                    alive = False
                else:
                    alive = False
            if alive:
                stack.append(ast)
        return stack
`,
    cases: [
      { args: [[5, 10, -5]], expected: [5, 10] },
      { args: [[8, -8]], expected: [] },
      { args: [[10, 2, -5]], expected: [10] },
      { args: [[-2, -1, 1, 2]], expected: [-2, -1, 1, 2] },
    ],
  },
  {
    id: "dsa-sr-decode-string",
    title: "Decode String",
    category: "Stack & Monotonic Queue",
    difficulty: "Medium",
    level: 4,
    description:
      "Decode an encoded string where `k[encoded_string]` means `encoded_string` inside the square brackets is repeated `k` times. Brackets may be arbitrarily nested.",
    constraints: ["1 <= len(s) <= 30", "k is a positive integer in [1, 300]", "Input is always valid."],
    method: "decodeString",
    signature: "s: str",
    intuition:
      "When seeing `[`, push the current `(prefix_chars, repeat_count)` frame onto a stack and reset both. When seeing `]`, pop the outer frame and append `current * k` to it.",
    triggers: [
      "Arbitrarily nested brackets with state per nesting depth",
      "Multi-digit repeat counts (`10[a]`) require accumulating `num = num * 10 + int(ch)`",
    ],
    pitfalls: [
      "Handle multi-digit multipliers (e.g., `12[a]`), not just single digits.",
      "Reset both `curr` and `num` upon pushing at `[`.",
    ],
    time: "O(output length)",
    space: "O(output length)",
    solution: `class Solution:
    def decodeString(self, s: str) -> str:
        stack = []
        curr = []
        num = 0
        for ch in s:
            if ch.isdigit():
                num = num * 10 + int(ch)
            elif ch == "[":
                stack.append(("".join(curr), num))
                curr = []
                num = 0
            elif ch == "]":
                prev, k = stack.pop()
                curr = [prev + "".join(curr) * k]
            else:
                curr.append(ch)
        return "".join(curr)
`,
    cases: [
      { args: ["3[a]2[bc]"], expected: "aaabcbc" },
      { args: ["3[a2[c]]"], expected: "accaccacc" },
      { args: ["2[abc]3[cd]ef"], expected: "abcabccdcdcdef" },
      { args: ["10[a]"], expected: "aaaaaaaaaa" },
    ],
  },
  {
    id: "dsa-sr-basic-calculator-ii",
    title: "Basic Calculator II",
    category: "Stack & Monotonic Queue",
    difficulty: "Medium",
    level: 5,
    description:
      "Given a string `s` representing an arithmetic expression with non-negative integers, `+`, `-`, `*`, `/`, and spaces, evaluate and return its integer value. Integer division truncates toward zero.",
    constraints: ["1 <= len(s) <= 3 * 10^5", "Expression is valid; no parentheses."],
    method: "calculate",
    signature: "s: str",
    intuition:
      "Track the PREVIOUS operator `op` (initially `+`). On every new operator (or end of string): push `+num` or `-num` for low precedence, and immediately combine `stack.pop()` with `num` for `*` and `/` (using `int(a / b)` in Python for truncation toward zero).",
    triggers: [
      "Expression evaluation with operator precedence (`*`, `/` before `+`, `-`)",
      "Defer additions/subtractions on a stack while resolving multiplications/divisions eagerly",
    ],
    pitfalls: [
      "Python's `//` floors toward negative infinity (`-3 // 2 == -2`); use `int(prev / num)` to truncate toward zero (`-1`).",
      "Process the final number at the end of the string (`i == len(s) - 1`).",
    ],
    time: "O(n)",
    space: "O(n) (can be reduced to O(1) with `last_term`)",
    solution: `class Solution:
    def calculate(self, s: str) -> int:
        stack = []
        num = 0
        op = "+"
        n = len(s)
        for i, ch in enumerate(s):
            if ch.isdigit():
                num = num * 10 + int(ch)
            if (not ch.isdigit() and ch != " ") or i == n - 1:
                if op == "+":
                    stack.append(num)
                elif op == "-":
                    stack.append(-num)
                elif op == "*":
                    stack.append(stack.pop() * num)
                elif op == "/":
                    stack.append(int(stack.pop() / num))
                op = ch
                num = 0
        return sum(stack)
`,
    cases: [
      { args: ["3+2*2"], expected: 7 },
      { args: [" 3/2 "], expected: 1 },
      { args: [" 3+5 / 2 "], expected: 5 },
      { args: ["14-3/2"], expected: 13 },
      { args: ["0-2147483647"], expected: -2147483647 },
    ],
  },

  // ── Binary Search (+4) ───────────────────────────────────────────────
  {
    id: "dsa-sr-ship-packages",
    title: "Capacity To Ship Packages Within D Days",
    category: "Binary Search",
    difficulty: "Medium",
    level: 4,
    description:
      "A conveyor belt has packages with weights `weights[i]` that must be shipped **in order** within `days` days. Return the least weight capacity of the ship that allows all packages to be shipped within `days` days.",
    constraints: ["1 <= days <= len(weights) <= 5 * 10^4", "1 <= weights[i] <= 500"],
    method: "shipWithinDays",
    signature: "weights: list[int], days: int",
    intuition:
      "Binary Search on Answer Space: capacity is bounded by `[max(weights), sum(weights)]`. Checking whether a candidate capacity `cap` fits in `<= days` takes a single O(n) greedy scan and is monotonic.",
    triggers: [
      "Minimize the maximum daily load / capacity across ordered partitions",
      "Monotonic feasibility predicate: if capacity `C` works, `C + 1` also works",
    ],
    pitfalls: [
      "Lower bound MUST be `max(weights)` — a ship smaller than the heaviest package can never ship it.",
      "Start `needed_days = 1` (the first day) and increment when adding a package exceeds `cap`.",
    ],
    time: "O(n log(sum(weights)))",
    space: "O(1)",
    solution: `class Solution:
    def shipWithinDays(self, weights: list[int], days: int) -> int:
        lo, hi = max(weights), sum(weights)
        def can_ship(cap: int) -> bool:
            used_days, load = 1, 0
            for w in weights:
                if load + w > cap:
                    used_days += 1
                    load = 0
                load += w
            return used_days <= days
        while lo < hi:
            mid = (lo + hi) // 2
            if can_ship(mid):
                hi = mid
            else:
                lo = mid + 1
        return lo
`,
    cases: [
      { args: [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5], expected: 15 },
      { args: [[3, 2, 2, 4, 1, 4], 3], expected: 6 },
      { args: [[1, 2, 3, 1, 1], 4], expected: 3 },
      { args: [[10], 1], expected: 10 },
    ],
  },
  {
    id: "dsa-sr-find-peak-element",
    title: "Find Peak Element",
    category: "Binary Search",
    difficulty: "Medium",
    level: 4,
    description:
      "A peak element is strictly greater than its neighbors (treat out-of-bounds as `-infinity`). Given an array `nums` where `nums[i] != nums[i+1]`, return the index of **any** peak element in O(log n) time.",
    constraints: ["1 <= len(nums) <= 1000", "nums[i] != nums[i + 1] for all valid i"],
    method: "findPeakElement",
    signature: "nums: list[int]",
    intuition:
      "Compare `nums[mid]` with `nums[mid + 1]`. If rising (`nums[mid] < nums[mid + 1]`), a peak MUST exist on the right (`lo = mid + 1`); if falling, a peak MUST exist at or left of `mid` (`hi = mid`).",
    triggers: [
      "Unsorted array YET O(log n) required",
      "Local slope guarantees at least one peak on the ascending side",
    ],
    pitfalls: [
      "Keep loop `lo < hi` so `mid + 1` is always in bounds.",
      "Do not try to check both neighbors with tricky boundary branches when slope comparison handles everything.",
    ],
    time: "O(log n)",
    space: "O(1)",
    solution: `class Solution:
    def findPeakElement(self, nums: list[int]) -> int:
        lo, hi = 0, len(nums) - 1
        while lo < hi:
            mid = (lo + hi) // 2
            if nums[mid] < nums[mid + 1]:
                lo = mid + 1
            else:
                hi = mid
        return lo
`,
    cases: [
      { args: [[1, 2, 3, 1]], expected: 2 },
      { args: [[1]], expected: 0 },
      { args: [[3, 2, 1]], expected: 0 },
      { args: [[1, 2, 3]], expected: 2 },
    ],
  },
  {
    id: "dsa-sr-median-two-sorted",
    title: "Median of Two Sorted Arrays",
    category: "Binary Search",
    difficulty: "Hard",
    level: 8,
    description:
      "Given two sorted arrays `nums1` and `nums2` of sizes `m` and `n`, return the median of the combined sorted sequence in **O(log(min(m, n)))** time.",
    constraints: ["0 <= m, n <= 1000", "1 <= m + n <= 2000"],
    method: "findMedianSortedArrays",
    signature: "nums1: list[int], nums2: list[int]",
    intuition:
      "Binary search the partition index `i` on the SHORTER array; the partition in the longer array is forced (`j = half - i`). A partition is valid iff `leftA <= rightB` and `leftB <= rightA`.",
    triggers: [
      "Two sorted arrays requiring O(log(m + n)) median/k-th order statistic",
      "Partition invariant: left half has `(m+n+1)//2` elements all <= right half",
    ],
    pitfalls: [
      "Always binary search on the shorter array so `j = half - i` never goes out of bounds.",
      "Use `-inf` and `+inf` sentinels when a partition sits at index `0` or `len`.",
    ],
    time: "O(log(min(m, n)))",
    space: "O(1)",
    solution: `class Solution:
    def findMedianSortedArrays(self, nums1: list[int], nums2: list[int]) -> float:
        a, b = (nums1, nums2) if len(nums1) <= len(nums2) else (nums2, nums1)
        m, n = len(a), len(b)
        half = (m + n + 1) // 2
        lo, hi = 0, m
        while lo <= hi:
            i = (lo + hi) // 2
            j = half - i
            a_left = a[i - 1] if i > 0 else float("-inf")
            a_right = a[i] if i < m else float("inf")
            b_left = b[j - 1] if j > 0 else float("-inf")
            b_right = b[j] if j < n else float("inf")
            if a_left <= b_right and b_left <= a_right:
                if (m + n) % 2:
                    return float(max(a_left, b_left))
                return (max(a_left, b_left) + min(a_right, b_right)) / 2.0
            if a_left > b_right:
                hi = i - 1
            else:
                lo = i + 1
        return 0.0
`,
    cases: [
      { args: [[1, 3], [2]], expected: 2.0 },
      { args: [[1, 2], [3, 4]], expected: 2.5 },
      { args: [[], [1]], expected: 1.0 },
      { args: [[2], []], expected: 2.0 },
      { args: [[1, 2, 5, 6], [3, 4]], expected: 3.5 },
    ],
  },
  {
    id: "dsa-sr-time-based-kv",
    title: "Time-Based Key-Value Store",
    category: "Binary Search",
    difficulty: "Medium",
    level: 5,
    description:
      "Implement `processOps(ops)` simulating a time-based key-value store: `[\"set\", key, value, timestamp]` stores `(timestamp, value)` with strictly increasing timestamps per key, and `[\"get\", key, timestamp]` returns the value with the largest `ts <= timestamp`, or `\"\"` if none exists. Return the list of results for all `get` operations.",
    constraints: ["Timestamps for `set` are strictly increasing.", "Up to 10^5 operations."],
    method: "processOps",
    signature: "ops: list[list]",
    intuition:
      "Map each key to a list of `(timestamp, value)` pairs. Because timestamps arrive strictly increasing, the list is already sorted — answer `get` with `bisect_right` in O(log k).",
    triggers: [
      "Versioned/timestamped key-value store with append-only increasing timestamps",
      "Hash Map of sorted lists + Binary Search (`bisect_right`) for floor lookup",
    ],
    pitfalls: [
      "Return `\"\"` if `key` is unseen OR every stored timestamp is `> query_timestamp`.",
      "Do not scan linearly backwards from the end when O(log k) binary search is expected.",
    ],
    time: "O(1) set · O(log k) get",
    space: "O(total sets)",
    solution: `from bisect import bisect_right
from collections import defaultdict

class Solution:
    def processOps(self, ops: list[list]) -> list[str]:
        times = defaultdict(list)
        vals = defaultdict(list)
        out = []
        for op in ops:
            if op[0] == "set":
                _, key, val, ts = op
                times[key].append(ts)
                vals[key].append(val)
            else:
                _, key, ts = op
                arr = times.get(key)
                if not arr:
                    out.append("")
                    continue
                idx = bisect_right(arr, ts) - 1
                out.append(vals[key][idx] if idx >= 0 else "")
        return out
`,
    cases: [
      {
        args: [[["set", "foo", "bar", 1], ["get", "foo", 1], ["get", "foo", 3], ["set", "foo", "bar2", 4], ["get", "foo", 4], ["get", "foo", 5], ["get", "foo", 0]]],
        expected: ["bar", "bar", "bar2", "bar2", ""],
      },
      { args: [[["get", "missing", 5]]], expected: [""] },
      { args: [[["set", "a", "v1", 10], ["set", "a", "v2", 20], ["get", "a", 15], ["get", "a", 20]]], expected: ["v1", "v2"] },
    ],
  },

  // ── Backtracking & Recursion (+4) ────────────────────────────────────
  {
    id: "dsa-sr-generate-parentheses",
    title: "Generate Parentheses",
    category: "Backtracking & Recursion",
    difficulty: "Medium",
    level: 4,
    description:
      "Given `n` pairs of parentheses, return all combinations of well-formed parentheses in lexicographical order.",
    constraints: ["1 <= n <= 8"],
    method: "generateParenthesis",
    signature: "n: int",
    intuition:
      "Track `(opened, closed)`. You may add `'('` whenever `opened < n`, and `')'` whenever `closed < opened`. This prunes every invalid prefix immediately.",
    triggers: [
      "Return ALL valid balanced bracket strings of length `2n`",
      "Small `n <= 8` + prefix validity invariant (`closed <= opened <= n`)",
    ],
    pitfalls: [
      "Adding `')'` when `closed == opened` creates an unrecoverable invalid prefix.",
      "Avoid generating all `2^(2n)` strings and filtering afterwards.",
    ],
    time: "O(4ⁿ / √n) (nth Catalan number)",
    space: "O(n) recursion depth",
    solution: `class Solution:
    def generateParenthesis(self, n: int) -> list[str]:
        res = []
        path = []
        def dfs(opened: int, closed: int):
            if len(path) == 2 * n:
                res.append("".join(path))
                return
            if opened < n:
                path.append("(")
                dfs(opened + 1, closed)
                path.pop()
            if closed < opened:
                path.append(")")
                dfs(opened, closed + 1)
                path.pop()
        dfs(0, 0)
        return res
`,
    cases: [
      { args: [1], expected: ["()"] },
      { args: [2], expected: ["(())", "()()"] },
      { args: [3], expected: ["((()))", "(()())", "(())()", "()(())", "()()()"] },
    ],
  },
  {
    id: "dsa-sr-letter-combinations",
    title: "Letter Combinations of a Phone Number",
    category: "Backtracking & Recursion",
    difficulty: "Medium",
    level: 3,
    description:
      "Given a string `digits` containing digits `2-9`, return all possible letter combinations the number could represent on a telephone keypad (in standard order). Return `[]` for an empty string.",
    constraints: ["0 <= len(digits) <= 4", "digits[i] is in '2'..'9'"],
    method: "letterCombinations",
    signature: "digits: str",
    intuition:
      "At depth `idx`, iterate over the 3–4 letters mapped to `digits[idx]`, append, recurse to `idx + 1`, and pop.",
    triggers: [
      "Return ALL combinations across fixed per-position choice sets",
      "Tiny input length (`len <= 4`) → clean backtracking tree",
    ],
    pitfalls: [
      "Empty string `\"\"` must return `[]`, NOT `[\"\"]`.",
      "Remember digit `'7'` maps to `'pqrs'` (4 letters) and `'9'` maps to `'wxyz'` (4 letters).",
    ],
    time: "O(4ⁿ · n)",
    space: "O(n) recursion depth",
    solution: `class Solution:
    def letterCombinations(self, digits: str) -> list[str]:
        if not digits:
            return []
        keypad = {"2": "abc", "3": "def", "4": "ghi", "5": "jkl", "6": "mno", "7": "pqrs", "8": "tuv", "9": "wxyz"}
        res, path = [], []
        def dfs(i: int):
            if i == len(digits):
                res.append("".join(path))
                return
            for ch in keypad[digits[i]]:
                path.append(ch)
                dfs(i + 1)
                path.pop()
        dfs(0)
        return res
`,
    cases: [
      { args: ["23"], expected: ["ad", "ae", "af", "bd", "be", "bf", "cd", "ce", "cf"] },
      { args: [""], expected: [] },
      { args: ["2"], expected: ["a", "b", "c"] },
    ],
  },
  {
    id: "dsa-sr-combination-sum-ii",
    title: "Combination Sum II",
    category: "Backtracking & Recursion",
    difficulty: "Medium",
    level: 4,
    description:
      "Given a collection of positive candidate numbers `candidates` (which may contain duplicates) and a `target`, return all unique combinations (sorted ascending) that sum to `target`. Each number in `candidates` may be used **at most once**.",
    constraints: ["1 <= len(candidates) <= 100", "1 <= candidates[i] <= 50", "1 <= target <= 30"],
    method: "combinationSum2",
    signature: "candidates: list[int], target: int",
    intuition:
      "Sort `candidates` first. At each recursion level starting at `start`, skip duplicates with `if i > start and candidates[i] == candidates[i - 1]: continue`, and break early once `candidates[i] > remaining`.",
    triggers: [
      "Unique combinations from an input WITH duplicate elements, each element used once",
      "Sorting + `i > start` sibling-duplicate pruning prevents duplicate sets without hashing",
    ],
    pitfalls: [
      "Using `i > 0` instead of `i > start` wrongly blocks using two copies of the same value at different depths (like `[1, 1]`).",
      "Recurse with `i + 1` (not `i`) since each index can be used only once.",
    ],
    time: "O(2ⁿ · n)",
    space: "O(n)",
    solution: `class Solution:
    def combinationSum2(self, candidates: list[int], target: int) -> list[list[int]]:
        candidates.sort()
        res, path = [], []
        def dfs(start: int, rem: int):
            if rem == 0:
                res.append(path[:])
                return
            for i in range(start, len(candidates)):
                if i > start and candidates[i] == candidates[i - 1]:
                    continue
                if candidates[i] > rem:
                    break
                path.append(candidates[i])
                dfs(i + 1, rem - candidates[i])
                path.pop()
        dfs(0, target)
        return res
`,
    cases: [
      { args: [[10, 1, 2, 7, 6, 1, 5], 8], expected: [[1, 1, 6], [1, 2, 5], [1, 7], [2, 6]] },
      { args: [[2, 5, 2, 1, 2], 5], expected: [[1, 2, 2], [5]] },
      { args: [[3, 4], 2], expected: [] },
    ],
  },
  {
    id: "dsa-sr-palindrome-partitioning",
    title: "Palindrome Partitioning",
    category: "Backtracking & Recursion",
    difficulty: "Medium",
    level: 5,
    description:
      "Given a string `s`, partition `s` such that every substring of the partition is a palindrome. Return all possible palindrome partitionings of `s`.",
    constraints: ["1 <= len(s) <= 16", "s contains only lowercase English letters."],
    method: "partition",
    signature: "s: str",
    intuition:
      "From index `start`, try every end boundary `end` where `s[start:end]` is a palindrome, append the piece, recurse from `end`, and pop.",
    triggers: [
      "Return ALL valid ways to split a string where each piece satisfies a predicate",
      "Small length (`n <= 16`) confirms exponential backtracking is expected",
    ],
    pitfalls: [
      "Don't forget to copy `path[:]` when `start == len(s)`.",
      "Precomputing palindrome DP table reduces palindrome checks to O(1) if asked to optimize.",
    ],
    time: "O(n · 2ⁿ)",
    space: "O(n)",
    solution: `class Solution:
    def partition(self, s: str) -> list[list[str]]:
        res, path = [], []
        def dfs(start: int):
            if start == len(s):
                res.append(path[:])
                return
            for end in range(start + 1, len(s) + 1):
                sub = s[start:end]
                if sub == sub[::-1]:
                    path.append(sub)
                    dfs(end)
                    path.pop()
        dfs(0)
        return res
`,
    cases: [
      { args: ["aab"], expected: [["a", "a", "b"], ["aa", "b"]] },
      { args: ["a"], expected: [["a"]] },
      { args: ["aba"], expected: [["a", "b", "a"], ["aba"]] },
    ],
  },

  // ── Graphs & Shortest Path (+3) ──────────────────────────────────────
  {
    id: "dsa-sr-course-schedule-ii",
    title: "Course Schedule II",
    category: "Graphs & Shortest Path",
    difficulty: "Medium",
    level: 4,
    description:
      "Given `numCourses` labeled `0..numCourses-1` and prerequisites `[course, prereq]` (you must take `prereq` before `course`), return a valid ordering to finish all courses, or `[]` if a cycle makes it impossible. When multiple courses are available, pick the smallest course id first (for deterministic testing).",
    constraints: ["1 <= numCourses <= 2000", "No duplicate prerequisite pairs."],
    method: "findOrder",
    signature: "numCourses: int, prerequisites: list[list[int]]",
    intuition:
      "Kahn's Topological Sort: build `prereq -> course` adjacency list and `indegree` array. Pop zero-indegree nodes (min-heap for deterministic smallest-first order), decrement neighbors, and check `len(order) == numCourses`.",
    triggers: [
      "Return a valid dependency/build order in a directed graph",
      "Cycle detection + linear ordering in a DAG → Kahn's algorithm",
    ],
    pitfalls: [
      "Edge direction is `prereq -> course` (the pair `[a, b]` means `b` comes BEFORE `a`).",
      "If a cycle exists, `len(order) < numCourses` — return `[]`.",
    ],
    time: "O((V + E) log V) with min-heap (O(V + E) with deque for any order)",
    space: "O(V + E)",
    solution: `import heapq

class Solution:
    def findOrder(self, numCourses: int, prerequisites: list[list[int]]) -> list[int]:
        graph = [[] for _ in range(numCourses)]
        indegree = [0] * numCourses
        for course, prereq in prerequisites:
            graph[prereq].append(course)
            indegree[course] += 1
        heap = [i for i in range(numCourses) if indegree[i] == 0]
        heapq.heapify(heap)
        order = []
        while heap:
            node = heapq.heappop(heap)
            order.append(node)
            for nxt in graph[node]:
                indegree[nxt] -= 1
                if indegree[nxt] == 0:
                    heapq.heappush(heap, nxt)
        return order if len(order) == numCourses else []
`,
    cases: [
      { args: [2, [[1, 0]]], expected: [0, 1] },
      { args: [4, [[1, 0], [2, 0], [3, 1], [3, 2]]], expected: [0, 1, 2, 3] },
      { args: [2, [[1, 0], [0, 1]]], expected: [] },
      { args: [1, []], expected: [0] },
    ],
  },
  {
    id: "dsa-sr-surrounded-regions",
    title: "Surrounded Regions",
    category: "Graphs & Shortest Path",
    difficulty: "Medium",
    level: 4,
    description:
      "Given an `m x n` board containing `'X'` and `'O'`, capture all regions of `'O'` that are 4-directionally completely surrounded by `'X'` (not connected to any border `'O'`). Return the updated board.",
    constraints: ["1 <= m, n <= 200", "board[r][c] is 'X' or 'O'."],
    method: "solve",
    signature: "board: list[list[str]]",
    intuition:
      "Reverse thinking: instead of checking whether every interior `'O'` touches a border, flood-fill FROM the border `'O'` cells inward and temporarily mark them `'S'` (safe). Every remaining `'O'` is captured to `'X'`; restore `'S'` back to `'O'`.",
    triggers: [
      "Grid regions defined by NOT reaching the boundary",
      "Border-first BFS/DFS turns an awkward interior check into one clean pass",
    ],
    pitfalls: [
      "Mark cells as `'S'` immediately when enqueuing to avoid duplicate queue entries.",
      "Remember to convert `'S'` back to `'O'` in the final pass.",
    ],
    time: "O(m × n)",
    space: "O(m × n)",
    solution: `from collections import deque

class Solution:
    def solve(self, board: list[list[str]]) -> list[list[str]]:
        if not board or not board[0]:
            return board
        rows, cols = len(board), len(board[0])
        q = deque()
        for r in range(rows):
            for c in (0, cols - 1):
                if board[r][c] == "O":
                    board[r][c] = "S"
                    q.append((r, c))
        for c in range(cols):
            for r in (0, rows - 1):
                if board[r][c] == "O":
                    board[r][c] = "S"
                    q.append((r, c))
        while q:
            r, c = q.popleft()
            for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nr, nc = r + dr, c + dc
                if 0 <= nr < rows and 0 <= nc < cols and board[nr][nc] == "O":
                    board[nr][nc] = "S"
                    q.append((nr, nc))
        for r in range(rows):
            for c in range(cols):
                if board[r][c] == "O":
                    board[r][c] = "X"
                elif board[r][c] == "S":
                    board[r][c] = "O"
        return board
`,
    cases: [
      {
        args: [[["X", "X", "X", "X"], ["X", "O", "O", "X"], ["X", "X", "O", "X"], ["X", "O", "X", "X"]]],
        expected: [["X", "X", "X", "X"], ["X", "X", "X", "X"], ["X", "X", "X", "X"], ["X", "O", "X", "X"]],
      },
      { args: [[["X"]]], expected: [["X"]] },
      { args: [[["O", "O"], ["O", "O"]]], expected: [["O", "O"], ["O", "O"]] },
    ],
  },
  {
    id: "dsa-sr-open-the-lock",
    title: "Open the Lock",
    category: "Graphs & Shortest Path",
    difficulty: "Medium",
    level: 5,
    description:
      "A 4-wheel lock starts at `\"0000\"`. Each wheel wraps `0..9`. One move turns a single wheel one slot up or down. Given `deadends` that lock the wheels permanently and a `target` code, return the minimum turns to reach `target`, or `-1` if impossible.",
    constraints: ["1 <= len(deadends) <= 500", "deadends[i] and target are 4-digit strings."],
    method: "openLock",
    signature: "deadends: list[str], target: str",
    intuition:
      "Implicit unweighted state-space graph of 10,000 states (`\"0000\"..\"9999\"`). Each state has 8 neighbors (4 wheels × ±1). Standard BFS from `\"0000\"` finds minimum turns.",
    triggers: [
      "Minimum number of single-step state transitions with forbidden states",
      "Unweighted state-space shortest path → BFS (or Bidirectional BFS for 10x speedup)",
    ],
    pitfalls: [
      "Check if `\"0000\"` itself is in `deadends` immediately!",
      "Seed `visited` with `deadends` so you don't need two separate set lookups.",
    ],
    time: "O(10⁴ × 8) = O(1) bounded by state space",
    space: "O(10⁴)",
    solution: `from collections import deque

class Solution:
    def openLock(self, deadends: list[str], target: str) -> int:
        blocked = set(deadends)
        if "0000" in blocked:
            return -1
        if target == "0000":
            return 0
        q = deque([("0000", 0)])
        blocked.add("0000")
        while q:
            state, steps = q.popleft()
            for i in range(4):
                d = int(state[i])
                for delta in (-1, 1):
                    nxt = state[:i] + str((d + delta) % 10) + state[i + 1:]
                    if nxt == target:
                        return steps + 1
                    if nxt not in blocked:
                        blocked.add(nxt)
                        q.append((nxt, steps + 1))
        return -1
`,
    cases: [
      { args: [["0201", "0101", "0102", "1212", "2002"], "0202"], expected: 6 },
      { args: [["8888"], "0009"], expected: 1 },
      { args: [["8887", "8889", "8878", "8898", "8788", "8988", "7888", "9888"], "8888"], expected: -1 },
      { args: [["0000"], "8888"], expected: -1 },
    ],
  },

  // ── 1D & 2D Dynamic Programming (+4) ─────────────────────────────────
  {
    id: "dsa-sr-coin-change-ii",
    title: "Coin Change II (Combinations)",
    category: "1D Dynamic Programming",
    difficulty: "Medium",
    level: 5,
    description:
      "Given an integer `amount` and an array of distinct coin denominations `coins`, return the **number of combinations** that make up that amount (infinite supply of each coin). Order of coins does not matter.",
    constraints: ["1 <= len(coins) <= 300", "0 <= amount <= 5000"],
    method: "change",
    signature: "amount: int, coins: list[int]",
    intuition:
      "Unbounded Knapsack counting: iterate `coin` in the OUTER loop and `a` in `[coin..amount]` in the INNER loop (`dp[a] += dp[a - coin]`). Putting `coins` outside guarantees combinations (not permutations).",
    triggers: [
      "Count combinations (not permutations!) with unlimited reuse of items",
      "Loop-order invariant: outer `coin` = combinations; outer `amount` = permutations",
    ],
    pitfalls: [
      "Reversing the loops (`for a in range... for c in coins`) counts `[1,2]` and `[2,1]` separately — a classic interview bug!",
      "`dp[0] = 1` (one way to make amount 0: pick nothing).",
    ],
    time: "O(len(coins) × amount)",
    space: "O(amount)",
    solution: `class Solution:
    def change(self, amount: int, coins: list[int]) -> int:
        dp = [0] * (amount + 1)
        dp[0] = 1
        for coin in coins:
            for a in range(coin, amount + 1):
                dp[a] += dp[a - coin]
        return dp[amount]
`,
    cases: [
      { args: [5, [1, 2, 5]], expected: 4 },
      { args: [3, [2]], expected: 0 },
      { args: [10, [10]], expected: 1 },
      { args: [0, [1, 2]], expected: 1 },
    ],
  },
  {
    id: "dsa-sr-palindromic-substrings",
    title: "Palindromic Substrings",
    category: "1D Dynamic Programming",
    difficulty: "Medium",
    level: 4,
    description:
      "Given a string `s`, return the total number of palindromic substrings in it. Substrings with different start or end indices are counted as distinct even if they consist of the same characters.",
    constraints: ["1 <= len(s) <= 1000", "s consists of lowercase English letters."],
    method: "countSubstrings",
    signature: "s: str",
    intuition:
      "Every palindrome expands symmetrically from one of `2n - 1` centers (each character for odd length, each gap between adjacent characters for even length). Expanding around every center takes O(n²) time and O(1) space.",
    triggers: [
      "Count or find longest palindromic substrings with `n <= 1000`",
      "Expand-around-center avoids O(n²) space of the DP table",
    ],
    pitfalls: [
      "Test BOTH odd centers `(i, i)` AND even centers `(i, i + 1)`.",
      "Single characters always count as palindromes.",
    ],
    time: "O(n²)",
    space: "O(1)",
    solution: `class Solution:
    def countSubstrings(self, s: str) -> int:
        n = len(s)
        total = 0
        def expand(l: int, r: int) -> int:
            cnt = 0
            while l >= 0 and r < n and s[l] == s[r]:
                cnt += 1
                l -= 1
                r += 1
            return cnt
        for i in range(n):
            total += expand(i, i) + expand(i, i + 1)
        return total
`,
    cases: [
      { args: ["abc"], expected: 3 },
      { args: ["aaa"], expected: 6 },
      { args: ["abba"], expected: 6 },
      { args: ["a"], expected: 1 },
    ],
  },
  {
    id: "dsa-sr-longest-inc-path-matrix",
    title: "Longest Increasing Path in a Matrix",
    category: "2D Dynamic Programming",
    difficulty: "Hard",
    level: 7,
    description:
      "Given an `m x n` integer matrix, return the length of the longest strictly increasing path moving 4-directionally (up, down, left, right).",
    constraints: ["1 <= m, n <= 200", "0 <= matrix[r][c] <= 2^31 - 1"],
    method: "longestIncreasingPath",
    signature: "matrix: list[list[int]]",
    intuition:
      "Strictly increasing edges form a DAG (no cycles are ever possible!). Therefore memoized DFS `memo[r][c]` = longest path starting at `(r, c)` visits every cell and edge once in O(m × n).",
    triggers: [
      "4-directional grid path where values strictly increase → implicit DAG!",
      "DFS + 2D memoization (no visited set needed because strictly increasing forbids cycles)",
    ],
    pitfalls: [
      "Without memoization, DFS is exponential; with `memo[r][c]`, it's strictly O(m × n).",
      "Edge must be STRICTLY greater (`>`), not `>=`.",
    ],
    time: "O(m × n)",
    space: "O(m × n)",
    solution: `class Solution:
    def longestIncreasingPath(self, matrix: list[list[int]]) -> int:
        rows, cols = len(matrix), len(matrix[0])
        memo = [[0] * cols for _ in range(rows)]
        def dfs(r: int, c: int) -> int:
            if memo[r][c]:
                return memo[r][c]
            best = 1
            val = matrix[r][c]
            for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nr, nc = r + dr, c + dc
                if 0 <= nr < rows and 0 <= nc < cols and matrix[nr][nc] > val:
                    best = max(best, 1 + dfs(nr, nc))
            memo[r][c] = best
            return best
        return max(dfs(r, c) for r in range(rows) for c in range(cols))
`,
    cases: [
      { args: [[[9, 9, 4], [6, 6, 8], [2, 1, 1]]], expected: 4 },
      { args: [[[3, 4, 5], [3, 2, 6], [2, 2, 1]]], expected: 4 },
      { args: [[[1]]], expected: 1 },
      { args: [[[7, 7], [7, 7]]], expected: 1 },
    ],
  },
  {
    id: "dsa-sr-distinct-subsequences",
    title: "Distinct Subsequences",
    category: "2D Dynamic Programming",
    difficulty: "Hard",
    level: 7,
    description:
      "Given two strings `s` and `t`, return the number of distinct subsequences of `s` which equal `t`.",
    constraints: ["1 <= len(s), len(t) <= 1000"],
    method: "numDistinct",
    signature: "s: str, t: str",
    intuition:
      "Let `dp[j]` = ways to form `t[:j]` from the prefix of `s` processed so far. For each char `ch` in `s`, sweep `j` backwards from `len(t)` down to `1`: if `ch == t[j-1]`, add `dp[j-1]` to `dp[j]`.",
    triggers: [
      "Count subsequences of `s` matching `t`",
      "2D string DP compressed to 1D by sweeping `j` backwards (like 0/1 Knapsack)",
    ],
    pitfalls: [
      "Sweeping `j` forward reuses the same character of `s` twice — sweep `j` right-to-left!",
      "Seed `dp[0] = 1` (the empty string `t[:0]` is a subsequence of any prefix in 1 way).",
    ],
    time: "O(len(s) × len(t))",
    space: "O(len(t))",
    solution: `class Solution:
    def numDistinct(self, s: str, t: str) -> int:
        m = len(t)
        dp = [0] * (m + 1)
        dp[0] = 1
        for ch in s:
            for j in range(m, 0, -1):
                if ch == t[j - 1]:
                    dp[j] += dp[j - 1]
        return dp[m]
`,
    cases: [
      { args: ["rabbbit", "rabbit"], expected: 3 },
      { args: ["babgbag", "bag"], expected: 5 },
      { args: ["abc", "d"], expected: 0 },
      { args: ["aaa", "aa"], expected: 3 },
    ],
  },

  // ── Design / Hashing / Union Find / Linked-List Cycle (+3) ───────────
  {
    id: "dsa-sr-find-duplicate-num",
    title: "Find the Duplicate Number (O(1) Space)",
    category: "Linked List",
    difficulty: "Medium",
    level: 5,
    description:
      "Given an array `nums` of `n + 1` integers where every integer is in `[1, n]`, exactly one repeated number exists (possibly repeated more than twice). Return it WITHOUT modifying `nums` and using only **O(1)** extra space.",
    constraints: ["1 <= n <= 10^5", "len(nums) == n + 1", "1 <= nums[i] <= n"],
    method: "findDuplicate",
    signature: "nums: list[int]",
    intuition:
      "Treat `i -> nums[i]` as a functional linked list. Because two indices point to the duplicate value, that value is the ENTRY of a cycle — find it in O(n) time and O(1) space using Floyd's Tortoise and Hare!",
    triggers: [
      "Read-only array of `n+1` numbers in `1..n` requiring O(1) extra space",
      "Implicit linked-list cycle entry detection (Phase 1: meet inside cycle; Phase 2: reset slow to 0 and advance both 1 step)",
    ],
    pitfalls: [
      "Do NOT use `sum(nums) - n*(n+1)//2` — the duplicate can appear MORE than twice (e.g., `[2, 2, 2, 2, 2]`).",
      "Start Phase 1 with a do-while step (`slow = nums[0]; fast = nums[nums[0]]`) so the loop executes.",
    ],
    time: "O(n)",
    space: "O(1)",
    solution: `class Solution:
    def findDuplicate(self, nums: list[int]) -> int:
        slow = nums[0]
        fast = nums[nums[0]]
        while slow != fast:
            slow = nums[slow]
            fast = nums[nums[fast]]
        slow = 0
        while slow != fast:
            slow = nums[slow]
            fast = nums[fast]
        return slow
`,
    cases: [
      { args: [[1, 3, 4, 2, 2]], expected: 2 },
      { args: [[3, 1, 3, 4, 2]], expected: 3 },
      { args: [[2, 2, 2, 2, 2]], expected: 2 },
      { args: [[1, 1]], expected: 1 },
    ],
  },
  {
    id: "dsa-sr-insert-delete-getrandom",
    title: "Insert Delete GetRandom O(1)",
    category: "Arrays & Hashing",
    difficulty: "Medium",
    level: 5,
    description:
      "Implement `simulateSet(ops)` supporting `[\"insert\", val]` (returns True if absent), `[\"remove\", val]` (returns True if present), and `[\"contains\", val]` / `[\"size\"]` using an O(1) array + index-map swap-with-last design so uniform random indexing is O(1). Return the list of outputs for every operation.",
    constraints: ["Up to 10^5 operations", "Insert, remove, and random lookup must all be O(1) average."],
    method: "simulateSet",
    signature: "ops: list[list]",
    intuition:
      "Store elements densely in a list `vals` (for O(1) random index access) and mirror `val -> index` in a dict `pos`. To delete in O(1), overwrite the deleted slot with `vals[-1]`, update `pos[last]`, and pop the tail.",
    triggers: [
      "O(1) insert, O(1) delete, AND O(1) uniform random selection",
      "Array + Hash Map swap-with-last trick avoids O(n) middle deletion shift",
    ],
    pitfalls: [
      "Update `pos[last] = idx` BEFORE deleting `pos[val]` (handles deleting the last element itself without leaving a stale key!).",
      "Check membership in `pos` before inserting or removing.",
    ],
    time: "O(1) average per operation",
    space: "O(n)",
    solution: `class Solution:
    def simulateSet(self, ops: list[list]) -> list:
        vals = []
        pos = {}
        out = []
        for op in ops:
            kind = op[0]
            if kind == "insert":
                v = op[1]
                if v in pos:
                    out.append(False)
                else:
                    pos[v] = len(vals)
                    vals.append(v)
                    out.append(True)
            elif kind == "remove":
                v = op[1]
                if v not in pos:
                    out.append(False)
                else:
                    idx = pos[v]
                    last = vals[-1]
                    vals[idx] = last
                    pos[last] = idx
                    vals.pop()
                    del pos[v]
                    out.append(True)
            elif kind == "contains":
                out.append(op[1] in pos)
            elif kind == "size":
                out.append(len(vals))
        return out
`,
    cases: [
      {
        args: [[["insert", 1], ["remove", 2], ["insert", 2], ["contains", 1], ["remove", 1], ["insert", 2], ["contains", 1], ["size"]]],
        expected: [true, false, true, true, true, false, false, 1],
      },
      {
        args: [[["insert", 10], ["remove", 10], ["contains", 10], ["insert", 10], ["size"]]],
        expected: [true, true, false, true, 1],
      },
    ],
  },
  {
    id: "dsa-sr-accounts-merge",
    title: "Accounts Merge",
    category: "Union Find",
    difficulty: "Medium",
    level: 5,
    description:
      "Given `accounts` where `accounts[i] = [name, email1, email2, ...]`, two accounts belong to the same person if they share any email. Return the merged accounts as `[name, sorted_emails...]`, sorted lexicographically by first email.",
    constraints: ["1 <= len(accounts) <= 1000", "1 <= len(accounts[i]) <= 10"],
    method: "accountsMerge",
    signature: "accounts: list[list[str]]",
    intuition:
      "Map each email to the first account index that owns it. If an email was already seen in account `prev`, union the current account index with `prev`. Finally group emails by root account, sort each group, and prepend the owner's name.",
    triggers: [
      "Transitive equivalence grouping across records sharing an identifier (emails, phone numbers, IDs)",
      "Union-Find over account indices + email-to-owner hash map",
    ],
    pitfalls: [
      "Different people can share the same name — union by EMAIL ownership, never by name!",
      "Deduplicate emails inside the same account.",
    ],
    time: "O(N log N) where N is total emails",
    space: "O(N)",
    solution: `from collections import defaultdict

class Solution:
    def accountsMerge(self, accounts: list[list[str]]) -> list[list[str]]:
        parent = list(range(len(accounts)))
        def find(x: int) -> int:
            while parent[x] != x:
                parent[x] = parent[parent[x]]
                x = parent[x]
            return x
        def union(a: int, b: int):
            ra, rb = find(a), find(b)
            if ra != rb:
                parent[rb] = ra

        email_owner = {}
        for i, acc in enumerate(accounts):
            for email in acc[1:]:
                if email in email_owner:
                    union(i, email_owner[email])
                else:
                    email_owner[email] = i

        groups = defaultdict(list)
        for email, owner in email_owner.items():
            groups[find(owner)].append(email)

        merged = []
        for root, emails in groups.items():
            emails.sort()
            merged.append([accounts[root][0]] + emails)
        merged.sort(key=lambda row: row[1])
        return merged
`,
    cases: [
      {
        args: [[["John", "j1@mail.com", "j2@mail.com"], ["John", "j1@mail.com", "j3@mail.com"], ["Mary", "m@mail.com"], ["John", "j4@mail.com"]]],
        expected: [["John", "j1@mail.com", "j2@mail.com", "j3@mail.com"], ["John", "j4@mail.com"], ["Mary", "m@mail.com"]],
      },
      {
        args: [[["Gabe", "g0@m.co", "g3@m.co"], ["Gabe", "g3@m.co", "g1@m.co"]]],
        expected: [["Gabe", "g0@m.co", "g1@m.co", "g3@m.co"]],
      },
    ],
  },
];

// ── Tree & Linked-List Senior Classics (+6) ────────────────────────────
const TREE_LIST_PRELUDE = `from collections import deque
import json, heapq
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right
class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next
def build_tree(values):
    if not values or values[0] is None: return None
    root = TreeNode(values[0])
    q = deque([root])
    i = 1
    while q and i < len(values):
        node = q.popleft()
        if values[i] is not None:
            node.left = TreeNode(values[i]); q.append(node.left)
        i += 1
        if i < len(values):
            if values[i] is not None:
                node.right = TreeNode(values[i]); q.append(node.right)
            i += 1
    return root
def tree_to_level(root):
    if not root: return []
    out, q = [], deque([root])
    while q:
        node = q.popleft()
        if node:
            out.append(node.val)
            q.append(node.left)
            q.append(node.right)
        else:
            out.append(None)
    while out and out[-1] is None:
        out.pop()
    return out
def build_list(vals):
    dummy = ListNode()
    curr = dummy
    for v in vals:
        curr.next = ListNode(v)
        curr = curr.next
    return dummy.next
def list_to_arr(head):
    out = []
    seen = set()
    while head:
        if id(head) in seen: raise RuntimeError("Cycle detected in returned list")
        seen.add(id(head))
        out.append(head.val)
        head = head.next
    return out
`;

const structureSeniorProblems: DSAProblem[] = [
  {
    id: "dsa-sr-lca-binary-tree",
    title: "Lowest Common Ancestor of a Binary Tree",
    slug: "lca-binary-tree",
    level: 5,
    category: "Trees & BST",
    difficulty: "Medium",
    acceptanceRate: "—",
    description:
      "Given the `root` of a general binary tree (NOT necessarily a BST) with unique node values and two target values `p` and `q`, return the value of their lowest common ancestor (a node can be a descendant of itself).",
    examples: [
      { input: "root = [3,5,1,6,2,0,8,null,null,7,4], p = 5, q = 1", output: "3" },
      { input: "root = [3,5,1,6,2,0,8,null,null,7,4], p = 5, q = 4", output: "5" },
    ],
    constraints: ["2 <= number of nodes <= 10^5", "All node values are unique; both p and q exist in the tree."],
    patternIntuition: {
      ruleOfThumb:
        "Postorder DFS: return `node` if it matches `p` or `q` (or `None` at leaf). If BOTH `left` and `right` return non-null, the current node is the split point (LCA); otherwise bubble up whichever side is non-null.",
      recognitionTriggers: [
        "General binary tree (no BST ordering property) asking for LCA",
        "Bottom-up signal aggregation where two non-null subtree results identify the split point",
      ],
      commonPitfalls: [
        "Do NOT assume BST ordering (`p < root.val < q`) — this is an unordered binary tree!",
        "When `p` is an ancestor of `q`, returning `p` immediately is still correct because `q` is inside `p`'s subtree.",
      ],
      templateSnippet: `def lca(node):
    if not node or node.val in (p, q): return node
    left, right = lca(node.left), lca(node.right)
    return node if left and right else (left or right)`,
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(h) recursion stack",
    starterCode: `# TreeNode(val, left, right) is supplied by the runner.
class Solution:
    def lowestCommonAncestor(self, root, p: int, q: int) -> int:
        pass
`,
    solutionCode: `class Solution:
    def lowestCommonAncestor(self, root, p: int, q: int) -> int:
        def dfs(node):
            if not node or node.val == p or node.val == q:
                return node
            left = dfs(node.left)
            right = dfs(node.right)
            if left and right:
                return node
            return left or right
        ans = dfs(root)
        return ans.val if ans else -1
`,
    testCases: [
      { id: 1, inputDesc: "root=[3,5,1,6,2,0,8,null,null,7,4], p=5, q=1", expectedDesc: "3", args: [[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 5, 1], expected: 3 },
      { id: 2, inputDesc: "root=[3,5,1,6,2,0,8,null,null,7,4], p=5, q=4", expectedDesc: "5", args: [[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 5, 4], expected: 5 },
      { id: 3, inputDesc: "root=[1,2], p=1, q=2", expectedDesc: "1", args: [[1, 2], 1, 2], expected: 1 },
    ],
    runWrapper: (userCode: string) => `${TREE_LIST_PRELUDE}
${userCode}
cases = [
    ([3,5,1,6,2,0,8,None,None,7,4], 5, 1, 3),
    ([3,5,1,6,2,0,8,None,None,7,4], 5, 4, 5),
    ([1,2], 1, 2, 1),
    ([3,5,1,6,2,0,8,None,None,7,4], 6, 4, 5),
]
results = []
for i, (arr, p, q, exp) in enumerate(cases):
    try:
        actual = Solution().lowestCommonAncestor(build_tree(arr), p, q)
        results.append({"testCase": i + 1, "passed": actual == exp, "actual": actual, "expected": exp})
    except Exception as exc:
        results.append({"testCase": i + 1, "passed": False, "error": str(exc)})
print("JSON_OUTPUT_START")
print(json.dumps({"allPassed": all(r["passed"] for r in results), "results": results}))
print("JSON_OUTPUT_END")
`,
  },
  {
    id: "dsa-sr-construct-tree-pre-in",
    title: "Construct Binary Tree from Preorder and Inorder",
    slug: "construct-binary-tree-preorder-inorder",
    level: 5,
    category: "Trees & BST",
    difficulty: "Medium",
    acceptanceRate: "—",
    description:
      "Given two integer arrays `preorder` and `inorder` (with unique values) representing traversals of the same binary tree, construct and return the `TreeNode` root.",
    examples: [
      { input: "preorder = [3,9,20,15,7], inorder = [9,3,15,20,7]", output: "[3,9,20,null,null,15,7]" },
      { input: "preorder = [-1], inorder = [-1]", output: "[-1]" },
    ],
    constraints: ["1 <= len(preorder) <= 3000", "All values are unique."],
    patternIntuition: {
      ruleOfThumb:
        "`preorder` supplies roots in exact left-to-right order; `inorder` splits elements into left and right subtrees around each root's index. Pre-index `inorder` in a hash map so each node builds in O(1).",
      recognitionTriggers: [
        "Reconstruct a tree from preorder/postorder + inorder traversals",
        "Hash map of `val -> inorder_index` turns O(n²) slicing into O(n) index bounds",
      ],
      commonPitfalls: [
        "Always build `root.left` BEFORE `root.right` when advancing a shared preorder cursor.",
        "Avoid slicing `preorder` and `inorder` on every recursive call (causes O(n²) time & memory).",
      ],
      templateSnippet: `idx_map = {v: i for i, v in enumerate(inorder)}
pre_idx = 0
def build(lo, hi):
    nonlocal pre_idx
    if lo > hi: return None
    val = preorder[pre_idx]; pre_idx += 1
    mid = idx_map[val]
    return TreeNode(val, build(lo, mid - 1), build(mid + 1, hi))`,
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
    starterCode: `# TreeNode(val, left, right) is supplied by the runner.
class Solution:
    def buildTree(self, preorder: list[int], inorder: list[int]):
        pass
`,
    solutionCode: `class Solution:
    def buildTree(self, preorder: list[int], inorder: list[int]):
        pos = {val: i for i, val in enumerate(inorder)}
        cursor = 0
        def helper(lo: int, hi: int):
            nonlocal cursor
            if lo > hi:
                return None
            val = preorder[cursor]
            cursor += 1
            mid = pos[val]
            return TreeNode(val, helper(lo, mid - 1), helper(mid + 1, hi))
        return helper(0, len(inorder) - 1)
`,
    testCases: [
      { id: 1, inputDesc: "pre=[3,9,20,15,7], in=[9,3,15,20,7]", expectedDesc: "[3,9,20,null,null,15,7]", args: [[3, 9, 20, 15, 7], [9, 3, 15, 20, 7]], expected: [3, 9, 20, null, null, 15, 7] },
      { id: 2, inputDesc: "pre=[-1], in=[-1]", expectedDesc: "[-1]", args: [[-1], [-1]], expected: [-1] },
    ],
    runWrapper: (userCode: string) => `${TREE_LIST_PRELUDE}
${userCode}
cases = [
    ([3,9,20,15,7], [9,3,15,20,7], [3,9,20,None,None,15,7]),
    ([-1], [-1], [-1]),
    ([1,2,3], [3,2,1], [1,2,None,3]),
    ([1,2,3], [1,2,3], [1,None,2,None,3]),
]
results = []
for i, (pre, ino, exp) in enumerate(cases):
    try:
        actual = tree_to_level(Solution().buildTree(pre, ino))
        results.append({"testCase": i + 1, "passed": actual == exp, "actual": actual, "expected": exp})
    except Exception as exc:
        results.append({"testCase": i + 1, "passed": False, "error": str(exc)})
print("JSON_OUTPUT_START")
print(json.dumps({"allPassed": all(r["passed"] for r in results), "results": results}))
print("JSON_OUTPUT_END")
`,
  },
  {
    id: "dsa-sr-serialize-tree",
    title: "Serialize and Deserialize Binary Tree",
    slug: "serialize-and-deserialize-binary-tree",
    level: 7,
    category: "Trees & BST",
    difficulty: "Hard",
    acceptanceRate: "—",
    description:
      "Design a `Codec` class with `serialize(root) -> str` and `deserialize(data) -> TreeNode` so any binary tree can be encoded to a string and faithfully reconstructed.",
    examples: [
      { input: "root = [1,2,3,null,null,4,5]", output: "[1,2,3,null,null,4,5]" },
      { input: "root = []", output: "[]" },
    ],
    constraints: ["0 <= number of nodes <= 10^4", "-1000 <= Node.val <= 1000"],
    patternIntuition: {
      ruleOfThumb:
        "Preorder DFS (or level-order BFS) with explicit null sentinels (`#`) uniquely determines any binary tree. During deserialization, consume tokens from an iterator in the exact same traversal order.",
      recognitionTriggers: [
        "Encode/decode arbitrary tree structure (may have duplicate values!)",
        "Explicit null markers eliminate the need for two traversals",
      ],
      commonPitfalls: [
        "Do NOT rely on BST ordering or unique values — general trees can have duplicates and negative numbers.",
        "Handle an empty tree (`None`) cleanly in both directions.",
      ],
      templateSnippet: `def serialize(root):
    out = []
    def dfs(node):
        if not node: out.append("#"); return
        out.append(str(node.val)); dfs(node.left); dfs(node.right)
    dfs(root); return ",".join(out)`,
    },
    timeComplexity: "O(n) for both serialize and deserialize",
    spaceComplexity: "O(n)",
    starterCode: `# TreeNode(val, left, right) is supplied by the runner.
class Codec:
    def serialize(self, root) -> str:
        pass

    def deserialize(self, data: str):
        pass
`,
    solutionCode: `class Codec:
    def serialize(self, root) -> str:
        tokens = []
        def dfs(node):
            if not node:
                tokens.append("#")
                return
            tokens.append(str(node.val))
            dfs(node.left)
            dfs(node.right)
        dfs(root)
        return ",".join(tokens)

    def deserialize(self, data: str):
        if not data:
            return None
        it = iter(data.split(","))
        def dfs():
            tok = next(it)
            if tok == "#":
                return None
            node = TreeNode(int(tok))
            node.left = dfs()
            node.right = dfs()
            return node
        return dfs()
`,
    testCases: [
      { id: 1, inputDesc: "root=[1,2,3,null,null,4,5]", expectedDesc: "[1,2,3,null,null,4,5]", args: [[1, 2, 3, null, null, 4, 5]], expected: [1, 2, 3, null, null, 4, 5] },
      { id: 2, inputDesc: "root=[]", expectedDesc: "[]", args: [[]], expected: [] },
    ],
    runWrapper: (userCode: string) => `${TREE_LIST_PRELUDE}
${userCode}
cases = [
    [1,2,3,None,None,4,5],
    [],
    [1],
    [-1,0,1,None,None,1,1],
]
results = []
codec = Codec()
for i, arr in enumerate(cases):
    try:
        encoded = codec.serialize(build_tree(arr))
        if not isinstance(encoded, str):
            raise TypeError("serialize must return a str")
        actual = tree_to_level(codec.deserialize(encoded))
        results.append({"testCase": i + 1, "passed": actual == arr, "actual": actual, "expected": arr})
    except Exception as exc:
        results.append({"testCase": i + 1, "passed": False, "error": str(exc)})
print("JSON_OUTPUT_START")
print(json.dumps({"allPassed": all(r["passed"] for r in results), "results": results}))
print("JSON_OUTPUT_END")
`,
  },
  {
    id: "dsa-sr-good-nodes",
    title: "Count Good Nodes in Binary Tree",
    slug: "count-good-nodes-in-binary-tree",
    level: 3,
    category: "Trees & BST",
    difficulty: "Medium",
    acceptanceRate: "—",
    description:
      "Given a binary tree `root`, a node `X` is **good** if in the path from root to `X` there are no nodes with a value strictly greater than `X.val`. Return the number of good nodes.",
    examples: [
      { input: "root = [3,1,4,3,null,1,5]", output: "4" },
      { input: "root = [3,3,null,4,2]", output: "3" },
    ],
    constraints: ["1 <= number of nodes <= 10^5", "-10^4 <= Node.val <= 10^4"],
    patternIntuition: {
      ruleOfThumb:
        "Top-down preorder DFS passing `max_so_far` down to children. A node is good iff `node.val >= max_so_far`; update `new_max = max(max_so_far, node.val)` before recursing.",
      recognitionTriggers: [
        "Property of a node depends on ancestors along the root-to-node path",
        "Top-down state propagation (`dfs(node, path_max)`)",
      ],
      commonPitfalls: [
        "Initialize `max_so_far` to `root.val` (or `-inf`), NOT `0` — node values can be negative!",
        "Equal values (`node.val == max_so_far`) still count as good.",
      ],
      templateSnippet: `def dfs(node, best):
    if not node: return 0
    good = 1 if node.val >= best else 0
    nxt = max(best, node.val)
    return good + dfs(node.left, nxt) + dfs(node.right, nxt)`,
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(h)",
    starterCode: `# TreeNode(val, left, right) is supplied by the runner.
class Solution:
    def goodNodes(self, root) -> int:
        pass
`,
    solutionCode: `class Solution:
    def goodNodes(self, root) -> int:
        def dfs(node, max_val):
            if not node:
                return 0
            count = 1 if node.val >= max_val else 0
            nxt = max(max_val, node.val)
            return count + dfs(node.left, nxt) + dfs(node.right, nxt)
        return dfs(root, float("-inf"))
`,
    testCases: [
      { id: 1, inputDesc: "root=[3,1,4,3,null,1,5]", expectedDesc: "4", args: [[3, 1, 4, 3, null, 1, 5]], expected: 4 },
      { id: 2, inputDesc: "root=[3,3,null,4,2]", expectedDesc: "3", args: [[3, 3, null, 4, 2]], expected: 3 },
      { id: 3, inputDesc: "root=[-1,-2,-1]", expectedDesc: "2", args: [[-1, -2, -1]], expected: 2 },
    ],
    runWrapper: (userCode: string) => `${TREE_LIST_PRELUDE}
${userCode}
cases = [
    ([3,1,4,3,None,1,5], 4),
    ([3,3,None,4,2], 3),
    ([1], 1),
    ([-1,-2,-1], 2),
]
results = []
for i, (arr, exp) in enumerate(cases):
    try:
        actual = Solution().goodNodes(build_tree(arr))
        results.append({"testCase": i + 1, "passed": actual == exp, "actual": actual, "expected": exp})
    except Exception as exc:
        results.append({"testCase": i + 1, "passed": False, "error": str(exc)})
print("JSON_OUTPUT_START")
print(json.dumps({"allPassed": all(r["passed"] for r in results), "results": results}))
print("JSON_OUTPUT_END")
`,
  },
  {
    id: "dsa-sr-merge-k-lists",
    title: "Merge K Sorted Lists",
    slug: "merge-k-sorted-lists",
    level: 7,
    category: "Linked List",
    difficulty: "Hard",
    acceptanceRate: "—",
    description:
      "You are given an array of `k` sorted linked lists `lists`. Merge all of them into one sorted linked list and return its head.",
    examples: [
      { input: "lists = [[1,4,5],[1,3,4],[2,6]]", output: "[1,1,2,3,4,4,5,6]" },
      { input: "lists = []", output: "[]" },
    ],
    constraints: ["0 <= k <= 10^4", "Total nodes across all lists <= 10^4"],
    patternIntuition: {
      ruleOfThumb:
        "Push the head of each non-empty list into a min-heap keyed by `(node.val, tiebreaker, node)`. Pop the minimum node, attach it to the tail, and push `node.next` if present.",
      recognitionTriggers: [
        "Merging K sorted streams / linked lists into one sorted output",
        "Size-K min-heap achieves O(N log K) time vs O(N · K) naive comparison",
      ],
      commonPitfalls: [
        "In Python, `heapq` compares tuple elements on ties — include a unique `idx` tiebreaker `(node.val, idx, node)` so Python never tries `ListNode < ListNode`!",
        "Filter out empty (`None`) lists before pushing.",
      ],
      templateSnippet: `heap = [(head.val, i, head) for i, head in enumerate(lists) if head]
heapq.heapify(heap)
dummy = tail = ListNode()
while heap:
    val, i, node = heapq.heappop(heap)
    tail.next = node; tail = tail.next
    if node.next: heapq.heappush(heap, (node.next.val, i, node.next))`,
    },
    timeComplexity: "O(N log k)",
    spaceComplexity: "O(k)",
    starterCode: `# ListNode(val, next) is supplied by the runner.
import heapq
class Solution:
    def mergeKLists(self, lists: list):
        pass
`,
    solutionCode: `import heapq

class Solution:
    def mergeKLists(self, lists: list):
        heap = []
        for idx, head in enumerate(lists):
            if head:
                heapq.heappush(heap, (head.val, idx, head))
        dummy = tail = ListNode()
        while heap:
            _, idx, node = heapq.heappop(heap)
            tail.next = node
            tail = tail.next
            if node.next:
                heapq.heappush(heap, (node.next.val, idx, node.next))
        return dummy.next
`,
    testCases: [
      { id: 1, inputDesc: "lists=[[1,4,5],[1,3,4],[2,6]]", expectedDesc: "[1,1,2,3,4,4,5,6]", args: [[[1, 4, 5], [1, 3, 4], [2, 6]]], expected: [1, 1, 2, 3, 4, 4, 5, 6] },
      { id: 2, inputDesc: "lists=[]", expectedDesc: "[]", args: [[]], expected: [] },
      { id: 3, inputDesc: "lists=[[], [1]]", expectedDesc: "[1]", args: [[[], [1]]], expected: [1] },
    ],
    runWrapper: (userCode: string) => `${TREE_LIST_PRELUDE}
${userCode}
cases = [
    ([[1,4,5],[1,3,4],[2,6]], [1,1,2,3,4,4,5,6]),
    ([], []),
    ([[], [1]], [1]),
    ([[2], [-1], [2]], [-1, 2, 2]),
]
results = []
for i, (arrs, exp) in enumerate(cases):
    try:
        heads = [build_list(a) for a in arrs]
        actual = list_to_arr(Solution().mergeKLists(heads))
        results.append({"testCase": i + 1, "passed": actual == exp, "actual": actual, "expected": exp})
    except Exception as exc:
        results.append({"testCase": i + 1, "passed": False, "error": str(exc)})
print("JSON_OUTPUT_START")
print(json.dumps({"allPassed": all(r["passed"] for r in results), "results": results}))
print("JSON_OUTPUT_END")
`,
  },
  {
    id: "dsa-sr-reverse-k-group",
    title: "Reverse Nodes in k-Group",
    slug: "reverse-nodes-in-k-group",
    level: 8,
    category: "Linked List",
    difficulty: "Hard",
    acceptanceRate: "—",
    description:
      "Given the `head` of a linked list, reverse the nodes of the list `k` at a time and return the modified list. Nodes left over at the end (fewer than `k`) remain in their original order.",
    examples: [
      { input: "head = [1,2,3,4,5], k = 2", output: "[2,1,4,3,5]" },
      { input: "head = [1,2,3,4,5], k = 3", output: "[3,2,1,4,5]" },
    ],
    constraints: ["1 <= k <= len(list) <= 5000", "O(1) extra memory required."],
    patternIntuition: {
      ruleOfThumb:
        "Use a `dummy` node and `group_prev`. On each iteration, walk `k` steps to find `kth` (stop if fewer than `k` remain). Reverse the slice `[group_prev.next .. kth]` starting with `prev = kth.next`, reconnect `group_prev.next = kth`, and advance `group_prev` to the old group head.",
      recognitionTriggers: [
        "Chunked in-place linked list reversal with O(1) space",
        "Sentinel dummy head + 4-pointer reconnection (`group_prev`, `group_head`, `kth`, `group_next`)",
      ],
      commonPitfalls: [
        "Do NOT reverse a trailing group shorter than `k`.",
        "Save `group_head = group_prev.next` before rewiring `group_prev.next = kth` so you know where `group_prev` moves next.",
      ],
      templateSnippet: `dummy = group_prev = ListNode(0, head)
while True:
    kth = get_kth(group_prev, k)
    if not kth: break
    group_next = kth.next
    prev, curr = group_next, group_prev.next
    while curr is not group_next:
        nxt = curr.next; curr.next = prev; prev = curr; curr = nxt
    tail = group_prev.next; group_prev.next = kth; group_prev = tail`,
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
    starterCode: `# ListNode(val, next) is supplied by the runner.
class Solution:
    def reverseKGroup(self, head, k: int):
        pass
`,
    solutionCode: `class Solution:
    def reverseKGroup(self, head, k: int):
        dummy = ListNode(0, head)
        group_prev = dummy
        while True:
            kth = group_prev
            for _ in range(k):
                kth = kth.next
                if not kth:
                    return dummy.next
            group_next = kth.next
            prev, curr = group_next, group_prev.next
            while curr is not group_next:
                nxt = curr.next
                curr.next = prev
                prev = curr
                curr = nxt
            old_head = group_prev.next
            group_prev.next = kth
            group_prev = old_head
`,
    testCases: [
      { id: 1, inputDesc: "head=[1,2,3,4,5], k=2", expectedDesc: "[2,1,4,3,5]", args: [[1, 2, 3, 4, 5], 2], expected: [2, 1, 4, 3, 5] },
      { id: 2, inputDesc: "head=[1,2,3,4,5], k=3", expectedDesc: "[3,2,1,4,5]", args: [[1, 2, 3, 4, 5], 3], expected: [3, 2, 1, 4, 5] },
      { id: 3, inputDesc: "head=[1,2], k=2", expectedDesc: "[2,1]", args: [[1, 2], 2], expected: [2, 1] },
    ],
    runWrapper: (userCode: string) => `${TREE_LIST_PRELUDE}
${userCode}
cases = [
    ([1,2,3,4,5], 2, [2,1,4,3,5]),
    ([1,2,3,4,5], 3, [3,2,1,4,5]),
    ([1,2], 2, [2,1]),
    ([1,2,3], 1, [1,2,3]),
]
results = []
for i, (arr, k, exp) in enumerate(cases):
    try:
        actual = list_to_arr(Solution().reverseKGroup(build_list(arr), k))
        results.append({"testCase": i + 1, "passed": actual == exp, "actual": actual, "expected": exp})
    except Exception as exc:
        results.append({"testCase": i + 1, "passed": False, "error": str(exc)})
print("JSON_OUTPUT_START")
print(json.dumps({"allPassed": all(r["passed"] for r in results), "results": results}))
print("JSON_OUTPUT_END")
`,
  },
];

export const SENIOR_ESSENTIALS_PROBLEMS: DSAProblem[] = [
  ...arrayAndAlgoSpecs.map(makeProblem),
  ...structureSeniorProblems,
];
