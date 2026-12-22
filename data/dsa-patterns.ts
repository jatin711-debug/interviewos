import type { DSACategory } from "./dsa/types";

export type PatternShape =
  | "Array & String"
  | "Tree & Graph"
  | "Intervals & Ordering"
  | "Optimization & DP"
  | "Data Structure Design"
  | "Math & Bits";

export type SeniorPriority = "must-know" | "high-yield" | "stretch";

export interface ConstraintRule {
  id: string;
  range: string;
  targetComplexity: string;
  typicalPatterns: DSACategory[];
  note: string;
}

export interface PatternPlaybook {
  category: DSACategory;
  shape: PatternShape;
  seniorPriority: SeniorPriority;
  headline: string;
  signals: string[];
  notThisWhen: string;
  invariant: string;
  complexity: string;
  pythonTools: string;
  skeleton: string;
  /** Plausible wrong patterns used as realistic distractors in Blind Pattern Drill. */
  closeConfusions: DSACategory[];
}

export interface ConfusedPair {
  id: string;
  title: string;
  left: {
    name: string;
    category: DSACategory;
    useWhen: string;
    example: string;
    complexity: string;
  };
  right: {
    name: string;
    category: DSACategory;
    useWhen: string;
    example: string;
    complexity: string;
  };
  decidingQuestion: string;
  trapExample: string;
}

/**
 * Constraint-size -> expected complexity cheatsheet.
 * In a 4+ YoE interview, reading constraints first immediately eliminates 70% of wrong patterns.
 */
export const CONSTRAINT_RULES: ConstraintRule[] = [
  {
    id: "n-12",
    range: "n ≤ 12",
    targetComplexity: "O(n!) or O(2ⁿ · n)",
    typicalPatterns: ["Backtracking & Recursion", "Advanced DP"],
    note: "Permutations, N-Queens, TSP, or exhaustive search with heavy pruning.",
  },
  {
    id: "n-22",
    range: "n ≤ 20–24",
    targetComplexity: "O(2ⁿ) or O(2ⁿ · n)",
    typicalPatterns: ["Backtracking & Recursion", "Advanced DP", "Bit Manipulation"],
    note: "Subsets, bitmask DP over subsets, or meet-in-the-middle (split into two halves of n/2).",
  },
  {
    id: "n-500",
    range: "n ≤ 300–500",
    targetComplexity: "O(n³)",
    typicalPatterns: ["2D Dynamic Programming", "Advanced DP", "Advanced Graphs"],
    note: "Interval DP (Burst Balloons), Floyd-Warshall, or 3-nested-loop DP.",
  },
  {
    id: "n-3000",
    range: "n ≤ 2,000–5,000",
    targetComplexity: "O(n²)",
    typicalPatterns: ["2D Dynamic Programming", "1D Dynamic Programming", "Two Pointers", "Graphs & Shortest Path"],
    note: "2D string/grid DP (LCS, Edit Distance), 3Sum, or O(V·E) Bellman-Ford.",
  },
  {
    id: "n-1e5",
    range: "n ≤ 10⁵",
    targetComplexity: "O(n log n) or O(n)",
    typicalPatterns: [
      "Sorting",
      "Binary Search",
      "Heaps & Priority Queues",
      "Intervals & Sweepline",
      "Greedy Algorithms",
      "Segment & Fenwick Trees",
      "Arrays & Hashing",
      "Sliding Window",
      "Two Pointers",
      "Stack & Monotonic Queue",
      "Prefix Sums",
    ],
    note: "The #1 SDE-2/Senior sweet spot. O(n²) will TLE — look for sorting, binary search on answer, heaps, or linear scans.",
  },
  {
    id: "n-1e6",
    range: "n ≤ 10⁶",
    targetComplexity: "O(n)",
    typicalPatterns: ["Arrays & Hashing", "Sliding Window", "Prefix Sums", "Stack & Monotonic Queue", "Two Pointers", "String Algorithms", "Union Find"],
    note: "Must be linear (or near-linear with α(n)). Avoid sorting unless values have a small range (counting/bucket sort).",
  },
  {
    id: "n-1e9",
    range: "n ≤ 10⁹+",
    targetComplexity: "O(log n) or O(√n)",
    typicalPatterns: ["Binary Search", "Math & Number Theory", "Bit Manipulation"],
    note: "You cannot even iterate up to n. Binary search the answer space, fast exponentiation, or math formula.",
  },
];

