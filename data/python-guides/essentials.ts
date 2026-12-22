import type { PyGuide } from "./types";

const py = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const ESSENTIALS_GUIDES: Record<string, PyGuide> = {
  "numbers-operators": {
    level: "Beginner",
    analogy: "You are packing 17 eggs into boxes of 5. You fill 3 boxes and have 2 eggs left over. `//` counts the full boxes and `%` counts the leftovers. `/` answers a different question: how many boxes' worth of eggs you have if a part-filled box counts too, which is 3.4.",
    explain: [
      "Python has two kinds of division because we ask two kinds of question. `/` is **true division**. It keeps the fraction and always gives a `float`, so `17 / 5` is `3.4` and even `10 / 5` is `2.0`. `//` is **floor division**. It rounds the answer down to a whole number, so `17 // 5` is `3`.",
      "`%` is called **modulo**, and it gives the remainder: `17 % 5` is `2`. The remainder tells you more than it seems to. `n % 2 == 0` tests whether `n` is even, and `(22 + 5) % 24` is `3`, the hour you reach five hours after 22:00. When you want both answers, `divmod(17, 5)` returns them together as `(3, 2)`.",
      "Negative numbers surprise people. Floor means \"down, towards negative infinity\", not \"drop the decimals\". `-17 / 5` is `-3.4`, and rounding down gives `-4`. The remainder has to fit, because Python promises that `(a // b) * b + a % b` equals `a`. Since `-4 * 5` is `-20`, you need `3` more to reach `-17`, so `-17 % 5` is `3`. With a positive divisor, the remainder is never negative.",
      "A `float` is stored in binary with a limited number of digits. `0.1` has no exact binary form, in the same way that one third has no exact decimal form. Python stores the closest value it can, and the tiny errors show up when you add: `0.1 + 0.2` gives `0.30000000000000004`. So don't test calculated floats with `==`. Use `math.isclose(a, b)`, which allows a very small difference.",
      "For money, \"very close\" is not good enough. Use whole cents in an `int`, or use `Decimal` from the `decimal` module, which works in base ten like you do on paper. Build it from text, as in `Decimal(\"0.10\")`. `Decimal(0.10)` starts from the float and copies its error.",
      "`round(2.5)` is `2` and `round(3.5)` is `4`. When a number is exactly halfway, Python picks the even neighbour. This is **ties-to-even** rounding. Always rounding halves up would push large totals slightly too high, and choosing the even side balances that out. Finally, dividing by zero with `/`, `//` or `%` raises a `ZeroDivisionError`, so check the divisor when it comes from outside.",
    ],
    simpleCode: py`
import math

eggs = 17
box = 5

print(eggs / box)              # true division keeps the fraction
print(eggs // box, eggs % box) # full boxes, eggs left over

# The two answers always fit back together.
full, left = divmod(eggs, box)
print(full * box + left == eggs)

# Negative numbers round down, not towards zero.
print(-17 // 5, -17 % 5)

# % is handy for anything that wraps around, like a clock.
print((22 + 5) % 24)

# Floats are close approximations, so compare them with isclose.
total = 0.1 + 0.2
print(total)
print(total == 0.3, math.isclose(total, 0.3))
`,
    simpleOutput: `3.4
3 2
True
-4 3
3
0.30000000000000004
False True`,
    codeNotes: [
      "`eggs / box` gives `3.4`, a float. `eggs // box` and `eggs % box` give the whole-number answers `3` and `2`.",
      "`divmod(eggs, box)` returns a pair, and `full, left = ...` gives each half its own name. The next line prints `True`: 3 boxes of 5, plus 2, is 17 again.",
      "`-17 // 5` is `-4` because -3.4 rounds down to -4. The remainder is then `3`, because -20 + 3 is -17.",
      "`(22 + 5) % 24` is 27 % 24, which is `3`. The result always stays between 0 and 23.",
      "`total` prints as `0.30000000000000004`, so `total == 0.3` is `False`. `math.isclose` ignores an error that small and says `True`.",
    ],
    exampleNotes: [
      "The first `print` shows all three operators on 7 and 3: the fraction as a float, then the quotient `2` and the remainder `1`.",
      "`divmod(-7, 3)` gives `(-3, 2)`. -7 / 3 is about -2.33, which rounds down to -3. Check it with the identity: -3 * 3 + 2 is -7.",
      "`0.1 + 0.2 == 0.3` is `False` because of the small binary error in the sum.",
      "The `Decimal` values are built from text, so they hold exactly 0.10 and 0.20. Their sum is exactly 0.30 and the comparison is `True`.",
      "`round(2.5)` and `round(3.5)` print `2 4`. Both numbers are exactly halfway, so each one goes to its even neighbour.",
    ],
    mistakes: [
      { text: "Expecting `//` to cut off the decimals of a negative number. It rounds down, so the answer is one lower than you may expect. If a problem says \"truncate toward zero\", use `int(a / b)`. For very large integers, where the float would lose digits, use `abs` and `//` and put the sign back yourself.", wrong: `# want -3\nresult = -7 // 2       # -4`, right: `# want -3\nresult = int(-7 / 2)   # -3` },
      { text: "Comparing calculated floats with `==`. The values can differ in the last digit even when the maths says they are equal.", wrong: `if 0.1 + 0.2 == 0.3:\n    print("equal")   # never runs`, right: `import math\nif math.isclose(0.1 + 0.2, 0.3):\n    print("equal")` },
      { text: "Building a `Decimal` from a float. The float is already slightly wrong, and `Decimal` copies that wrong value faithfully.", wrong: `price = Decimal(0.1)`, right: `price = Decimal("0.1")` },
    ],
    takeaways: [
      "`/` always gives a float; `//` rounds down; `%` is what is left over.",
      "`(a // b) * b + a % b == a` holds for all integers when `b` is not zero, including negative ones.",
      "Compare floats with `math.isclose`, and use `Decimal` from text (or whole cents) for money.",
      "`round` sends exact halves to the even neighbour.",
    ],
    interview: {
      question: "What does -7 // 2 give in Python, and why?",
      answer: "It gives -4. Floor division rounds towards negative infinity, and -3.5 rounded down is -4. The matching remainder is 1, because Python keeps the rule that quotient times divisor plus remainder equals the original number. C and Java truncate towards zero instead, so they would give -3 with a remainder of -1.",
    },
    solutionNotes: [
      "The `if` rejects bad input first. A negative `total` or a `size` of zero or less has no sensible meaning here, so the function raises a `ValueError` with a message.",
      "Checking `size <= 0` before dividing also means a size of 0 gives the `ValueError` the task asks for, not Python's own `ZeroDivisionError`.",
      "`divmod(total, size)` does the real work. For 17 and 5 it returns `(3, 2)`, which is already the tuple the task wants, so it is returned directly.",
      "Zero items need no special case: `divmod(0, 3)` is `(0, 0)`, meaning no batches and nothing left over.",
    ],
  },

  "control-flow": {
    level: "Beginner",
    analogy: "Picture an officer at an airport queue. The loop is the queue: passengers come forward one at a time. The `if` / `elif` / `else` is the officer sending each person to the first lane whose sign fits them. `continue` means \"skip this one, next please\", and `break` means \"this desk is closed\".",
    explain: [
      "Without help, a program runs each line once, from top to bottom. **Control flow** is the set of tools that change that. **Branches** choose which lines run, and **loops** run the same lines more than once.",
      "`if`, `elif` (short for \"else if\") and `else` form one chain. Python tests the conditions in order and runs the block under the first one that is true. It then skips the rest of the chain. So order matters: if you test `score >= 70` before `score >= 90`, a score of 95 stops at the first test and never reaches the second. The indented lines are what belong to each branch.",
      "A `for` loop takes each item from a collection in turn and gives it a name. Use it when you have something to walk through. `range(5)` produces 0, 1, 2, 3 and 4. It stops before 5 so that `range(len(items))` gives exactly the valid positions of a list. If you need both the position and the item, `enumerate(items)` gives you the two together.",
      "A `while` loop repeats as long as its condition is true. Use it when you don't know in advance how many passes you need, such as \"keep halving until I reach 1\". The condition is checked before every pass, so the body may run zero times. Something in the body must move the condition towards false, otherwise the loop never ends.",
      "Two keywords change a loop from inside. `continue` abandons the current pass and goes to the next one. `break` leaves the loop completely, which saves work once you have found what you were looking for.",
      "Two habits prevent most loop bugs. First, ask what happens with an empty list. The body never runs, so any variable you need afterwards must get its starting value before the loop. Second, find the **loop invariant**, a statement that is true before every pass. For a counter it might be \"`count` is the number of matches among the items seen so far\". If it is true at the start and each pass keeps it true, it is true at the end, and your answer is right.",
    ],
    simpleCode: py`
# One chain: the first true condition wins.
for age in [4, 35, 70]:
    if age < 12:
        ticket = "child"
    elif age < 65:
        ticket = "adult"
    else:
        ticket = "senior"
    print(age, ticket)

# continue skips one item; break ends the loop.
for word in ["red", "", "blue", "stop", "green"]:
    if word == "":
        continue
    if word == "stop":
        break
    print(word)

# while: we don't know the number of passes in advance.
number = 20
steps = 0
while number > 1:
    number = number // 2   # progress towards the end
    steps += 1
print("halved", steps, "times")
`,
    simpleOutput: `4 child
35 adult
70 senior
red
blue
halved 4 times`,
    codeNotes: [
      "For age 4 the first test is true, so the ticket is `child` and the `elif` is never checked. For 35 the first test fails and the second succeeds. For 70 both fail, so `else` runs.",
      "`elif age < 65` doesn't need to say \"and at least 12\". Python only gets there when `age < 12` was false.",
      "The empty word triggers `continue`, so nothing is printed for it and the loop moves to `blue`. At `stop`, `break` ends the loop, which is why `green` never appears.",
      "The `while` loop goes 20, 10, 5, 2, 1. That is 4 halvings, and then `number > 1` is false and the loop stops.",
    ],
    exampleNotes: [
      "`positive = 0` comes before the loop. That gives the counter a correct answer even if `values` were empty.",
      "`enumerate(values)` produces the pairs (0, 3), (1, -1), (2, 4) and (3, 0). `index, value` names the two halves of each pair.",
      "3 and 4 are greater than 0, so the first branch counts and prints them. `positive += 1` is short for `positive = positive + 1`.",
      "-1 matches neither condition. There is no `else`, so nothing happens for it. The final 0 matches the `elif` and prints `zero: 3`, where 3 is its position.",
      "The `while` loop prints 2, then 1. `remaining -= 1` is the progress step: once `remaining` is 0, the condition is false and the loop ends without printing 0.",
    ],
    mistakes: [
      { text: "Testing the widest condition first. The chain stops at the first true test, so the narrower branches can never run.", wrong: `if score >= 70:\n    grade = "C"\nelif score >= 90:\n    grade = "A"   # never reached`, right: `if score >= 90:\n    grade = "A"\nelif score >= 70:\n    grade = "C"` },
      { text: "Using `continue` in a `while` loop before the line that makes progress. The value never changes again, so the loop runs forever.", wrong: `while i < 5:\n    if i == 2:\n        continue\n    i += 1`, right: `while i < 5:\n    i += 1\n    if i == 2:\n        continue` },
      { text: "Deciding \"not found\" after looking at only one item. An `else` inside the loop runs for the first item that doesn't match. You only know the answer is \"no\" once the whole loop has finished.", wrong: `def has_negative(numbers):\n    for n in numbers:\n        if n < 0:\n            return True\n        else:\n            return False`, right: `def has_negative(numbers):\n    for n in numbers:\n        if n < 0:\n            return True\n    return False` },
    ],
    takeaways: [
      "In an `if` / `elif` / `else` chain, only the first true branch runs, so order your tests.",
      "Use `for` to walk through data and `while` to repeat until a condition changes.",
      "`continue` skips to the next pass; `break` leaves the loop.",
      "Set starting values before the loop, and check what happens with empty input.",
    ],
    interview: {
      question: "When would you use a while loop instead of a for loop?",
      answer: "I use a for loop when there is a collection or a known range to go through, because Python handles the position and the stopping point for me. I use a while loop when the number of passes depends on what happens inside, such as halving a number until it reaches 1 or moving two pointers towards each other. With a while loop I always check that every path through the body makes progress, so it can't run forever.",
    },
    solutionNotes: [
      "`counts` starts with all four keys at 0. That is why an empty list still returns four keys: the loop never runs and the starting dictionary is the answer.",
      "`if score is None: continue` skips missing entries. Writing `if not score` would be a bug, because 0 also counts as false and a real score of 0 would be skipped.",
      "The bands are tested from the top down. By the time Python reaches `score >= 80`, it already knows the score is below 90, so no upper limit is needed.",
      "`>=` puts the boundary scores 90, 80 and 70 in the higher band, as the task asks. Everything below 70, including 0, falls through to `else`.",
    ],
  },

  "truthiness-booleans": {
    level: "Beginner",
    analogy: "A form asks how many children you have. An empty box means you didn't answer; a 0 is an answer. A clerk who fills every box that \"looks empty\" with a default of 2 will also overwrite the zeros. That clerk is `or`. A careful clerk checks whether the box was left blank, which is `is None`.",
    explain: [
      "Python lets you put any value where a condition is expected, not only `True` and `False`. It asks whether the value counts as true. Values that do are called **truthy** and values that don't are called **falsy**. `bool(x)` shows you which one a value is.",
      "The falsy values you will meet are `None`, `False`, zero of any number type (`0`, `0.0`), and anything empty: `\"\"`, `[]`, `{}`, `()` and `set()`. Nearly everything else is truthy. Python looks at whether a container is empty, not at what is in it, so `\"0\"`, `\"False\"`, `\" \"` and `[0]` are all truthy.",
      "This makes some conditions read well. `if items:` means \"if there are any items\". But it also puts `None`, `0` and `\"\"` in the same group, and they often mean different things. `None` usually means \"no value was given\", while `0` is a real number. When only a missing value should get special treatment, say exactly that: `if value is None`.",
      "`and` and `or` don't always return `True` or `False`. They return one of the two values you gave them. `a or b` gives `a` if `a` is truthy, otherwise `b`. `a and b` gives `a` if `a` is falsy, otherwise `b`. So `\"\" or \"guest\"` is `\"guest\"`, and `5 and 7` is `7`. Only `not` always gives a real `bool`.",
      "They also **short-circuit**: once the left side settles the answer, the right side is not run at all. This lets you put a guard in front of something unsafe. In `if scores and scores[0] > 50`, an empty list stops the check on the left, so `scores[0]` is never tried and can't raise an `IndexError`. The guard has to come first.",
      "These two facts combine into a very common bug. `retries = setting or 3` looks like \"use 3 if there is no setting\". In fact it means \"use 3 if the setting is falsy\", so a user who chose 0 retries gets 3. Write `retries = 3 if setting is None else setting` instead.",
    ],
    simpleCode: py`
# Empty or zero is falsy. Everything else here is truthy.
for value in [0, 5, "", "False", [], [0]]:
    print(repr(value), "truthy" if value else "falsy")

# or returns one of its two values, not True or False.
print("" or "guest")
print("Ada" or "guest")

# The left side guards the right side.
scores = []
print(len(scores) > 0 and scores[0] > 50)   # scores[0] never runs

# Two ways to apply a default of 50. Only one respects 0.
for volume in [None, 0, 80]:
    risky = volume or 50
    safe = 50 if volume is None else volume
    print(volume, risky, safe)
`,
    simpleOutput: `0 falsy
5 truthy
'' falsy
'False' truthy
[] falsy
[0] truthy
guest
Ada
False
None 50 50
0 50 0
80 80 80`,
    codeNotes: [
      "`\"False\"` is truthy because it is text with five characters in it. `[0]` is truthy because the list has one item, even though that item is 0.",
      "`\"\" or \"guest\"` returns the second value because the first is falsy. `\"Ada\" or \"guest\"` stops at `\"Ada\"` and returns it.",
      "`len(scores) > 0` is `False`, so `and` returns `False` straight away. If `scores[0]` had run on the empty list, the program would have stopped with an `IndexError`.",
      "In the last three lines of output, compare the middle column with the right one. For a volume of `0`, `or` replaces it with 50, while the `is None` version keeps the 0. For `None` and `80`, the two agree.",
    ],
    exampleNotes: [
      "The loop prints each value with its `bool`. `None`, `0` and the empty string are false. The text `'0'` is true because it isn't empty.",
      "`repr(value)` shows a value the way you would type it in code. That is why the empty string appears as `''` and not as a blank space.",
      "`count or 10` prints 10 even though `count` was set to 0 on purpose. The real value has been lost.",
      "`10 if count is None else count` prints 0. `count` is not `None`, so the `else` side keeps it.",
      "`False and (1 / 0)` prints `False`. The division would raise a `ZeroDivisionError`, but short-circuiting means it never runs.",
    ],
    mistakes: [
      { text: "Using `or` to fill in a default when 0, `False` or an empty string is a valid choice. The valid value is replaced without any error.", wrong: `timeout = user_timeout or 30`, right: `timeout = 30 if user_timeout is None else user_timeout` },
      { text: "Writing a comparison the way you would say it. Python reads this as `(color == \"red\") or \"blue\"`, and the text `\"blue\"` is always truthy, so the condition is always true.", wrong: `if color == "red" or "blue":\n    print("match")`, right: `if color in ("red", "blue"):\n    print("match")` },
      { text: "Putting the guard after the thing it protects. Python works from left to right, so the unsafe part has already failed by the time the guard is reached.", wrong: `if scores[0] > 50 and scores:\n    print("good start")`, right: `if scores and scores[0] > 50:\n    print("good start")` },
    ],
    takeaways: [
      "`None`, `False`, zero and empty containers are falsy; `\"0\"` and `[0]` are truthy.",
      "`and` and `or` return one of their operands and stop as soon as the answer is known.",
      "Use `is None` when only a missing value should trigger the default.",
      "Put the guard on the left of `and`.",
    ],
    interview: {
      question: "What is wrong with writing value or default to supply a default?",
      answer: "The or operator tests whether the value is truthy, not whether it is missing. So valid values such as 0, False, an empty string or an empty list are replaced by the default as well. If only None means missing, I write default if value is None else value. I keep the or form for cases where every falsy value really should be replaced, for example showing \"Anonymous\" for a blank name.",
    },
    solutionNotes: [
      "The whole function is one **conditional expression**: `A if condition else B` gives `A` when the condition is true and `B` otherwise.",
      "The condition is `value is None`, so `None` is the only value that gets replaced.",
      "The starter's `value or default` fails for `0`, `False`, `\"\"` and `[]`, because all of them are falsy. Here they reach the `else` side and come back unchanged.",
      "`is` checks for the one `None` object. It is preferred over `== None` because a class can define its own `==` and give a misleading answer, but no class can change `is`.",
    ],
  },

  "iteration-tools": {
    level: "Beginner",
    analogy: "Two queues of dancers wait at a door. `zip` takes one person from each queue, sends them in as a pair, and repeats. When one queue runs out the door closes, and whoever is left in the other queue is never seen. `enumerate` is the helper handing each arrival a number. Once people have gone through, they don't come back for a second round.",
    explain: [
      "Beginners often loop over positions: `for i in range(len(names))`, then `names[i]`. It works, but you have to manage an index you may not care about, and a small slip gives you the wrong item or an `IndexError`. Python can hand you the items directly, and it has tools for the two cases where you need a little more.",
      "`enumerate(items)` is for when you need the position too. It gives you pairs such as `(0, \"Mon\")` and `(1, \"Tue\")`. Counting starts at 0 because list positions do. For numbers that people will read, use `enumerate(items, start=1)`. This changes only the number you see, not which item you get.",
      "`zip(a, b)` is for walking through two or more collections side by side. It pairs the first items, then the second items, and so on. Writing `for day, high in zip(days, highs)` splits each pair into two names. This is called **unpacking**.",
      "If the collections have different lengths, `zip` stops at the end of the shortest one and says nothing. That can hide a real problem, such as a missing score. Since Python 3.10 you can write `zip(a, b, strict=True)`, which raises a `ValueError` when the lengths differ. It finds out only when one side runs out, so a loop may already have handled the earlier pairs by then.",
      "`zip` and `enumerate` don't build lists. Each returns an **iterator**, an object that hands out one value at a time and remembers where it is. It moves only forward, and once it reaches the end it stays empty. That uses very little memory, but it means a second loop over the same `zip` gets nothing. Wrap it in `list(...)` if you need the pairs twice.",
      "One rule for lists: don't add or remove items while you loop over the same list. The loop keeps track of a position. When you remove an item, everything after it shifts one place left, and the loop steps over the item that moved into the gap. Build a new list of the items you want to keep instead.",
    ],
    simpleCode: py`
days = ["Mon", "Tue", "Wed"]
highs = [21, 24, 19]

# enumerate adds a number to each item.
for number, day in enumerate(days, start=1):
    print(number, day)

# zip walks through two lists side by side.
for day, high in zip(days, highs):
    print(day, high)

# Different lengths: zip stops early, strict zip complains.
short = [21, 24]
print(list(zip(days, short)))
try:
    list(zip(days, short, strict=True))
except ValueError:
    print("the lengths differ")

# A zip can be used only once.
pairs = zip(days, highs)
print(len(list(pairs)), len(list(pairs)))
`,
    simpleOutput: `1 Mon
2 Tue
3 Wed
Mon 21
Tue 24
Wed 19
[('Mon', 21), ('Tue', 24)]
the lengths differ
3 0`,
    codeNotes: [
      "`enumerate(days, start=1)` produces `(1, \"Mon\")`, `(2, \"Tue\")` and `(3, \"Wed\")`. The loop header unpacks each pair into `number` and `day`.",
      "`zip(days, highs)` pairs items by position, so `Mon` goes with 21 and `Wed` with 19.",
      "With only two values in `short`, plain `zip` drops `Wed` without a warning. The `strict=True` version raises a `ValueError`, which the `except` turns into a message.",
      "The last line prints `3 0`. The first `list(pairs)` uses up all three pairs, and the second finds nothing left.",
    ],
    exampleNotes: [
      "`zip(names, scores, strict=True)` makes pairs like `(\"Ada\", 90)`, and `enumerate(..., start=1)` wraps each one with a number: `(1, (\"Ada\", 90))`.",
      "The brackets in `position, (name, score)` match that shape. The outer pair is a number and a pair; the inner pair is a name and a score.",
      "`iter([10, 20])` asks the list for an iterator. `next(iterator)` takes one value from it, which is 10.",
      "Python works out the three arguments of that `print` from left to right. After `next` took 10, the first `list(iterator)` collects what is left, `[20]`, and the second gets `[]`.",
      "The final line shows plain `zip` stopping at the shorter list. The 2 has no partner, so it is dropped without an error.",
    ],
    mistakes: [
      { text: "Removing items from the list you are looping over. With `[1, 2, 2, 3]`, the first version leaves one of the 2s behind, because the second 2 slides into the position the loop has already passed.", wrong: `for n in nums:\n    if n == 2:\n        nums.remove(n)`, right: `nums = [n for n in nums if n != 2]` },
      { text: "Using a `zip` or `enumerate` object twice. It is empty after the first pass, so the second loop does nothing and gives no error.", wrong: `pairs = zip(names, scores)\nprint(len(list(pairs)))\nfor name, score in pairs:\n    print(name)   # never runs`, right: `pairs = list(zip(names, scores))\nprint(len(pairs))\nfor name, score in pairs:\n    print(name)` },
      { text: "Leaving out the brackets when you combine `enumerate` and `zip`. Each item is a pair whose second half is another pair, so unpacking it into three names raises a `ValueError`.", wrong: `for i, name, score in enumerate(zip(names, scores)):\n    print(i, name, score)`, right: `for i, (name, score) in enumerate(zip(names, scores)):\n    print(i, name, score)` },
    ],
    takeaways: [
      "Loop over items directly. Add `enumerate` when you also need the position.",
      "`zip` stops at the shortest input; `strict=True` turns a length mismatch into a `ValueError`.",
      "`zip` and `enumerate` objects can be walked through once.",
      "Never add to or remove from a list while looping over it.",
    ],
    interview: {
      question: "What happens if you zip two lists of different lengths?",
      answer: "By default, zip stops when the shortest input runs out and ignores the extra items, with no error. That is fine when it's intended, but it can hide missing data. If the lengths should match, I pass strict=True, available since Python 3.10, and zip raises a ValueError at the mismatch. If I want to keep the extra items, itertools.zip_longest fills the gaps with a value I choose.",
    },
    solutionNotes: [
      "`zip(names, scores, strict=True)` pairs each name with its score and raises the `ValueError` the task asks for if either list is longer.",
      "`enumerate(..., 1)` numbers the pairs from 1. The 1 is the `start` argument passed by position.",
      "The comprehension unpacks `i, (name, score)` and builds a flat three-part tuple, `(i, name, score)`, for each pair.",
      "Because the comprehension runs through every pair before the function returns, a mismatch is always found. The caller gets either a complete list or an error, never half a result.",
      "Two empty lists have equal length, so they give `[]`. The inputs are only read, so neither list changes.",
    ],
  },

  "functions": {
    level: "Beginner",
    analogy: "A coffee machine takes what you put in, does its work inside where you can't see, and hands you a cup. What you put in are the arguments, the parts inside are the local variables, and the cup is the return value. A machine that only shows a picture of coffee on its screen gives you nothing to drink. That is the difference between `print` and `return`.",
    explain: [
      "A **function** is a block of code with a name. You write it once with `def`, and run it as often as you like by **calling** it: `area(3, 4)`. The names in the definition, such as `width` and `height`, are **parameters**. The values you pass in the call, 3 and 4, are **arguments**. A function gives a step a name, lets you reuse it, and lets you test it on its own.",
      "`return` does two things: it hands a value back to the caller, and it ends the function immediately. If a function reaches its end without a `return`, it gives back `None`. Printing is not returning. `print` shows text on the screen, but the calling code receives nothing it can work with.",
      "**Scope** means where a name can be seen. A name you assign inside a function is **local**: it exists only during that call and can't clash with the same name elsewhere. So setting `count = 99` in a function doesn't change a `count` outside it. If a function needs a value, pass it in; if it produces one, return it. Then you can understand the function without reading the rest of the program.",
      "When you pass an object, the function gets the same object, not a copy. If it changes a list you gave it, for example with `append`, you will see that change after the call. Pointing the parameter name at a new list is different: that moves only the local name, and your list stays as it was.",
      "A parameter can have a **default value**, used when the caller leaves it out: `def area(width, height=1)`. Python works out the default once, when it runs the `def` line, not on every call. For a number that makes no difference. For a list it does, because every call that uses the default shares one list, and items from earlier calls are still in it. The standard fix is to use `None` as the default and make a new list inside the function.",
      "Decide which kind of function you are writing. Either it returns a new result and leaves its inputs alone, or it changes its input on purpose. Python's own tools follow this split: `sorted(items)` returns a new list, while `items.sort()` changes the list and returns `None`. The first kind is easier to test and to trust, so choose it unless you have a reason not to.",
    ],
    simpleCode: py`
def area(width, height=1):
    return width * height

print(area(3, 4))
print(area(5))             # height falls back to 1

# Printing is not returning.
def shout(text):
    print(text.upper())

result = shout("hi")
print(result)              # nothing was returned

# A name assigned inside a function is local.
count = 10
def change():
    count = 99
    return count

print(change(), count)

# Changing a list is visible outside; moving the name is not.
def append_zero(numbers):
    numbers.append(0)

def replace(numbers):
    numbers = [9]

data = [1, 2]
append_zero(data)
replace(data)
print(data)
`,
    simpleOutput: `12
5
HI
None
99 10
[1, 2, 0]`,
    codeNotes: [
      "`area(3, 4)` returns 12. `area(5)` leaves out `height`, so Python uses the default of 1 and the result is 5.",
      "`shout(\"hi\")` prints `HI`, but it has no `return`. The variable `result` therefore holds `None`, which is what the next line prints.",
      "`change()` creates its own local `count` and returns 99. The outer `count` is a different variable and still prints as 10.",
      "`append_zero` changes the list it was given, so `data` gains a 0. `replace` only points its local name `numbers` at a new list, so it has no effect on `data`. The final value is `[1, 2, 0]`.",
    ],
    exampleNotes: [
      "The default is `tags=None`. `None` can safely be shared between calls because it can't be changed.",
      "`if tags is None: tags = []` runs on each call that leaves out `tags`, so each of those calls gets a brand new list.",
      "That is why the second call prints `['dsa']` and not `['python', 'dsa']`. Nothing is left over from the first call.",
      "In the last call the caller supplies `existing`. The function appends to that same list, so `existing` now contains `'trees'` as well.",
      "`result is existing` prints `True`, which proves that both names point to one list. This version changes its input. The challenge asks you to write one that doesn't.",
    ],
    mistakes: [
      { text: "Using a list or dictionary as a default. It is created once and shared, so the second call to the first version returns `['a', 'b']` instead of `['b']`.", wrong: `def add(item, items=[]):\n    items.append(item)\n    return items`, right: `def add(item, items=None):\n    if items is None:\n        items = []\n    items.append(item)\n    return items` },
      { text: "Printing the answer when the caller needs it back. The call gives `None`, and using that in a calculation raises a `TypeError`.", wrong: `def double(n):\n    print(n * 2)\n\ntotal = double(4) + 1`, right: `def double(n):\n    return n * 2\n\ntotal = double(4) + 1` },
      { text: "Updating an outer variable from inside a function. The assignment makes `total` local for the whole function, so reading it first raises an `UnboundLocalError`. Pass the value in and return the new one.", wrong: `total = 0\ndef add(n):\n    total += n\nadd(5)`, right: `total = 0\ndef add(total, n):\n    return total + n\ntotal = add(total, 5)` },
    ],
    takeaways: [
      "`return` hands back a value and ends the call. Without it you get `None`.",
      "Names assigned in a function are local; pass values in and return results out.",
      "Changing a list argument changes the caller's list.",
      "Defaults are created once, so use `None` in place of a list or dictionary.",
    ],
    interview: {
      question: "Why is a mutable default argument a problem in Python?",
      answer: "Default values are evaluated once, when the def statement runs, and stored on the function. If the default is a list, every call that doesn't supply one uses that same list, so changes made in one call are still there in the next. The usual fix is to default to None and create a new list inside the function. Defaults like numbers, strings and None are safe because they can't be changed.",
    },
    solutionNotes: [
      "`list(tags)` makes a new list with the same items, so the later `append` never touches the caller's list.",
      "When `tags` is `None`, the `else []` part creates an empty list. It is created during the call, so two calls never share one.",
      "`if tag not in result` checks for a duplicate before adding.",
      "`return result` hands back the new list in every case. When the tag was already there, the caller still gets a copy and not the original, as the task asks.",
    ],
  },

  "function-arguments": {
    level: "Intermediate",
    analogy: "When you order \"a latte, large\", the position of the words is enough. For the extras you say the name: \"with oat milk, iced\". If you called out \"latte, large, yes, no, yes\", nobody would know what the yes and no referred to. Python lets the author of a function decide which details may be given by position and which must be named.",
    explain: [
      "There are two ways to pass an argument. A **positional argument** is matched by its place in the call: `resize(800, 600)`. A **keyword argument** is matched by name: `resize(width=800, height=600)`. You can mix them, but positional ones come first. Most parameters accept both styles.",
      "Both styles are not always equally good. In `connect(\"db\", True, False)` a reader can't tell what the flags mean, and swapping them raises no error. If you put a `*` on its own in the parameter list, everything after it is **keyword-only**: `def connect(name, *, cache=False)`. The caller must then write `cache=True`, and passing it by position raises a `TypeError`.",
      "A `/` does the opposite. Parameters before it are **positional-only** and can't be passed by name. This is useful when the name carries no meaning, as in `len(obj)`. It also leaves the author free to rename the parameter later, because no caller can be relying on its name.",
      "Sometimes you don't know how many arguments will arrive. `*args` collects extra positional arguments into a **tuple**, and `**kwargs` collects extra keyword arguments into a **dictionary**. The stars do the work; the names are only a convention. Any parameter written after `*args` is automatically keyword-only, because `*args` has already taken all the remaining positions.",
      "In a call, the stars work the other way round. If `numbers` is `[3, 4]`, then `f(*numbers)` means `f(3, 4)`. In the same way, `f(**options)` turns a dictionary into keyword arguments. So a star in a definition gathers, and a star in a call spreads out.",
      "A function also makes a promise, sometimes called its **contract**: what it accepts, what it returns, whether it changes its arguments, and which errors it raises. Put that in the docstring, the text at the top of the function. **Type hints** such as `n: int` describe the contract for readers and checking tools, but Python doesn't enforce them when the program runs. Defaults are part of the contract too. They are evaluated once, at the `def` line, so use `None` in place of a list or dictionary.",
    ],
    simpleCode: py`
# Everything after the lone * must be passed by name.
def order(drink, size="small", *, iced=False):
    return f"{size} {drink}, iced={iced}"

print(order("latte"))
print(order("latte", "large", iced=True))

try:
    order("latte", "large", True)
except TypeError:
    print("iced must be named")

# In a definition, stars gather extra arguments.
def collect(*args, **kwargs):
    print(args, kwargs)

collect(1, 2, color="red")

# In a call, stars spread a collection out.
numbers = [3, 4]
options = {"unit": "cm"}
collect(*numbers, **options)

# Type hints are notes, not checks.
def double(n: int) -> int:
    return n * 2

print(double("ab"))
`,
    simpleOutput: `small latte, iced=False
large latte, iced=True
iced must be named
(1, 2) {'color': 'red'}
(3, 4) {'unit': 'cm'}
abab`,
    codeNotes: [
      "`order(\"latte\")` uses both defaults. In the second call, `\"large\"` is matched by position and `iced=True` by name.",
      "The third call tries to pass `iced` by position. Python raises a `TypeError` before the body of the function runs.",
      "`collect(1, 2, color=\"red\")` prints `(1, 2)` and `{'color': 'red'}`: the positional extras became a tuple and the named extra became a dictionary.",
      "`collect(*numbers, **options)` is the same as `collect(3, 4, unit=\"cm\")`. The list and the dictionary were spread into separate arguments.",
      "`double(\"ab\")` returns `abab` even though the hint says `int`. Python ran it without complaint; a type checker such as mypy would have warned you.",
    ],
    exampleNotes: [
      "In `describe(name, /, *scores, active=True)`, the `/` makes `name` positional-only, `*scores` gathers any further positional values, and `active` can only be passed by name.",
      "In the call, `\"Ada\"` fills `name`, 8 and 9 go into `scores`, and `active=False` replaces the default. `list(scores)` turns the tuple `(8, 9)` into a list for the result.",
      "`add_item` uses `None` as its default and creates a list inside. The two calls print `['first'] ['second']`, so neither call sees the other's item.",
      "`add_item(\"kept\", shared)` passes a real list. The function appends to that same object, so `shared` contains `'kept'` afterwards even though the return value was ignored.",
    ],
    mistakes: [
      { text: "Accepting on/off flags by position. The call is legal but unreadable, and swapping two flags is a bug nobody notices. A `*` makes every caller name them.", wrong: `def save(path, overwrite=False):\n    ...\nsave("a.txt", True)`, right: `def save(path, *, overwrite=False):\n    ...\nsave("a.txt", overwrite=True)` },
      { text: "Passing a list to a function that expects separate arguments. The whole list becomes one item inside `args`, so `sum(args)` tries to add a list to a number and raises a `TypeError`. Spread the list with `*`.", wrong: `def total(*args):\n    return sum(args)\ntotal([1, 2, 3])`, right: `def total(*args):\n    return sum(args)\ntotal(*[1, 2, 3])` },
      { text: "Changing a caller's list without saying so. The caller sees their data change for no visible reason. Copy the list first, or state in the docstring that you modify it.", wrong: `def with_total(row):\n    row.append(sum(row))\n    return row`, right: `def with_total(row):\n    return row + [sum(row)]` },
    ],
    takeaways: [
      "Parameters before `/` are positional-only; parameters after `*` or `*args` are keyword-only.",
      "In a definition stars gather; in a call they spread.",
      "`args` is a tuple and `kwargs` is a dictionary.",
      "Type hints document a function but aren't checked at runtime.",
    ],
    interview: {
      question: "What are *args and **kwargs, and when would you use them?",
      answer: "They let a function accept any number of extra arguments. *args collects extra positional arguments in a tuple and **kwargs collects extra keyword arguments in a dictionary. I use them mostly for wrappers such as decorators, which have to pass whatever they receive on to another function. For ordinary functions I prefer named parameters, because they document the function and Python can catch a misspelled argument.",
    },
    solutionNotes: [
      "The `*` before `unique` makes it keyword-only. The call `add_tag(\"a\", [], True)` therefore raises a `TypeError` without any code of yours.",
      "`list(tags)` copies the supplied list and `else []` starts a new one, so no call can affect the caller's list or another call's result.",
      "`not unique or tag not in result` reads as: append if duplicates are allowed, or if the tag isn't there yet.",
      "When `unique` is `False`, `not unique` is already `True`. `or` stops there and the tag is always added, which gives `[\"a\", \"a\"]` in the test.",
      "When `unique` is `True`, the second half decides, and a tag that is already in the list isn't added again.",
    ],
  },

  "comprehensions": {
    level: "Beginner",
    analogy: "Think of a small packing line. Items arrive on a belt, an inspector takes out the ones you don't want, a machine changes the rest, and they drop into a box. A comprehension describes that whole line in one expression, and the kind of bracket decides which kind of box you get. A generator expression is the same line with no box: each item is made only when you reach for it.",
    explain: [
      "A great deal of code does the same thing: start with an empty list, loop over some data, and append a changed version of each item. A **comprehension** is a shorter way to write that pattern. `[n * n for n in numbers]` means \"make a list of `n * n`, for each `n` in `numbers`\". You describe the result, and Python handles the empty list and the appending.",
      "You read it in a different order from how it is written. Start with `for`, which says where the items come from. Then read the `if`, when there is one, which decides which items to keep. Finally read the expression at the front, which says what to make from each kept item. So `[w.upper() for w in words if len(w) > 4]` is: for each word, if it is longer than 4 letters, take its uppercase form.",
      "There are two kinds of `if`, and mixing them up is a common error. An `if` at the end is a **filter**: items that fail are left out. An `A if condition else B` at the front is a **choice**: every item stays, but its value depends on the condition. Only the choice has an `else`.",
      "The brackets decide what you get. `[...]` builds a list. `{x for ...}` builds a set, so duplicates disappear. `{key: value for ...}` builds a dictionary, and if the same key turns up twice, the last value wins. You can unpack pairs inside any of them, as in `{name: score for name, score in zip(names, scores)}`.",
      "Round brackets give you a **generator expression**, which builds no container. It produces one value at a time when something asks for the next one. `sum(n * n for n in numbers)` adds a million squares without ever storing a million squares. The price is that you can go through it only once.",
      "You can write two `for` parts. They nest from left to right, in the same order as ordinary loops: `[cell for row in grid for cell in row]` has the row loop on the outside. That is about as much as one line should hold. If you have to stop and decode it, use a normal loop. A loop is also the right tool when you want to do something, such as printing, instead of building a result.",
    ],
    simpleCode: py`
words = ["apple", "fig", "mango", "kiwi"]

# The long way...
lengths = []
for w in words:
    lengths.append(len(w))

# ...and the same thing as a comprehension.
print(lengths == [len(w) for w in words])

# if at the end: leave some items out.
print([w.upper() for w in words if len(w) > 4])

# if/else at the front: keep every item, choose its value.
print(["long" if len(w) > 4 else "short" for w in words])

# Curly brackets: a dictionary, or a set without duplicates.
print({w: len(w) for w in words})
print(sorted({len(w) for w in words}))

# Two for parts: the outer loop comes first.
grid = [[1, 2], [3, 4]]
print([cell for row in grid for cell in row])

# A generator expression feeds sum one value at a time.
print(sum(len(w) for w in words))
`,
    simpleOutput: `True
['APPLE', 'MANGO']
['long', 'short', 'long', 'short']
{'apple': 5, 'fig': 3, 'mango': 5, 'kiwi': 4}
[3, 4, 5]
[1, 2, 3, 4]
17`,
    codeNotes: [
      "The first `print` shows `True`: the four-line loop and the comprehension build the same list, `[5, 3, 5, 4]`.",
      "The filter version has only two results, because `fig` and `kiwi` were left out. The choice version has four, one for each word.",
      "`{w: len(w) for w in words}` has a colon, so it is a dictionary. Without the colon you get a set, and the two fives become one: `[3, 4, 5]`. `sorted` is there because a set has no order you can rely on.",
      "`[cell for row in grid for cell in row]` takes each row in turn, then each cell in that row, which flattens the grid.",
      "`sum(len(w) for w in words)` gives 17. No list of lengths is stored on the way.",
    ],
    exampleNotes: [
      "`zip(names, scores)` pairs each name with its score, and `for name, score in ...` unpacks each pair.",
      "`if score >= 80` filters the pairs. Lin has 75, so the dictionary contains only Ada and Grace.",
      "In `squares`, the filter tests `n`, not `n * n`. From 0, 1, 2, 3, 4 it keeps 0, 2 and 4, and squares them to get `[0, 4, 16]`.",
      "`square_stream` uses round brackets, so nothing is calculated on that line. `next(square_stream)` calculates the first square, 0.",
      "`list(square_stream)` then collects what is left, `[1, 4]`. The 0 isn't there because it has already been taken.",
    ],
    mistakes: [
      { text: "Putting an `else` on the filter at the end. That is a `SyntaxError`. A choice between two values goes at the front, before the `for`.", wrong: `[n for n in nums if n > 0 else 0]`, right: `[n if n > 0 else 0 for n in nums]` },
      { text: "Writing two `for` parts in the wrong order. They run from left to right, so the first version uses `row` before it exists and raises a `NameError`.", wrong: `[cell for cell in row for row in grid]`, right: `[cell for row in grid for cell in row]` },
      { text: "Using a comprehension to carry out an action. It builds a list of `None` values that nobody needs, and it hides what the line is for. Use a plain loop.", wrong: `[print(name) for name in names]`, right: `for name in names:\n    print(name)` },
    ],
    takeaways: [
      "Read a comprehension as: `for` (source), `if` (filter), then the expression at the front.",
      "`if` at the end drops items; `if` / `else` at the front chooses a value for each item.",
      "`[]` makes a list, `{}` a set or dictionary, and `()` a one-use generator.",
      "With two `for` parts, the left one is the outer loop.",
    ],
    interview: {
      question: "What is the difference between a list comprehension and a generator expression?",
      answer: "A list comprehension uses square brackets and builds the whole list straight away, so memory grows with the number of items, but I can index it, take its length and loop over it many times. A generator expression uses round brackets and produces values one at a time when asked, so it needs very little memory but works only once. I use a generator expression when I pass the values directly to something like sum, any or max, and a list when I need the results more than once.",
    },
    solutionNotes: [
      "`for row, line in enumerate(grid)` is the outer loop. It gives each string together with its row number.",
      "`for col, cell in enumerate(line)` is the inner loop. It gives each character in that string together with its column number.",
      "`if cell == \"#\"` keeps only walls. Every other character is treated as open space without being named.",
      "The order comes for free: the row loop is outside and the column loop is inside, so results appear row by row and left to right.",
      "An empty grid means the outer loop never runs, and a grid without walls means the filter never passes. Both give `[]`.",
    ],
  },
};
