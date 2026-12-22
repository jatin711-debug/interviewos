import type { PyGuide } from "./types";

const py = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const ALGORITHM_GUIDES: Record<string, PyGuide> = {
  "big-o": {
    level: "Intermediate",
    analogy: "You are looking for a name in a printed phone book with a million entries. Reading it line by line could take a million checks. Opening it in the middle, throwing away the half that can't contain the name, and repeating takes about 20. Buying a book twice as thick doubles the first method and adds one check to the second. Big O describes that difference in growth.",
    explain: [
      "Timing code with a stopwatch tells you about one computer and one input. In an interview you want to know what happens as the input gets bigger. So we count steps as a formula in **n**, the size of the input, and look at how the formula grows. **Big O** is the notation for that growth. Strictly speaking it is an upper bound: the steps grow no faster than this.",
      "Big O ignores constant factors and smaller terms. A loop that does `3n + 10` steps is `O(n)`, because for large `n` the shape matters more than the 3 or the 10. The quickest way to understand each class is to ask what happens when `n` doubles. `O(1)` doesn't change. `O(log n)` gains one step. `O(n)` doubles. `O(n log n)` slightly more than doubles. `O(n²)` becomes four times as large.",
      "The difference is easy to feel at `n = 100,000`. `O(n)` is a hundred thousand steps, which Python finishes in a fraction of a second. `O(n²)` is ten billion, which takes many minutes or longer. That is why interviewers tell you the input size: it tells you which class you need.",
      "To work out the cost, follow the loops. Loops one after another **add**: `O(n) + O(n)` is still `O(n)`. Loops inside each other **multiply**: `n` passes that each do `n` steps give `O(n²)`. An inner loop that starts at `i + 1` does about half the work, `n(n - 1) / 2` steps, but half is a constant factor, so it is still `O(n²)`.",
      "Some loops are hidden inside one short line. `x in some_list` may check every item, so it is `O(n)`. Copying a slice of `k` items is `O(k)`, `items.pop(0)` shifts all the other items, and `sorted(items)` is `O(n log n)`. A set or dictionary lookup is `O(1)` on average. **On average** matters: if many keys land in the same place, a lookup can degrade to `O(n)`, although this is rare in practice.",
      "**Space complexity** is the same idea for memory. Count the extra structures you create, and count waiting recursive calls too. Say separately how large the output is, since you can't avoid building what was asked for. Finally, always define your letters. With two lists of different sizes, `O(n + m)` is more honest than `O(n)`.",
    ],
    simpleCode: py`
def halving(n):
    """Throw away half each time: O(log n)."""
    steps = 0
    while n > 1:
        n //= 2
        steps += 1
    return steps

def one_loop(n):
    """Look at each item once: O(n)."""
    steps = 0
    for _ in range(n):
        steps += 1
    return steps

def all_pairs(n):
    """Compare each item with every later one: O(n squared)."""
    steps = 0
    for i in range(n):
        for j in range(i + 1, n):
            steps += 1
    return steps

# Double n each time and watch how each column grows.
print("n halving one_loop all_pairs")
for n in (8, 16, 32, 64):
    print(n, halving(n), one_loop(n), all_pairs(n))
`,
    simpleOutput: `n halving one_loop all_pairs
8 3 8 28
16 4 16 120
32 5 32 496
64 6 64 2016`,
    codeNotes: [
      "Each function does nothing except count its own steps, so you can see the growth without a stopwatch.",
      "`halving` gains one step each time `n` doubles: 3, 4, 5, 6. That is what logarithmic growth looks like.",
      "`one_loop` doubles whenever `n` doubles. The steps are equal to `n`.",
      "`all_pairs` goes 28, 120, 496, 2016. Each value is roughly four times the one before, and it gets closer to exactly four as `n` grows. That is quadratic growth.",
    ],
    exampleNotes: [
      "The outer loop picks a position `i`. The inner loop starts at `i + 1`, so each pair appears once and no item is paired with itself.",
      "For `[1, 2, 3]` the inner loop runs 2, then 1, then 0 times. That makes 3 pairs, which matches `n(n - 1) / 2` for `n = 3`.",
      "`append` is `O(1)` when averaged over many calls, so the pairs decide the cost: `O(n²)` time.",
      "`result` holds every pair, so the output takes `O(n²)` space as well. Apart from the output, the function uses only a few variables, which is `O(1)`.",
      "If you replaced `append` with `yield`, the pairs would come out one at a time and the memory would drop to `O(1)`. The time would still be `O(n²)`, because every pair still has to be produced.",
    ],
    mistakes: [
      { text: "Missing a hidden loop. `x in allowed` walks through a list, so inside another loop the total is `O(n × m)`. Convert the list to a set once and each check becomes `O(1)` on average.", wrong: `# allowed is a list\nkept = [x for x in items if x in allowed]`, right: `allowed_set = set(allowed)\nkept = [x for x in items if x in allowed_set]` },
      { text: "Taking items from the front of a list. Every `pop(0)` moves all remaining items one place, so emptying the list is `O(n²)`. A `deque` removes from the front in `O(1)`.", wrong: `queue = list(items)\nwhile queue:\n    item = queue.pop(0)`, right: `from collections import deque\nqueue = deque(items)\nwhile queue:\n    item = queue.popleft()` },
      { text: "Calling any code with two loops `O(n²)`. Two loops one after the other are `O(n)`. Only nested work multiplies, and even then you should check how often the inner loop really runs in total." },
    ],
    takeaways: [
      "Big O describes how the work grows with `n`, not how many seconds it takes.",
      "Steps in sequence add; nested steps multiply; constants are dropped.",
      "`in` on a list is `O(n)`; `in` on a set or dictionary is `O(1)` on average.",
      "State time, extra space and output size separately, and say what `n` means.",
    ],
    interview: {
      question: "What is the time complexity of looking up a key in a Python dictionary?",
      answer: "It is O(1) on average. Python uses the key's hash to go almost directly to the right slot, so the time doesn't depend on how many keys there are. In the worst case, when many keys collide, it can be O(n), but that is rare with ordinary keys. Hashing the key has a cost too: for a long string, computing the hash the first time takes time proportional to its length.",
    },
    solutionNotes: [
      "The slow version asks, for every item, \"which later items complete the pair?\" and searches for them. This version asks \"how many earlier items complete the pair?\" and looks the answer up.",
      "`seen` maps each value to how many times it has appeared so far. `seen.get(target - value, 0)` gives the number of earlier partners, or 0 if there are none.",
      "The count is added before `value` is stored. This way an item is never paired with itself, and each pair is counted once, when its second member arrives.",
      "Counts handle duplicates. For `[2, 2, 2]` and target 4, the three items find 0, 1 and 2 earlier partners, which adds up to 3. A set could not tell you that.",
      "One pass with average `O(1)` dictionary work gives `O(n)` time. The price is `O(n)` extra space for `seen`. Empty and single-value lists find no partners, so they return 0.",
    ],
  },

  "recursion": {
    level: "Intermediate",
    analogy: "You are in a long queue and want to know your position, but you can only see the person in front of you. You ask them for theirs. They don't know either, so they ask the person in front of them, and so on. The first person can see they are number 1 and says so. Then each person adds one and passes the answer back, until it reaches you.",
    explain: [
      "A **recursive** function is a function that calls itself on a smaller version of the same problem. It fits data that contains smaller copies of itself: a folder holds folders, a list holds lists, and a tree node holds smaller trees. A loop is awkward there, because you can't know the number of levels in advance.",
      "Every recursive function needs two parts. The **base case** is an input so small that you can answer it directly, like the first person in the queue. The **recursive case** reduces the problem and calls the function again. Each call must move closer to the base case. If it doesn't, the calls never stop on their own, and Python ends them with a `RecursionError`.",
      "Python keeps track of unfinished calls on the **call stack**. Each call gets its own **frame**, a small record with its own local variables and the place to continue from. When a function calls itself, the current frame waits on the stack until the inner call returns. So the calls go down to the base case first, and the answers are combined on the way back up, last call first.",
      "You don't have to follow every level in your head. State in one sentence what the function returns, such as \"`digit_sum(n)` returns the sum of the digits of `n`\". Then assume the smaller call already keeps that promise, and only check your own step: the last digit plus the digit sum of the rest is the digit sum of `n`.",
      "Waiting frames use memory, so recursion that goes `d` levels deep needs `O(d)` space even if you create no lists. CPython also limits the depth, by default to about 1,000 calls. That is plenty for a balanced tree, where a million nodes are only about 20 levels deep. It is not enough to go through a list of 10,000 items one call at a time. Use a loop for that, or keep your own stack in a list.",
      "Watch for repeated work as well. The simple recursive Fibonacci, `fib(n - 1) + fib(n - 2)`, solves the same small cases again and again: `fib(30)` makes about 2.7 million calls to find 31 different answers. When the same inputs keep coming back, store the answers with a cache such as `functools.cache`. This is the first step towards **dynamic programming**.",
    ],
    simpleCode: py`
def digit_sum(n, depth=0):
    """Return the sum of the digits of n, showing each call."""
    pad = "  " * depth
    print(f"{pad}digit_sum({n})")

    # Base case: one digit is its own sum.
    if n < 10:
        print(f"{pad}returns {n}")
        return n

    # Recursive case: the last digit plus the sum of the rest.
    answer = n % 10 + digit_sum(n // 10, depth + 1)
    print(f"{pad}returns {answer}")
    return answer

print(digit_sum(472))

# Recursion also fits nested data: a folder holds files or folders.
folder = {"a.txt": 3, "photos": {"b.jpg": 10, "old": {"c.jpg": 7}}}

def size(item):
    if isinstance(item, int):      # base case: a file has a size
        return item
    return sum(size(child) for child in item.values())

print(size(folder))
`,
    simpleOutput: `digit_sum(472)
  digit_sum(47)
    digit_sum(4)
    returns 4
  returns 11
returns 13
13
20`,
    codeNotes: [
      "The indentation shows the depth. The calls go down first, from 472 to 47 to 4, before anything is returned.",
      "`n % 10` is the last digit and `n // 10` is the number without it. Every call therefore has one digit fewer, which guarantees that the base case is reached.",
      "The answers come back in the opposite order: 4, then 7 + 4 = 11, then 2 + 11 = 13. Each call has its own `n` and `answer`, so they don't overwrite each other.",
      "`size` has the same two parts. A file is the base case. For a folder, the function adds up the sizes of whatever is inside, however deeply it is nested: 3 + 10 + 7 = 20.",
    ],
    exampleNotes: [
      "`if n <= 1: return 1` is the base case. It covers 1 and also 0, since `0!` is 1 by definition.",
      "`return n * factorial(n - 1)` is the recursive case. The multiplication can't happen until the inner call has returned, so this frame has to wait.",
      "`factorial(5)` waits for `factorial(4)`, which waits for `factorial(3)`, down to `factorial(1)`. At that moment five frames are on the stack.",
      "On the way back the results are 1, 2, 6, 24 and finally 120.",
      "The function makes `n` calls, so it needs `O(n)` stack space. A large input such as `factorial(5000)` goes past the default limit in CPython 3.13 and raises a `RecursionError`. A loop would not.",
    ],
    mistakes: [
      { text: "Ignoring what the recursive call returns. The inner call does its work, but its result is thrown away and the outer call returns `None`.", wrong: `def last_digit_down(n):\n    if n < 10:\n        return n\n    last_digit_down(n // 10)`, right: `def last_digit_down(n):\n    if n < 10:\n        return n\n    return last_digit_down(n // 10)` },
      { text: "A base case that the calls can jump over. Starting from 5, the first version goes 5, 3, 1, -1 and never equals 0, so it ends in a `RecursionError`. Use a condition that also catches everything past the end.", wrong: `def add_down(n):\n    if n == 0:\n        return 0\n    return n + add_down(n - 2)`, right: `def add_down(n):\n    if n <= 0:\n        return 0\n    return n + add_down(n - 2)` },
      { text: "Using recursion to go through a long, flat list. It adds one frame per item and fails after about 1,000. A loop has no such limit and is easier to read.", wrong: `def total(values):\n    if not values:\n        return 0\n    return values[0] + total(values[1:])`, right: `def total(values):\n    result = 0\n    for value in values:\n        result += value\n    return result` },
    ],
    takeaways: [
      "You need a base case, and every call must move towards it.",
      "Write down what the function returns, then trust the smaller call to do that.",
      "Depth costs memory: `d` waiting calls use `O(d)` space.",
      "CPython stops at about 1,000 nested calls by default.",
      "If the same inputs repeat, add a cache.",
    ],
    interview: {
      question: "When would you avoid recursion in Python?",
      answer: "I avoid it when the depth can grow with the input size, such as walking a long linked list or a badly unbalanced tree. CPython limits the call stack to about 1,000 frames by default, and it doesn't optimise tail calls, so deep recursion raises a RecursionError. In those cases I use a loop or keep an explicit stack in a list. I still like recursion for balanced trees, nested data and backtracking, where the depth is small and the code follows the shape of the problem.",
    },
    solutionNotes: [
      "The promise is: `flatten(items)` returns a new flat list of everything in `items`. Each call starts its own empty `result`, so the input is never changed.",
      "`isinstance(item, list)` decides which case applies. Anything that isn't a list is the base case and is added with `append`. Strings and tuples stay whole because they aren't lists.",
      "A nested list goes to `flatten(item)`, which returns a flat list. `extend` adds its values one by one. `append` would add the list itself, and the result would still be nested.",
      "An empty list needs no special case. The loop doesn't run, `[]` comes back, and extending with `[]` adds nothing.",
      "The stack depth equals the nesting depth, not the number of items. 200 levels are safely below the limit.",
    ],
  },

  "iterators-generators": {
    level: "Intermediate",
    analogy: "One cook makes a hundred pancakes in advance and hands you the whole stack. Another cook makes one when you ask, then waits with the pan in hand, ready to continue. The second needs only one plate, and if you stop after three, no batter is wasted. But a pancake you have eaten is gone, and when the batter runs out, that's the end. A list is the stack; a generator is the second cook.",
    explain: [
      "An **iterable** is anything you can loop over: a list, a string, a dictionary, a file. An **iterator** is the object that does the walking. It remembers a position and hands out one value each time you call `next()` on it. When it has nothing left, it raises `StopIteration`. A `for` loop does all this for you: it calls `iter(...)` to get an iterator, calls `next()` again and again, and stops quietly at `StopIteration`.",
      "The distinction matters because an iterator can be used once. A list gives you a fresh iterator for every loop, so you can loop over it many times. An iterator is its own iterator, so a second loop continues where the first one stopped, which is usually at the end.",
      "A **generator function** is the easy way to write your own iterator. It is a function with `yield` in it. Calling it runs none of its code; you only get a **generator** back. The first `next()` runs the body as far as the first `yield`, hands out that value and pauses. The next one continues from that exact place, with all local variables still there. When the function ends, the generator is finished.",
      "This is called **lazy** evaluation: values are made when they are needed, not before. It saves memory, because you hold one item instead of a million. It saves time, because if you stop early the rest is never calculated. And it makes endless sequences possible, since nobody asks for all of them.",
      "Generators also connect well. You can pass one to another, so that one reads lines, the next picks out the errors and a third takes the first ten. Each item travels through the whole chain before the next one is read, so a very large file never has to fit in memory.",
      "Laziness has costs. A generator has no length and no indexing, and it can't be restarted. Errors appear late as well: if the body checks its arguments, the check runs at the first `next()`, not at the call, and that may be far away in the code. When you need the values more than once, or want errors immediately, build a list.",
    ],
    simpleCode: py`
from itertools import islice

# An iterator hands out one value at a time, then it is finished.
walker = iter(["a", "b"])
print(next(walker), next(walker))
print(next(walker, "nothing left"))   # the default avoids StopIteration

# yield pauses the function and hands out a value.
def countdown(n):
    print("(started)")
    while n > 0:
        yield n
        n -= 1
    print("(finished)")

stream = countdown(2)
print("created, but nothing has run yet")
print(next(stream))
for value in stream:                  # continues after the first value
    print(value)

# An endless sequence is fine if you take only what you need.
def evens():
    n = 0
    while True:
        yield n
        n += 2

print(list(islice(evens(), 4)))
`,
    simpleOutput: `a b
nothing left
created, but nothing has run yet
(started)
2
1
(finished)
[0, 2, 4, 6]`,
    codeNotes: [
      "`iter([...])` gives an iterator over the list. The third `next` has nothing left to return, so it gives the default we supplied. Without the default it would raise `StopIteration`.",
      "`countdown(2)` creates the generator, but `(started)` is not printed until the first `next(stream)`. Calling a generator function doesn't run its body.",
      "`next(stream)` returns 2 and pauses at the `yield`. The `for` loop then continues from that place, so it prints only 1.",
      "`(finished)` appears when the loop asks for another value. The function runs to its end, and the `for` loop stops.",
      "`evens()` would never end on its own. `islice(evens(), 4)` asks for four values and then stops asking, so the result is `[0, 2, 4, 6]`.",
    ],
    exampleNotes: [
      "`squares` contains `yield`, so it is a generator function. `squares(4)` returns a generator, and no square has been calculated at that point.",
      "`next(stream)` runs the body to the first `yield` and prints 0. The function pauses with `n` equal to 0.",
      "`list(stream)` asks for everything that remains. The loop continues with `n` as 1, 2 and 3, which gives `[1, 4, 9]`.",
      "The 0 isn't in that list because it has already been handed out. A second `list(stream)` would give `[]`.",
    ],
    mistakes: [
      { text: "Going through a generator twice. `sum` uses up every value, so `max` then receives an empty sequence and raises a `ValueError`.", wrong: `stream = (n * n for n in range(4))\nprint(sum(stream))\nprint(max(stream))`, right: `values = [n * n for n in range(4)]\nprint(sum(values))\nprint(max(values))` },
      { text: "Expecting a generator function to check its arguments when it is called. The check below waits until someone asks for the first value. To fail immediately, check in a normal function that then returns the generator.", wrong: `def chunked(items, size):\n    if size < 1:\n        raise ValueError("bad size")\n    yield from make_chunks(items, size)`, right: `def chunked(items, size):\n    if size < 1:\n        raise ValueError("bad size")\n    return make_chunks(items, size)` },
      { text: "Turning the input into a list inside a generator. That reads everything before the first value comes out, which loses the benefit and never finishes on an endless input.", wrong: `def doubled(items):\n    for item in list(items):\n        yield item * 2`, right: `def doubled(items):\n    for item in items:\n        yield item * 2` },
    ],
    takeaways: [
      "An iterable can give you an iterator; an iterator hands out values once and is then empty.",
      "Calling a generator function runs nothing until the first value is requested.",
      "`yield` pauses the function and keeps its local variables.",
      "Use a generator for large or endless streams, and a list when you need length, indexing or a second pass.",
    ],
    interview: {
      question: "What is the difference between an iterable and an iterator?",
      answer: "An iterable is anything that can give you an iterator when you call iter on it, such as a list or a string. An iterator is the object that produces the values: next gives the following one, and StopIteration signals the end. A list can create a new iterator for every loop, so you can loop over it repeatedly. An iterator returns itself from iter, so once it's exhausted it stays empty, and generators behave the same way.",
    },
    solutionNotes: [
      "Because the function contains `yield`, all of it is lazy, including the size check. The `ValueError` appears when iteration starts, which the task allows.",
      "The `for` loop takes one item at a time from any iterable. It never needs a length or a slice, so it works on strings, ranges, other generators and endless streams.",
      "When `chunk` reaches `size`, it is yielded and the function pauses there. No further input is read until the caller asks for the next chunk, which is what the laziness test checks.",
      "`chunk = []` creates a new list. `chunk.clear()` would be a bug, because the caller still holds the list that was yielded and would see it become empty.",
      "`if chunk:` after the loop yields a shorter final chunk. When the items divide evenly, or the input is empty, the list is empty and nothing extra is yielded.",
    ],
  },

  "patterns": {
    level: "Intermediate",
    analogy: "A good mechanic doesn't start by swapping parts. They ask when the noise happens, compare it with faults they have seen before, fix the likely cause, and then take the car for a drive that includes a hill and a rough road. Solving an interview problem works the same way: ask questions, recognise the pattern, write the fix, and test the awkward cases.",
    explain: [
      "Most interview problems use a small number of ideas. You need a routine that leads you from the question to one of them. Start by making the question precise. How large can the input be? Is it sorted? Can it contain duplicates or negative numbers? May I change it? What should I return if there is no answer?",
      "Next, describe the obvious solution, even if it is slow, and give its cost. This is called **brute force**. It shows that you understood the question and where the time goes. To find two numbers that add up to a target, brute force compares every pair. The wasted work is searching the same earlier numbers again and again. Naming the wasted work usually points to the better method.",
      "Then match the clues to a pattern. \"Have I seen this value before?\" suggests a **hash map** or a set. A sorted list where you look for a pair suggests **two pointers**, one at each end, moving towards each other. The longest or shortest run of neighbouring items suggests a **sliding window**. The fewest steps between two places, when every step costs the same, suggests **breadth-first search** (BFS).",
      "A **sliding window** is a range with a `left` and a `right` end. The right end moves forward to add an item. While the window breaks the rule, the left end moves forward to remove items. Both ends only ever go forward, so each item enters once and leaves at most once. That is `O(n)` in total, even though there is a loop inside a loop.",
      "Before you write the loop, state its **invariant**: a sentence that is true each time the loop comes round. For example, \"`seen` holds exactly the values before the current one\". It tells you the right order of the lines, and it explains why your code is correct.",
      "Finally, test by hand before you say you are finished. Trace one small example. Then try an empty input, a single item, duplicates, values exactly on the limit, and negative numbers if they are allowed. Finish by giving the time and space cost.",
    ],
    simpleCode: py`
def find_pair(numbers, target):
    """Find two values in a SORTED list that add up to target."""
    left = 0
    right = len(numbers) - 1

    # Invariant: if a pair exists, it lies between left and right.
    while left < right:
        total = numbers[left] + numbers[right]
        print(f"{numbers[left]} + {numbers[right]} = {total}")
        if total == target:
            return (numbers[left], numbers[right])
        if total < target:
            left += 1       # too small: we need a bigger number
        else:
            right -= 1      # too big: we need a smaller number
    return None

print(find_pair([1, 3, 4, 8, 11], 11))

# Edge cases: empty, a single item, duplicates.
print(find_pair([], 5))
print(find_pair([4], 8))
print(find_pair([4, 4], 8))
`,
    simpleOutput: `1 + 11 = 12
1 + 8 = 9
3 + 8 = 11
(3, 8)
None
None
4 + 4 = 8
(4, 4)`,
    codeNotes: [
      "This is the two-pointer pattern. `left` starts at the smallest value and `right` at the largest.",
      "1 + 11 = 12 is too big. Because the list is sorted, 11 would be too big with every other number as well, so it can be ruled out for good and `right` moves in.",
      "1 + 8 = 9 is too small, so 1 can be ruled out and `left` moves. Then 3 + 8 = 11 is the answer. Three checks were enough; brute force has up to 10 pairs to try.",
      "For an empty list `right` is -1, and for a single item both pointers are 0. In both cases `left < right` is false and the function returns `None`.",
      "`[4, 4]` works because the pointers are at two different positions, even though the values are equal.",
    ],
    exampleNotes: [
      "This solves the pair problem for an unsorted list. It uses a set called `seen` for the values it has already passed.",
      "For each `value`, the only number that completes the pair is `target - value`. Asking whether that number is in the set takes `O(1)` on average, so one pass is enough.",
      "The invariant is that `seen` holds exactly the values before the current one. It holds because the check comes before `seen.add(value)`.",
      "For `[3, 3]` and 6, the first 3 finds an empty set and is stored. The second 3 finds the first, so the result is `True`.",
      "For `[3]` and 6, the only 3 looks for another 3 and finds none, so the result is `False`. The cost is `O(n)` time and `O(n)` space.",
    ],
    mistakes: [
      { text: "Storing the value before checking. The item then finds itself, so `[3]` with target 6 wrongly gives `True`.", wrong: `seen.add(value)\nif target - value in seen:\n    print("found")`, right: `if target - value in seen:\n    print("found")\nseen.add(value)` },
      { text: "Using two pointers on a list that isn't sorted. Ruling out an item is only valid when everything on one side is smaller or larger. With `[8, 1, 4]` and target 5, the method misses 1 + 4.", wrong: `find_pair([8, 1, 4], 5)`, right: `find_pair(sorted([8, 1, 4]), 5)` },
      { text: "Using a shrinking window for sums that can include negative numbers. The window works because adding an item can never lower the total, so once it is over the limit, only removing items helps. A negative number breaks that reasoning, and a method such as prefix sums is needed instead." },
    ],
    takeaways: [
      "Ask about size, order, duplicates, negatives and the \"no answer\" case before coding.",
      "Describe brute force first, then name the repeated work you want to remove.",
      "Match clues to patterns: seen before, sorted pair, neighbouring run, fewest steps.",
      "State the loop invariant. It gives you the line order and the proof.",
      "Test empty, single, duplicate and boundary inputs by hand.",
    ],
    interview: {
      question: "How do you approach a problem you have never seen before?",
      answer: "I restate the problem and ask about input size, ordering, duplicates and what to return when there is no answer. Then I describe the brute-force solution and its cost, and look for the work it repeats. That usually points to a structure or pattern, such as a hash map for lookups or a sliding window for neighbouring items. I explain the improved plan and its complexity before I write code. Then I trace a small example and the edge cases.",
    },
    solutionNotes: [
      "`best = total = left = 0` sets all three to 0. The invariant is that `total` is always the sum of `costs[left]` to `costs[right]`, the current window.",
      "Each pass adds one cost on the right. If the window is now too expensive, the inner `while` removes items from the left until it fits. It may have to repeat, because one expensive item can push out several cheap ones.",
      "`right - left + 1` is the number of items in the window. If one item alone is over budget, `left` moves past `right` and the length is 0.",
      "The inner loop can't run off the end of the list. An empty window has a total of 0, and 0 is never over a non-negative budget. An empty list skips the outer loop and returns 0.",
      "`left` only moves forward, at most `n` times over the whole run. The total cost is therefore `O(n)` time and `O(1)` extra space, so 100,000 costs are quick.",
    ],
  },
};