export const PATTERN_PLAYBOOKS: PatternPlaybook[] = [
  {
    category: "Arrays & Hashing",
    shape: "Array & String",
    seniorPriority: "must-know",
    headline: "Trade O(n) space for O(1) average lookup to kill nested loops.",
    signals: [
      "Unsorted array/string asking for complement pairs, duplicates, or frequency counts",
      "Grouping items by a canonical key (anagrams, isomorphic strings, shifted strings)",
      "Need original indices preserved (sorting would lose indices unless paired)",
      "O(n) time required on an unordered sequence",
    ],
    notThisWhen: "Input is already sorted and O(1) extra space is required (use Two Pointers), or you need order-based range queries (use Binary Search / Fenwick Tree).",
    invariant: "The map/set contains exact state for the processed prefix nums[0..i-1]; query before inserting to avoid self-pairing.",
    complexity: "O(n) time · O(n) space",
    pythonTools: "dict, set, collections.Counter, collections.defaultdict",
    skeleton: `seen = {}
for i, x in enumerate(nums):
    if target - x in seen:
        return [seen[target - x], i]
    seen[x] = i`,
    closeConfusions: ["Two Pointers", "Prefix Sums", "Sliding Window"],
  },
  {
    category: "Prefix Sums",
    shape: "Array & String",
    seniorPriority: "must-know",
    headline: "Turn subarray sums into differences of two prefix values: sum(l..r) = P[r+1] - P[l].",
    signals: [
      "'Count subarrays with sum == k' or 'sum divisible by k'",
      "Array contains negative numbers or zeros (breaks Sliding Window monotonicity)",
      "Many immutable range-sum queries on 1D array or 2D matrix",
      "Batch range increments on an array (Difference Array)",
    ],
    notThisWhen: "The array is updated dynamically between range queries (use Fenwick/Segment Tree), or all values are positive and you only need longest/shortest subarray (Sliding Window uses O(1) space).",
    invariant: "count[p] stores how many prefixes strictly before index i sum to p; seed {0: 1} for subarrays starting at index 0.",
    complexity: "O(n) time · O(n) space",
    pythonTools: "itertools.accumulate, collections.defaultdict",
    skeleton: `counts = {0: 1}
prefix = ans = 0
for x in nums:
    prefix += x
    ans += counts.get(prefix - k, 0)
    counts[prefix] = counts.get(prefix, 0) + 1`,
    closeConfusions: ["Sliding Window", "Arrays & Hashing", "Segment & Fenwick Trees"],
  },
  {
    category: "Two Pointers",
    shape: "Array & String",
    seniorPriority: "must-know",
    headline: "Move two coordinated indices so every step provably eliminates a whole row/column of candidates.",
    signals: [
      "Sorted array (or sorting is allowed) searching for pairs/triplets summing to target",
      "Palindrome check or inward-shrinking optimization (Container With Most Water, Trapping Rain Water)",
      "In-place deduplication, partitioning, or merging two sorted sequences with O(1) space",
    ],
    notThisWhen: "Input is unsorted and you must return original indices without O(n log n) sorting (use Hash Map), or you need a contiguous subarray constraint over a changing window (use Sliding Window).",
    invariant: "If an optimal/valid pair exists, it lies within [l, r]; moving the pointer never discards a valid answer.",
    complexity: "O(n) scan (O(n log n) if sorting first) · O(1) extra space",
    pythonTools: "list.sort(), slicing avoidance with index bounds",
    skeleton: `l, r = 0, len(nums) - 1
while l < r:
    total = nums[l] + nums[r]
    if total == target: return [l, r]
    if total < target: l += 1
    else: r -= 1`,
    closeConfusions: ["Sliding Window", "Arrays & Hashing", "Binary Search"],
  },
  {
    category: "Sliding Window",
    shape: "Array & String",
    seniorPriority: "must-know",
    headline: "Expand right to include new data, shrink left when monotonic validity breaks (or holds).",
    signals: [
      "'Longest / shortest contiguous subarray or substring' with a constraint",
      "Constraint is monotonic: all positive numbers, character frequencies, at most k distinct/flips",
      "Fixed-size window of length k over an array/string (anagrams, permutations, max sum)",
    ],
    notThisWhen: "Negative numbers exist in a sum constraint (shrinking left does not monotonically decrease sum → use Prefix Sums + Hash Map or Monotonic Deque).",
    invariant: "After the inner while loop, window [l, r] is the largest valid window ending at r (for longest) or minimal invalid state (for shortest).",
    complexity: "O(n) time (each pointer moves ≤ n times) · O(k) space",
    pythonTools: "collections.Counter, defaultdict(int)",
    skeleton: `l = best = 0
counts = {}
for r, ch in enumerate(s):
    counts[ch] = counts.get(ch, 0) + 1
    while not valid(counts, l, r):
        counts[s[l]] -= 1
        l += 1
    best = max(best, r - l + 1)`,
    closeConfusions: ["Prefix Sums", "Two Pointers", "Stack & Monotonic Queue"],
  },
  {
    category: "Stack & Monotonic Queue",
    shape: "Array & String",
    seniorPriority: "must-know",
    headline: "Store unresolved candidates in LIFO or monotonic order; resolve them the instant a dominating element arrives.",
    signals: [
      "'Next greater / smaller element', span, daily temperatures, histogram/trapping area",
      "Nested structures: balanced brackets, expression evaluation, decode string, canonical path",
      "Sliding window maximum/minimum in O(n) (Monotonic Deque)",
      "Collisions / cancellations between adjacent surviving items (Asteroid Collision)",
    ],
    notThisWhen: "You need global dynamic k-th largest/smallest without a fixed contiguous window (use a Heap).",
    invariant: "The stack holds indices whose values are strictly monotonic; every popped index has just found its nearest boundary.",
    complexity: "O(n) time (each element pushed & popped ≤ once) · O(n) space",
    pythonTools: "list (as stack), collections.deque (monotonic queue)",
    skeleton: `stack = []  # store indices
ans = [0] * len(nums)
for i, x in enumerate(nums):
    while stack and nums[stack[-1]] < x:
        prev = stack.pop()
        ans[prev] = i - prev
    stack.append(i)`,
    closeConfusions: ["Sliding Window", "Heaps & Priority Queues", "Two Pointers"],
  },
  {
    category: "Binary Search",
    shape: "Intervals & Ordering",
    seniorPriority: "must-know",
    headline: "Halve any monotonic predicate space (sorted array OR answer space) in O(log range).",
    signals: [
      "Sorted or rotated-sorted array requiring O(log n) lookup",
      "'Minimize the maximum ...' or 'Maximize the minimum ...' (Binary Search on Answer!)",
      "Monotonic feasibility check: if speed/capacity `mid` works, `mid + 1` also works",
      "Finding first/last position satisfying a condition",
    ],
    notThisWhen: "The predicate isn't monotonic (e.g., arbitrary peaks without local slope guarantee, or unsorted data where you can't sort).",
    invariant: "The answer always stays inside [lo, hi]; every iteration strictly shrinks the interval.",
    complexity: "O(log n) or O(n log(max_val)) · O(1) space",
    pythonTools: "bisect.bisect_left, bisect.bisect_right",
    skeleton: `lo, hi = min_ans, max_ans
while lo < hi:
    mid = (lo + hi) // 2
    if feasible(mid):
        hi = mid
    else:
        lo = mid + 1
return lo`,
    closeConfusions: ["Two Pointers", "Greedy Algorithms", "Sorting"],
  },
  {
    category: "Sorting",
    shape: "Intervals & Ordering",
    seniorPriority: "high-yield",
    headline: "Establish order first so duplicates become adjacent, pairs become monotonic, or divide-and-conquer merges cleanly.",
    signals: [
      "Custom comparator ordering (e.g., Largest Number, reorder logs)",
      "Count inversions or reverse pairs via merge sort",
      "Small fixed value domain → Counting / Bucket / Dutch National Flag 3-way partition in O(n)",
    ],
    notThisWhen: "Original array indices must stay untouched and you only need pair lookups (use Hash Map).",
    invariant: "Specify exact comparator transitivity or partition boundaries (`< pivot`, `== pivot`, `> pivot`).",
    complexity: "O(n log n) comparison sort · O(n) bucket/counting/3-way partition",
    pythonTools: "sorted(key=...), functools.cmp_to_key",
    skeleton: `low = mid = 0
high = len(nums) - 1
while mid <= high:
    if nums[mid] == 0:
        nums[low], nums[mid] = nums[mid], nums[low]
        low += 1; mid += 1
    elif nums[mid] == 1: mid += 1
    else:
        nums[mid], nums[high] = nums[high], nums[mid]
        high -= 1`,
    closeConfusions: ["Intervals & Sweepline", "Greedy Algorithms", "Heaps & Priority Queues"],
  },
  {
    category: "Linked List",
    shape: "Data Structure Design",
    seniorPriority: "must-know",
    headline: "Use dummy head, fast/slow pointers, and explicit next-pointer staging for O(1)-space rewiring.",
    signals: [
      "In-place reversal (full, sublist, or k-groups) or reordering nodes",
      "Cycle detection, finding middle node, or Nth node from end (fast/slow pointers)",
      "O(1) insert/delete/promote in a cache (Doubly Linked List + Hash Map = LRU/LFU)",
    ],
    notThisWhen: "Random access by index is required (use array/list).",
    invariant: "Dummy node eliminates head special cases; always save `nxt = curr.next` before mutating `curr.next`.",
    complexity: "O(n) time · O(1) space",
    pythonTools: "Dummy sentinel ListNode(0, head), collections.OrderedDict (conceptually)",
    skeleton: `dummy = ListNode(0, head)
slow = fast = dummy
while fast.next and fast.next.next:
    slow = slow.next
    fast = fast.next.next`,
    closeConfusions: ["Two Pointers", "Arrays & Hashing", "Heaps & Priority Queues"],
  },
  {
    category: "Trees & BST",
    shape: "Tree & Graph",
    seniorPriority: "must-know",
    headline: "Define what each recursive call returns from a subtree (bottom-up) or passes down (top-down bounds).",
    signals: [
      "Binary tree height, diameter, max path sum, balance, LCA (Postorder bottom-up DFS)",
      "Level-by-level view, zigzag, right side view, min depth (BFS with queue length snapshot)",
      "BST validation, kth smallest, successor/predecessor (Inorder sorted traversal or (low, high) bounds)",
      "Construct tree from traversals or serialize/deserialize",
    ],
    notThisWhen: "Graph has cycles or undirected edges without a root (need visited set → Graphs & Shortest Path).",
    invariant: "State clearly what `dfs(node)` returns to its parent vs what it updates globally (e.g., single-branch gain vs through-node path).",
    complexity: "O(n) time · O(h) space (O(log n) balanced, O(n) skewed)",
    pythonTools: "collections.deque for BFS, recursion or explicit stack for iterative inorder",
    skeleton: `def dfs(node):
    if not node: return 0
    left = dfs(node.left)
    right = dfs(node.right)
    best[0] = max(best[0], left + right)
    return 1 + max(left, right)`,
    closeConfusions: ["Graphs & Shortest Path", "Backtracking & Recursion", "Tries"],
  },
  {
    category: "Tries",
    shape: "Data Structure Design",
    seniorPriority: "high-yield",
    headline: "Share common character prefixes across a dictionary for O(L) prefix queries and early backtracking pruning.",
    signals: [
      "Prefix autocomplete, wildcard word search ('.'), or dictionary replacement",
      "Word Search II on a 2D grid with many target words (prune dead prefixes immediately)",
      "Maximum XOR of two numbers (Binary Trie over 31 bits)",
    ],
    notThisWhen: "You only need exact whole-word membership (a plain Python `set` is simpler and faster).",
    invariant: "Each edge represents one character/bit; `is_end` distinguishes a complete stored word from a mere prefix.",
    complexity: "O(L) per insert/search · O(total chars) space",
    pythonTools: "Nested dict or lightweight TrieNode with children={} and end=False",
    skeleton: `node = self.root
for ch in word:
    node = node.children.setdefault(ch, TrieNode())
node.is_end = True`,
    closeConfusions: ["Arrays & Hashing", "Trees & BST", "String Algorithms"],
  },
  {
    category: "Heaps & Priority Queues",
    shape: "Data Structure Design",
    seniorPriority: "must-know",
    headline: "Maintain only the running top-k, next earliest event, or dynamic median in O(log k) per update.",
    signals: [
      "'Kth largest / smallest', 'Top K frequent / closest' (size-k heap → O(n log k))",
      "Merge K sorted lists or arrays (min-heap of K list heads)",
      "Streaming median (Two Heaps: max-heap lower half + min-heap upper half)",
      "Task scheduling / greedy selection of best currently available item",
    ],
    notThisWhen: "You need arbitrary deletion/range queries by value (need lazy deletion or balanced BST/Fenwick) or a one-shot sort suffices.",
    invariant: "Min-heap of size k holds the k largest elements seen so far, so `heap[0]` is always the k-th largest.",
    complexity: "O(n log k) time · O(k) space",
    pythonTools: "heapq (min-heap; negate values for max-heap), heapq.heapify",
    skeleton: `import heapq
heap = []
for x in nums:
    heapq.heappush(heap, x)
    if len(heap) > k:
        heapq.heappop(heap)
return heap[0]`,
    closeConfusions: ["Sorting", "Greedy Algorithms", "Intervals & Sweepline"],
  },
  {
    category: "Backtracking & Recursion",
    shape: "Optimization & DP",
    seniorPriority: "must-know",
    headline: "Explore a decision tree via choose → recurse → undo, pruning invalid branches early.",
    signals: [
      "'Return ALL valid subsets / permutations / combinations / partitions / paths'",
      "Constraint satisfaction (N-Queens, Sudoku, Word Search on grid)",
      "Small input constraints (n ≤ 15–20)",
    ],
    notThisWhen: "The problem asks only for the COUNT or MIN/MAX value rather than listing every solution (use DP to avoid exponential blowup).",
    invariant: "`path` holds the current partial decision; every branch restores `path` and `used` before returning.",
    complexity: "O(2ⁿ · n) or O(n! · n) · O(n) recursion depth",
    pythonTools: "list.append / list.pop, sorting + `i > start and nums[i] == nums[i-1]` to skip duplicates",
    skeleton: `def backtrack(start, path):
    res.append(path[:])
    for i in range(start, len(nums)):
        if i > start and nums[i] == nums[i - 1]: continue
        path.append(nums[i])
        backtrack(i + 1, path)
        path.pop()`,
    closeConfusions: ["1D Dynamic Programming", "2D Dynamic Programming", "Graphs & Shortest Path"],
  },
  {
    category: "Graphs & Shortest Path",
    shape: "Tree & Graph",
    seniorPriority: "must-know",
    headline: "Model entities & transitions as nodes/edges; choose BFS (unweighted), DFS (reachability), Topo Sort (DAG), or Dijkstra (non-negative weights).",
    signals: [
      "Grid islands, flood fill, multi-source spreading (Rotting Oranges, 01 Matrix → Multi-source BFS)",
      "Course prerequisites / build order / cycle in directed graph (Kahn's Topological Sort)",
      "Shortest transformation steps (Word Ladder → BFS)",
      "Shortest path with non-negative edge weights (Dijkstra + min-heap)",
    ],
    notThisWhen: "Edges have negative weights (use Bellman-Ford), or you only dynamically merge undirected components (use Union-Find).",
    invariant: "For BFS, mark nodes visited on enqueue (not dequeue) so each node enters the queue once; for Dijkstra, skip stale heap entries where `d > dist[u]`.",
    complexity: "O(V + E) BFS/DFS/Topo · O((V + E) log V) Dijkstra",
    pythonTools: "collections.deque, collections.defaultdict(list), heapq",
    skeleton: `q = deque(sources)
while q:
    u = q.popleft()
    for v in graph[u]:
        if v not in seen:
            seen.add(v)
            q.append(v)`,
    closeConfusions: ["Union Find", "Advanced Graphs", "2D Dynamic Programming"],
  },
  {
    category: "Union Find",
    shape: "Tree & Graph",
    seniorPriority: "must-know",
    headline: "Track dynamic undirected connected components and cycle creation in near-O(1) amortized time.",
    signals: [
      "Undirected edges added incrementally; count components or find redundant edge creating a cycle",
      "Equivalence classes (Accounts Merge, Satisfiability of Equations, Swappable indices)",
      "Kruskal's Minimum Spanning Tree",
    ],
    notThisWhen: "The graph is directed (cycle detection needs 3-color DFS or Kahn's) or you need shortest-path distances (use BFS/Dijkstra).",
    invariant: "Path compression flattens `find(x)` and union-by-size attaches the smaller root under the larger; component count decrements only when `find(a) != find(b)`.",
    complexity: "O(E · α(V)) ≈ O(E) time · O(V) space",
    pythonTools: "parent = list(range(n)), size = [1] * n",
    skeleton: `def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x`,
    closeConfusions: ["Graphs & Shortest Path", "Advanced Graphs", "Trees & BST"],
  },
  {
    category: "Advanced Graphs",
    shape: "Tree & Graph",
    seniorPriority: "high-yield",
    headline: "Reach for specialized graph algorithms when weights are negative, hops are bounded, or network reliability matters.",
    signals: [
      "Cheapest path with at most K stops or negative edge weights (Bellman-Ford / round-by-round relaxation)",
      "Connect all points/nodes with minimum total edge cost (Kruskal / Prim MST)",
      "Critical bridges / articulation points (Tarjan's low-link DFS)",
      "State-space Dijkstra where state is `(node, extra_constraint)`",
    ],
    notThisWhen: "Standard unweighted shortest path (plain BFS is faster and simpler).",
    invariant: "In Bellman-Ford, copy `prev_dist` each round so round `r` uses paths of at most `r` edges.",
    complexity: "O(K · E) Bellman-Ford · O(E log E) Kruskal · O(V + E) Tarjan",
    pythonTools: "heapq, Union-Find, edge list sorting",
    skeleton: `for _ in range(k + 1):
    nxt = dist[:]
    for u, v, w in edges:
        if dist[u] + w < nxt[v]:
            nxt[v] = dist[u] + w
    dist = nxt`,
    closeConfusions: ["Graphs & Shortest Path", "Union Find", "2D Dynamic Programming"],
  },
  {
    category: "1D Dynamic Programming",
    shape: "Optimization & DP",
    seniorPriority: "must-know",
    headline: "Compress exponential overlapping subproblems into a 1D state `dp[i]` depending on earlier states.",
    signals: [
      "'Count ways', 'Minimum cost', 'Maximum sum/profit', or 'Can you reach' over a sequence",
      "Choice at index `i` depends on `i-1`, `i-2`, or all `j < i` (House Robber, Coin Change, Word Break, LIS)",
      "Greedy fails because a locally optimal choice blocks a globally better combination",
    ],
    notThisWhen: "A local greedy choice can be proved safe via exchange argument (Greedy is O(1) space and simpler), or you must list all solutions (Backtracking).",
    invariant: "State `dp[i]` in plain English first (e.g., 'min coins to make amount i'), verify base case `dp[0]`, and check fill direction.",
    complexity: "O(n) to O(n²) time · O(n) or O(1) space",
    pythonTools: "functools.lru_cache(None) for top-down, 1D array/rolling vars for bottom-up",
    skeleton: `dp = [float('inf')] * (target + 1)
dp[0] = 0
for amt in range(1, target + 1):
    for c in coins:
        if amt >= c:
            dp[amt] = min(dp[amt], dp[amt - c] + 1)`,
    closeConfusions: ["Greedy Algorithms", "2D Dynamic Programming", "Backtracking & Recursion"],
  },
  {
    category: "2D Dynamic Programming",
    shape: "Optimization & DP",
    seniorPriority: "must-know",
    headline: "Track optimal/count state across two indices: two strings `(i, j)`, grid `(r, c)`, or `(item, capacity)`.",
    signals: [
      "Comparing/aligning two strings (LCS, Edit Distance, Regex/Wildcard matching, Interleaving)",
      "0/1 Knapsack or subset selection with capacity/target constraint",
      "Grid path counting/min-cost with directional moves (right/down)",
      "Stock trading with state machines `(day, holding/cooldown/transactions)`",
    ],
    notThisWhen: "Grid allows 4-directional movement with cycles (use BFS/Dijkstra, not plain grid DP unless strictly increasing values).",
    invariant: "Cell `dp[i][j]` solves the problem for prefix `s1[:i]` and `s2[:j]`; fill order ensures dependencies are computed first.",
    complexity: "O(m · n) time · O(m · n) or O(min(m, n)) rolling space",
    pythonTools: "2D list comprehension or `@lru_cache(None)` on `(i, j)`",
    skeleton: `dp = [[0] * (n + 1) for _ in range(m + 1)]
for i in range(1, m + 1):
    for j in range(1, n + 1):
        if a[i - 1] == b[j - 1]: dp[i][j] = dp[i - 1][j - 1] + 1
        else: dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])`,
    closeConfusions: ["1D Dynamic Programming", "Backtracking & Recursion", "Graphs & Shortest Path"],
  },
  {
    category: "Greedy Algorithms",
    shape: "Optimization & DP",
    seniorPriority: "must-know",
    headline: "Commit to a locally optimal choice at each step when an exchange argument guarantees optimality.",
    signals: [
      "Jump reachability, gas station circuit, activity selection, scheduling by earliest finish",
      "Can prove: replacing any other first move with the greedy move never makes the solution worse",
      "Usually O(n) single pass or O(n log n) after sorting",
    ],
    notThisWhen: "A counterexample breaks the local choice (classic check: test Coin Change `[1, 3, 4]` target `6` → Greedy gives `4+1+1` (3), optimal DP is `3+3` (2)).",
    invariant: "Explain the exchange argument or reachability envelope (`farthest`) to the interviewer before coding.",
    complexity: "O(n) or O(n log n) time · O(1) space",
    pythonTools: "sorted(), heapq",
    skeleton: `farthest = 0
for i, step in enumerate(nums):
    if i > farthest: return False
    farthest = max(farthest, i + step)
return True`,
    closeConfusions: ["1D Dynamic Programming", "Intervals & Sweepline", "Heaps & Priority Queues"],
  },
  {
    category: "Intervals & Sweepline",
    shape: "Intervals & Ordering",
    seniorPriority: "must-know",
    headline: "Sort intervals by start (merging/sweeping) or end (max non-overlapping), or sweep +1/-1 events.",
    signals: [
      "Merge overlapping intervals, insert interval, calendar conflicts",
      "Minimum meeting rooms / peak concurrency (sort starts & ends, or min-heap of end times)",
      "Remove minimum intervals to eliminate overlaps (sort by END time!)",
      "Skyline / offline queries over intervals",
    ],
    notThisWhen: "Intervals arrive online with dynamic updates and point/range queries (use Segment Tree / Interval Tree).",
    invariant: "Clarify immediately whether touching endpoints `[1,2]` and `[2,3]` count as overlapping.",
    complexity: "O(n log n) time · O(n) space",
    pythonTools: "intervals.sort(key=lambda x: x[0]), heapq for active end times",
    skeleton: `intervals.sort(key=lambda iv: iv[0])
merged = [intervals[0]]
for start, end in intervals[1:]:
    if start <= merged[-1][1]:
        merged[-1][1] = max(merged[-1][1], end)
    else:
        merged.append([start, end])`,
    closeConfusions: ["Greedy Algorithms", "Heaps & Priority Queues", "Sorting"],
  },
  {
    category: "Bit Manipulation",
    shape: "Math & Bits",
    seniorPriority: "high-yield",
    headline: "Use XOR cancellation, bitmasks, and bit tricks (`x & (x - 1)`) for O(1)-space state and parity.",
    signals: [
      "Every element appears twice except one/two (XOR cancels pairs)",
      "Power of two check, popcount, reverse bits, missing number in O(1) space",
      "Compact set representation over ≤ 20–26 items (e.g., lowercase alphabet bitmask)",
    ],
    notThisWhen: "General frequency counting where items repeat arbitrary times (use Hash Map).",
    invariant: "`x ^ x == 0`, `x ^ 0 == x`, and `x & (x - 1)` clears the lowest set bit.",
    complexity: "O(n) or O(log x) time · O(1) space",
    pythonTools: "int.bit_count(), bitwise &, |, ^, <<, >>",
    skeleton: `acc = 0
for x in nums:
    acc ^= x
return acc`,
    closeConfusions: ["Arrays & Hashing", "Math & Number Theory", "Advanced DP"],
  },
  {
    category: "Math & Number Theory",
    shape: "Math & Bits",
    seniorPriority: "stretch",
    headline: "Use algebraic structure (GCD, binary exponentiation, modular arithmetic, sieve) to avoid O(n) loops.",
    signals: [
      "Huge numeric bounds (`10^9` to `10^18`), primes, divisibility, LCM/GCD, fast power `x^n`",
      "Repeating decimal cycle detection or inclusion-exclusion counting",
    ],
    notThisWhen: "Constraints are small enough for direct DP or simulation.",
    invariant: "`gcd(a, b) == gcd(b, a % b)`; binary exponentiation halves the exponent every step.",
    complexity: "O(log n) or O(n log log n) sieve · O(1) to O(n) space",
    pythonTools: "math.gcd, math.lcm, pow(a, b, mod)",
    skeleton: `ans = 1
while exp > 0:
    if exp & 1: ans *= base
    base *= base
    exp >>= 1`,
    closeConfusions: ["Binary Search", "Bit Manipulation", "Math & Geometry"],
  },
  {
    category: "Math & Geometry",
    shape: "Math & Bits",
    seniorPriority: "high-yield",
    headline: "Reduce matrix transforms and coordinate problems to clean index mappings and cross products.",
    signals: [
      "In-place matrix rotation (transpose + reverse rows), spiral traversal, set matrix zeroes",
      "Collinear points (normalized slope via GCD), rectangle overlap area, convex hull",
    ],
    notThisWhen: "Grid problem is about shortest paths or connected regions (use BFS/DFS).",
    invariant: "Use integer GCD-reduced slopes `(dy, dx)` instead of floats to avoid precision bugs.",
    complexity: "O(m · n) matrix · O(n² ) collinear · O(n log n) convex hull",
    pythonTools: "math.gcd, tuple keys, zip(*matrix)",
    skeleton: `# Rotate NxN matrix 90° clockwise in place
for r in range(n):
    for c in range(r + 1, n):
        m[r][c], m[c][r] = m[c][r], m[r][c]
for row in m: row.reverse()`,
    closeConfusions: ["Arrays & Hashing", "Math & Number Theory", "Graphs & Shortest Path"],
  },
  {
    category: "Segment & Fenwick Trees",
    shape: "Data Structure Design",
    seniorPriority: "stretch",
    headline: "Answer range queries AND point/range updates both in O(log n).",
    signals: [
      "Interleaved array updates AND range sum/min/max queries with n ≤ 10⁵",
      "Count of smaller numbers after self / range sum count with coordinate compression",
    ],
    notThisWhen: "The array is static (no updates → Prefix Sums or Sparse Table are O(1) query and far simpler).",
    invariant: "Fenwick tree node `i` covers the last `i & -i` elements; Segment Tree node covers `[l, r]` split at `mid`.",
    complexity: "O(n) build · O(log n) query & update · O(n) space",
    pythonTools: "1-indexed Fenwick array, bisect for coordinate compression",
    skeleton: `def add(i, delta):
    while i <= n:
        bit[i] += delta
        i += i & -i
def query(i):
    s = 0
    while i > 0:
        s += bit[i]; i -= i & -i
    return s`,
    closeConfusions: ["Prefix Sums", "Sorting", "Binary Search"],
  },
  {
    category: "String Algorithms",
    shape: "Array & String",
    seniorPriority: "stretch",
    headline: "Reuse prefix/border information or rolling hashes so pattern matching never re-scans text.",
    signals: [
      "Linear-time exact substring search, repeated substring period, shortest palindrome prefix (KMP / Z-function)",
      "Longest duplicate substring (Binary Search on length + Rabin-Karp rolling hash)",
      "Palindromic substrings (Expand around center O(n²) or Manacher O(n))",
    ],
    notThisWhen: "Simple character frequency / anagram window (use Sliding Window + Hash Map).",
    invariant: "KMP `pi[i]` is the length of the longest proper prefix of `s[:i+1]` that is also a suffix.",
    complexity: "O(n + m) time · O(n) space",
    pythonTools: "Prefix function `pi`, rolling hash with large prime mod",
    skeleton: `pi = [0] * len(s)
for i in range(1, len(s)):
    k = pi[i - 1]
    while k and s[i] != s[k]: k = pi[k - 1]
    pi[i] = k + (s[i] == s[k])`,
    closeConfusions: ["Sliding Window", "Tries", "2D Dynamic Programming"],
  },
  {
    category: "Advanced DP",
    shape: "Optimization & DP",
    seniorPriority: "stretch",
    headline: "Model non-linear states: visited subsets (Bitmask DP), subranges `[l, r]` (Interval DP), or subtrees (Tree/Rerooting DP).",
    signals: [
      "n ≤ 16–20 assignment/TSP over subsets (Bitmask DP `dp[mask]`)",
      "Merging/bursting adjacent ranges where last action splits `[l, r]` (Interval DP)",
      "Aggregate answer for EVERY node as root of a tree (Rerooting Tree DP)",
    ],
    notThisWhen: "Linear 1D/2D prefix state already suffices.",
    invariant: "Fill order must strictly respect subproblem size (smaller bitmask popcount, shorter interval length, postorder then preorder on tree).",
    complexity: "O(2ⁿ · n²) bitmask · O(n³) interval · O(n) tree rerooting",
    pythonTools: "Bitmask `mask | (1 << i)`, `@lru_cache(None)`",
    skeleton: `for length in range(2, n + 1):
    for l in range(n - length + 1):
        r = l + length - 1
        for k in range(l, r):
            dp[l][r] = min(dp[l][r], dp[l][k] + dp[k + 1][r] + cost(l, k, r))`,
    closeConfusions: ["2D Dynamic Programming", "Backtracking & Recursion", "Trees & BST"],
  },
];

export const PATTERN_PLAYBOOK_MAP: Record<DSACategory, PatternPlaybook> = Object.fromEntries(
  PATTERN_PLAYBOOKS.map((p) => [p.category, p]),
) as Record<DSACategory, PatternPlaybook>;

/**
 * 8 classic 4+ YoE interview traps where picking the wrong sibling pattern costs 20 minutes.
 */
export const CONFUSED_PAIRS: ConfusedPair[] = [
  {
    id: "sw-vs-prefix",
    title: "Sliding Window vs Prefix Sum + Hash Map",
    left: {
      name: "Sliding Window",
      category: "Sliding Window",
      useWhen: "Values are non-negative (or frequency-based), so shrinking `left` monotonically moves the window toward/away from validity.",
      example: "Longest Substring Without Repeating Chars, Min Size Subarray Sum (positive ints)",
      complexity: "O(n) time · O(1) or O(alphabet) space",
    },
    right: {
      name: "Prefix Sum + Hash Map",
      category: "Prefix Sums",
      useWhen: "Array contains negative numbers or zeros, or asks to COUNT all subarrays summing to `k` / divisible by `k`.",
      example: "Subarray Sum Equals K (with negatives), Contiguous Binary Array",
      complexity: "O(n) time · O(n) space",
    },
    decidingQuestion: "Can shrinking the left edge ever make the sum LARGER (i.e., are negative numbers allowed)?",
    trapExample: "On `nums = [1, -1, 1, 1], k = 2`, a sliding window doesn't know whether shrinking `left` helps or hurts once sum exceeds `k` — prefix sums solve it cleanly in one pass.",
  },
  {
    id: "bfs-vs-dijkstra",
    title: "BFS vs Dijkstra vs Bellman-Ford",
    left: {
      name: "BFS (Queue)",
      category: "Graphs & Shortest Path",
      useWhen: "Every edge has equal cost (1 step). First time a node is enqueued IS its shortest distance.",
      example: "Rotting Oranges, Word Ladder, Shortest Path in Binary Matrix",
      complexity: "O(V + E) time",
    },
    right: {
      name: "Dijkstra / Bellman-Ford",
      category: "Advanced Graphs",
      useWhen: "Non-negative weights → Dijkstra (min-heap). Negative weights or 'at most K stops' → Bellman-Ford.",
      example: "Network Delay Time (Dijkstra), Cheapest Flights Within K Stops (Bellman-Ford)",
      complexity: "O((V+E) log V) or O(K·E)",
    },
    decidingQuestion: "Are edge weights uniform (1), non-negative arbitrary, or negative / hop-bounded?",
    trapExample: "Using plain Dijkstra on negative edges locks in a wrong distance early; using plain Dijkstra with a K-stop cap discards a slightly costlier path that uses fewer hops and can still reach the target!",
  },
  {
    id: "greedy-vs-dp",
    title: "Greedy vs Dynamic Programming",
    left: {
      name: "Greedy",
      category: "Greedy Algorithms",
      useWhen: "You can prove an exchange argument: taking the local best (earliest end, farthest jump) never blocks an optimal global solution.",
      example: "Jump Game, Merge Intervals, Non-overlapping Intervals, Gas Station",
      complexity: "O(n) or O(n log n) · O(1) space",
    },
    right: {
      name: "Dynamic Programming",
      category: "1D Dynamic Programming",
      useWhen: "Local choices interact with future constraints, so you must compare overlapping subproblems.",
      example: "Coin Change, House Robber, Partition Equal Subset Sum, Word Break",
      complexity: "O(n·k) or O(n²)",
    },
    decidingQuestion: "Can you construct a 3-element counterexample where the greedy choice fails?",
    trapExample: "Always test a quick counterexample out loud! For Coin Change with coins `[1, 3, 4]` and `amount = 6`, greedy picks `4 + 1 + 1` (3 coins), whereas DP finds `3 + 3` (2 coins).",
  },
  {
    id: "backtracking-vs-dp",
    title: "Backtracking vs Dynamic Programming",
    left: {
      name: "Backtracking",
      category: "Backtracking & Recursion",
      useWhen: "The prompt asks to RETURN EVERY valid combination, permutation, subset, or path (and `n ≤ 20`).",
      example: "Subsets, Permutations, Combination Sum, Palindrome Partitioning",
      complexity: "Exponential in output size",
    },
    right: {
      name: "Dynamic Programming",
      category: "1D Dynamic Programming",
      useWhen: "The prompt asks for the COUNT, MIN, MAX, or True/False existence (and `n` is too large for recursion without memoization).",
      example: "Coin Change II (count ways), Unique Paths, Word Break (boolean)",
      complexity: "Polynomial O(n·k) / O(n·m)",
    },
    decidingQuestion: "Do I need the actual list of all solutions, or just a single number / boolean?",
    trapExample: "Writing backtracking for 'how many ways to climb 45 stairs' or 'Coin Change II' times out immediately — recognizing 'count ways' immediately signals DP.",
  },
  {
    id: "two-pointers-vs-hash",
    title: "Two Pointers vs Hash Map",
    left: {
      name: "Two Pointers",
      category: "Two Pointers",
      useWhen: "Input is sorted (or sorting is allowed), O(1) space is valued, or you need 3Sum/4Sum without duplicate triplets.",
      example: "Two Sum II, 3Sum, Container With Most Water, Valid Palindrome",
      complexity: "O(n) or O(n log n) · O(1) space",
    },
    right: {
      name: "Hash Map / Set",
      category: "Arrays & Hashing",
      useWhen: "Input is unsorted, you must return original indices in O(n), or you're matching frequencies/signatures.",
      example: "Two Sum, Group Anagrams, Longest Consecutive Sequence",
      complexity: "O(n) time · O(n) space",
    },
    decidingQuestion: "Is the array already sorted (or can I afford O(n log n) sorting without losing needed indices)?",
    trapExample: "For 3Sum, hashing causes messy duplicate-triplet deduping; sorting + two pointers makes skipping duplicates (`nums[i] == nums[i-1]`) trivial and clean.",
  },
  {
    id: "mono-stack-vs-heap",
    title: "Monotonic Stack / Deque vs Heap",
    left: {
      name: "Monotonic Stack / Deque",
      category: "Stack & Monotonic Queue",
      useWhen: "You care about NEAREST greater/smaller neighbor or max/min inside a fixed contiguous sliding window.",
      example: "Daily Temperatures, Largest Rectangle in Histogram, Sliding Window Maximum",
      complexity: "O(n) time",
    },
    right: {
      name: "Heap (Priority Queue)",
      category: "Heaps & Priority Queues",
      useWhen: "You need global Top-K, K-th largest, merging K streams, or picking the best item among arbitrary active candidates.",
      example: "Kth Largest Element, Merge K Sorted Lists, Find Median from Data Stream",
      complexity: "O(n log k) time",
    },
    decidingQuestion: "Are elements invalidated by positional dominance/window expiry (monotonic deque/stack), or do I need global rank order (heap)?",
    trapExample: "Sliding Window Maximum with a heap is O(n log n) with lazy deletion, whereas a monotonic deque drops dominated/expired indices in strict O(n).",
  },
  {
    id: "uf-vs-dfs",
    title: "Union-Find vs DFS / BFS",
    left: {
      name: "Union-Find (DSU)",
      category: "Union Find",
      useWhen: "Undirected edges arrive dynamically, you're merging equivalence groups, detecting undirected cycles, or building Kruskal MST.",
      example: "Redundant Connection, Accounts Merge, Number of Islands II (online)",
      complexity: "O(E · α(V)) time",
    },
    right: {
      name: "DFS / BFS",
      category: "Graphs & Shortest Path",
      useWhen: "Graph is directed (topological sort, directed cycle), or you need shortest path length / actual traversal path.",
      example: "Course Schedule, Clone Graph, Pacific Atlantic Water Flow",
      complexity: "O(V + E) time",
    },
    decidingQuestion: "Is the graph directed or do I need shortest paths? If yes, Union-Find cannot do it.",
    trapExample: "Candidates sometimes try Union-Find for Course Schedule (a directed graph) — Union-Find ignores edge direction and falsely flags diamonds (`A→B, A→C, B→D, C→D`) as cycles!",
  },
  {
    id: "bs-array-vs-answer",
    title: "Binary Search on Index vs Binary Search on Answer",
    left: {
      name: "Binary Search on Array",
      category: "Binary Search",
      useWhen: "Looking up a value or boundary directly inside a sorted or rotated-sorted array.",
      example: "Search in Rotated Sorted Array, Find First and Last Position, Search 2D Matrix",
      complexity: "O(log n) time",
    },
    right: {
      name: "Binary Search on Answer Space",
      category: "Binary Search",
      useWhen: "Prompt asks to 'minimize the maximum' or 'maximize the minimum' and you can check if candidate answer `mid` is feasible in O(n).",
      example: "Koko Eating Bananas, Capacity to Ship Packages, Split Array Largest Sum",
      complexity: "O(n log(max - min)) time",
    },
    decidingQuestion: "Even if the input array isn't sorted, is `feasible(answer)` monotonic (False, False, ..., True, True)?",
    trapExample: "Many engineers jump to O(n²·k) DP for 'Split Array Largest Sum' or 'Ship Packages in D Days' when Binary Search on Answer solves it in O(n log(sum)) with 15 lines of code.",
  },
];
